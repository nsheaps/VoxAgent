# Spec: deployment and service

- Status: draft
- Area: `VA-DEPLOY` ([feature doc](../product/features/deployment-and-service.md), [matrix](../product/feature-matrix.md#deploy-deployment-and-service))
- Related decisions: [0003 service and desktop shell](../decisions/0003-service-and-desktop-shell.md), [0004 backend runtime](../decisions/0004-backend-runtime.md), [0005 UI and docs frameworks](../decisions/0005-ui-and-docs-frameworks.md) (UI framework `accepted`: Svelte 5), [0011 Kubernetes session pods](../decisions/0011-kubernetes-session-pods.md) (the others `proposed`)
- Depends on: [agent harness and tools spec](agent-harness-and-tools.md) (auth), [meeting join and platforms spec](meeting-join-and-platforms.md) (sessions, bot workers)
- Owner questions this spec depends on: Q-5, Q-13, [Q-15](../decisions/questions/Q-15-login-vs-boot-macos.md) (answered), Q-16, Q-17, Q-21, [Q-61](../decisions/questions/Q-61-macos-daemon-vs-agent.md) (see [Assumptions](#9-assumptions-on-open-questions))

Where VoxAgent runs and how it is operated: the service (`voxagentd`) and its process model, the native app (service, tray, thin UI) on macOS and Linux, the macOS service modes (LaunchAgent at login, LaunchDaemon at boot), the web UI, the container, Docker Compose, Kubernetes, health and self-test, updates, backup and upgrade, and the no-project-backend and zero-egress guarantees.

## 1. Scope

In scope: process model, configuration and data layout, packaging per target, lifecycle (start, stop, crash, sleep), UI/service compatibility, health and self-test contracts, update, backup, restore and upgrade, egress guarantees.

Out of scope: the API itself (agent harness spec), sessions (meeting join spec), metrics and analytics content (analytics/privacy spec). The choice of desktop shell and runtime is in decisions 0003 to 0005 (the shell is Tauri 2, the owner-approved direction from Q-16); this spec states only the behaviour they must deliver.

## 2. Architecture

```mermaid
flowchart TB
  subgraph Native["Native app (macOS, Linux)"]
    lm["launchd: LaunchAgent (default) or LaunchDaemon (v1)<br/>systemd user unit (Linux)"] --> svc1["voxagentd"]
    tray["Tray app"] -- "HTTP API, operator token" --> svc1
    win["Desktop window (thin UI)"] -- "HTTP API" --> svc1
    svc1 --> w1["Bot workers (one per session)"]
  end
  subgraph Container["Container and Compose"]
    svc2["voxagentd (headless)"] --> w2["Bot workers"]
    vol[("/data volume")]
    svc2 --- vol
    comp["Optional: local STT/TTS, Prometheus, Grafana"] -.-> svc2
  end
  subgraph K8s["Kubernetes (v1)"]
    svc3["voxagentd Deployment"] -- "creates via API" --> pod["Session pod per meeting session"]
    np["NetworkPolicy: egress allow-list"] -.-> pod
  end
  browser["Any browser (web UI)"] -- "HTTPS + API key" --> svc2
  browser --> svc3
  win -. "remote backend (v1)" .-> svc2
```

Rules:

1. **The service owns all state.** Sessions, agents, settings, transcripts and secrets live in the service's data directory. The tray and the UI are stateless clients of the HTTP API (`VA-DEPLOY-07`).
2. **One service binary, two process types.** `voxagentd serve` runs the control plane; `voxagentd worker` runs one session's bot worker. The same binary or image is used in every target.
3. **Same behaviour everywhere.** The feature test suite runs unchanged against the native service, the container and (v1) Kubernetes; only the OS-level features (tray, tab detection, OS speech providers) differ, and each target declares which it has.

## 3. Contracts

### 3.1 Configuration and data

| Item           | macOS, agent mode (default)                          | macOS, daemon mode (v1, §3.4)                                                       | Linux (native)                          | Container                            |
| :------------- | :--------------------------------------------------- | :---------------------------------------------------------------------------------- | :-------------------------------------- | :----------------------------------- |
| Config file    | `~/Library/Application Support/VoxAgent/config.yaml` | `/Library/Application Support/VoxAgent/config/config.yaml`                          | `$XDG_CONFIG_HOME/voxagent/config.yaml` | `/data/config.yaml`                  |
| Data directory | `~/Library/Application Support/VoxAgent/data`        | `/Library/Application Support/VoxAgent/data`                                        | `$XDG_DATA_HOME/voxagent`               | `/data`                              |
| Operator token | `<config dir>/operator-token` (mode 0600)            | `<config dir>/operator-token` (mode 0640, group `_voxagent`, readable by operators) | same as agent mode                      | `/data/operator-token` (mode 0600)   |
| Logs           | `~/Library/Logs/VoxAgent/`                           | `/Library/Logs/VoxAgent/`                                                           | `$XDG_STATE_HOME/voxagent/logs`         | stdout (JSON lines) and `/data/logs` |
| Listen address | `127.0.0.1:7316`                                     | `127.0.0.1:7316`                                                                    | `127.0.0.1:7316`                        | `0.0.0.0:7316`                       |

- Every setting can also be given as an environment variable `VOXAGENT_<SECTION>_<KEY>` (for example `VOXAGENT_SERVER_PORT`); the environment wins over the file.
- Every unattended-install artefact this spec ships (the `docker run` example, `compose.yaml`, the Helm chart, the systemd unit, the launchd plists, the brew formula's `service do` block, any install script) sets `VOXAGENT_ANALYTICS_ENABLED` near the top with a statement of what is sent and where ([analytics spec §2.1.5](analytics-metrics-privacy.md#215-unattended-install-examples-and-docs), `VA-OBS-01.AC10`); unattended installs start with analytics on unless it is `false`.
- The container listens on all interfaces inside its network namespace, so it requires API keys for any request that is not from the loopback interface (agent harness spec §9.1). The operator token is never printed to logs; `voxagentd token show` prints it on request.
- The data directory holds a schema version; the service refuses to start on a newer schema than it knows, with a message naming the needed version.

### 3.2 Version and compatibility

```ts
// GET /v1/version (no auth)
interface VersionInfo {
  service: string; // semver
  apiVersions: string[]; // e.g. ["v1"]
  minUiVersion: string; // oldest UI the service supports
  target: 'macos' | 'linux' | 'container' | 'kubernetes';
  serviceMode?: 'launch_agent' | 'launch_daemon' | 'systemd_user'; // native targets only (§3.4, VA-DEPLOY-05)
  features: { tray: boolean; tabDiscovery: boolean; osSpeech: boolean; autoUpdate: boolean };
}
```

The UI checks `/v1/version` on connect. If the UI is older than `minUiVersion`, or the service is older than the UI's own minimum, the UI shows an "update needed" screen and makes no other calls; sessions are never touched. The service supports UIs of its own minor version and the previous minor version.

### 3.3 Health and self-test

```ts
// GET /health (no auth): liveness only
interface Liveness {
  status: 'ok';
}

// GET /v1/health/ready (auth): readiness
interface Readiness {
  ready: boolean;
  checks: {
    name: 'storage' | 'browser_runtime' | 'tts_default' | 'workers';
    ok: boolean;
    detail?: string;
  }[];
}

// POST /v1/selftest (auth) runs the pipeline; GET /v1/selftest/{id} reads the result
interface SelfTestResult {
  id: string;
  startedAt: string;
  finishedAt?: string;
  stages: {
    name:
      | 'service'
      | 'storage'
      | 'browser'
      | 'test_meeting' // join the local test platform (meeting join spec §8)
      | 'platform_reachable' // per configured platform: DNS and TLS only, no join
      | 'vad'
      | 'stt' // synthetic clip round trip per configured provider
      | 'tts' // synthesise a phrase per configured provider
      | 'loopback' // TTS output fed back through STT, compared with the phrase
      | 'harness' // per agent: MCP ping with the agent token
      | 'analytics_export';
    target?: string; // provider id, platform id or agent id
    result: 'pass' | 'fail' | 'skipped';
    reason?: string; // required for fail and skipped
    durationMs: number;
  }[];
}
```

The self-test uses only synthetic audio shipped with VoxAgent, never recorded meeting audio. Remote providers are called only if configured; in zero-egress mode `platform_reachable` and remote providers are `skipped` with reason `zero_egress`.

### 3.4 macOS service modes

The owner answered [Q-15](../decisions/questions/Q-15-login-vs-boot-macos.md): starting at login is acceptable for now; the service may be a Homebrew service and/or a LaunchDaemon, and the LaunchDaemon is preferred. macOS offers two launchd domains for this, so the native macOS app has two service modes. Exactly one is registered at a time.

| Mode                          | launchd domain                    | Starts                                   | Registered by                                                                                                    | Runs as                                                     | Tier                 |
| :---------------------------- | :-------------------------------- | :--------------------------------------- | :--------------------------------------------------------------------------------------------------------------- | :---------------------------------------------------------- | :------------------- |
| **agent** (default)           | per-user GUI domain (`gui/<uid>`) | at the operator's login; stops at logout | the app (`SMAppService` agent, plist in the bundle) or `brew services start voxagent` (`~/Library/LaunchAgents`) | the operator's own account                                  | MVP (`VA-DEPLOY-04`) |
| **daemon** (owner preference) | system domain (`system`)          | at boot; keeps running across logout     | `sudo voxagentd service install --mode daemon` (`/Library/LaunchDaemons`)                                        | the dedicated non-root role account `_voxagent`, never root | v1 (`VA-DEPLOY-19`)  |

#### Platform facts this design rests on

Each point cites a primary source. Points marked **(unverified)** were not found in a primary source or not tested on a Mac; they are what spike S6 (§8.2) must settle before `VA-DEPLOY-19` is built.

1. **Domains and directories.** `~/Library/LaunchAgents` holds "per-user agents provided by the user" and `/Library/LaunchDaemons` "system-wide daemons provided by the administrator"; the `UserName` key "is only applicable for services that are loaded into the privileged system domain" ([launchd.plist(5)](https://keith.github.io/xcode-man-pages/launchd.plist.5.html), mirror of the Xcode man page).
2. **Homebrew.** `brew services` without `sudo` uses `~/Library/LaunchAgents` (started at login); with `sudo` it uses `/Library/LaunchDaemons` (started at boot), runs the service as root unless `--sudo-service-user` is given, and "trusts the Homebrew prefix owner to run arbitrary code as root" ([brew(1) `services`](https://docs.brew.sh/Manpage)). A formula declares its service in a `service do` block; `require_root` only makes brew hint at `sudo` ([Formula Cookbook](https://docs.brew.sh/Formula-Cookbook)).
3. **App-registered services.** Since macOS 13, `SMAppService` registers LaunchAgents and LaunchDaemons whose plists live in the app bundle; a registered agent is bootstrapped at once and at every login, and a daemon is not bootstrapped "until an admin approves the LaunchDaemon" in System Settings, then on each boot ([SMAppService](https://developer.apple.com/documentation/servicemanagement/smappservice), [register()](<https://developer.apple.com/documentation/servicemanagement/smappservice/register()>), [daemon(plistName:)](<https://developer.apple.com/documentation/servicemanagement/smappservice/daemon(plistname:)>)).
4. **No UI from a daemon.** "A daemon cannot display any GUI; more specifically, it is not allowed to connect to the window server." Frameworks at or below Core Services (Foundation, Security, Core Audio, AudioToolbox) are daemon-safe; AppKit and others above are not, and a framework missing from the table should be assumed unsafe ([TN2083 Daemons and Agents](https://developer.apple.com/library/archive/technotes/tn2083/_index.html), last updated for Mac OS X 10.5). So the tray, windows and notifications cannot live in the daemon.
5. **No TCC prompts for a daemon.** "Given that you're running outside of the user context, you're never going to get a TCC prompt. This was a deliberate design decision" (Apple DTS, [forum thread 128641](https://developer.apple.com/forums/thread/128641)); a daemon generally does not inherit its container app's TCC grants, even when installed with `SMAppService` (Apple DTS, [forum thread 853725](https://developer.apple.com/forums/thread/853725)). So the daemon gets no microphone, screen recording, accessibility or automation access in practice. Whether an MDM privacy profile could grant them is **(unverified)** and out of scope.
6. **Keychain.** Programs outside a user context, "like a `launchd` daemon, must target the file-based keychain. The data protection keychain is only available to programs running in a user context"; in the system context the search list holds only the System keychain ([TN3137](https://developer.apple.com/documentation/technotes/tn3137-on-mac-keychains)).
7. **Local network privacy (macOS 15+).** macOS automatically allows local network access to "any daemon started by `launchd`"; the exception "doesn't apply to `launchd` agents", which need the user's Local Network grant, attributed through `SMAppService` or the plist's `AssociatedBundleIdentifiers` ([TN3179](https://developer.apple.com/documentation/technotes/tn3179-understanding-local-network-privacy)). This only matters for meeting servers on the local network (for example a self-hosted Jitsi); loopback and internet hosts are not affected.
8. **Restart throttle.** launchd spawns a kept-alive job at most once every 10 s unless `ThrottleInterval` overrides it; `KeepAlive` `SuccessfulExit: false` restarts only after a non-zero exit; `ProcessType` `Background` applies resource limits, `Interactive` none ([launchd.plist(5)](https://keith.github.io/xcode-man-pages/launchd.plist.5.html)).
9. **FileVault.** With FileVault on, the startup disk stays locked until someone unlocks it at startup (Apple's deployment guide describes unlocking over SSH on Apple silicon with macOS 26 or later: [Manage FileVault](https://support.apple.com/guide/deployment/dep0a2cb7686/web)). That a LaunchDaemon on the data volume cannot start before that unlock is inferred, **(unverified)** on a Mac. Daemon mode therefore starts "at boot" without anyone present only on Macs without FileVault, or after an authenticated restart.
10. **Headless browser and OS speech in a daemon.** Whether the bot worker's headless Chromium runs as a LaunchDaemon child without a window server connection, and whether the macOS speech frameworks (system voices, SpeechAnalyzer; [decision 0007](../decisions/0007-local-speech.md)) work in the system context, is **(unverified)**. Neither framework is in TN2083's daemon-safe table, so by Apple's rule the speech helper is assumed unsafe until spike S6 shows otherwise.

#### What runs where

Meeting audio arrives over the network in the bot worker's browser, and the native app never captures the host microphone (Q-17), so neither mode needs the microphone grant. The differences are elsewhere:

| Function                                                              | Agent mode                                                               | Daemon mode                                                                                                                                                                      |
| :-------------------------------------------------------------------- | :----------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Control plane: API, MCP, sessions, state, storage, network            | `voxagentd serve` in the LaunchAgent                                     | `voxagentd serve` in the daemon                                                                                                                                                  |
| Bot workers: browser, virtual audio, meeting audio                    | children of the agent                                                    | children of the daemon, if spike S6 passes; otherwise daemon mode is not offered                                                                                                 |
| Local speech models (sherpa-onnx, after the Q-20 opt-in download)     | in the worker                                                            | in the worker; plain compute, no OS permission                                                                                                                                   |
| macOS machine speech (system voices, SpeechAnalyzer)                  | OS speech helper, a worker subprocess                                    | unavailable unless spike S6 passes: `features.osSpeech` is `false`, so a fresh install has no default voice until a local model is downloaded or a remote provider is configured |
| Tray, desktop window, notifications, tab discovery (`VA-JOIN-12`, v1) | the Tauri app in the operator's session                                  | the same app, registered as a login item for each operator; it is a client only, so it is absent while nobody is logged in                                                       |
| OS key store for the master key (`VA-PRIV-06`, v1; decision 0012)     | the operator's keychain                                                  | a key file owned by `_voxagent` (mode 0600), decision 0012's fallback; the System keychain is not used until a spike shows a non-root daemon can read its item                   |
| Remote backend credentials (`VA-DEPLOY-09`, v1)                       | the desktop app's keychain                                               | the same (they belong to the app, not the service)                                                                                                                               |
| Local Network grant (macOS 15+)                                       | asked once, attributed to VoxAgent                                       | not needed (automatic for daemons)                                                                                                                                               |
| Harnesses in attached mode (MVP, decision 0009)                       | run in the operator's session and connect to `127.0.0.1:7316`            | the same; with nobody logged in no attached harness exists, so a call started then ends with `harness_gone` (`VA-JOIN-15.AC5`)                                                   |
| Before login, after logout, during fast user switching                | not running before login; sessions end with `service_stopping` at logout | running; sessions continue                                                                                                                                                       |

#### Tray and CLI to daemon: transport and authentication

The daemon keeps the same transport as every other target: HTTP on `127.0.0.1:7316` with the operator token (agent harness spec §9.1). Any local account can open a loopback connection, so the token is the boundary, as in agent mode. The token file is owned by `_voxagent`, group `_voxagent`, mode 0640, and the operators of the deployment (Q-28: one operator by default) are members of the `_voxagent` group, so their tray and `voxagent` CLI can read it and other local users cannot. A Unix domain socket with peer credential checks (`LOCAL_PEERCRED`, recommended for daemon IPC in TN2083) was considered and not chosen: the browser UI and the harnesses need HTTP anyway, and one transport keeps the feature suite identical on every target (§2 rule 3).

The tray, the desktop window and the `voxagent` CLI find the active mode without configuration: if the daemon plist exists they use the daemon paths of §3.1, otherwise the per-user paths.

#### Files and ownership in daemon mode

| Path                                                  | Owner and mode             | Contents                                                                    |
| :---------------------------------------------------- | :------------------------- | :-------------------------------------------------------------------------- |
| `/Library/LaunchDaemons/<label>.plist`                | `root:wheel` 0644          | The launchd job (TN2083 recommends `root:wheel`, 0644 files, 0755 programs) |
| `/Library/Application Support/VoxAgent/`              | `root:wheel` 0755          | Parent directory only                                                       |
| `/Library/Application Support/VoxAgent/bin/voxagentd` | `root:wheel` 0755          | A copy of the service binary made at install and upgrade                    |
| `/Library/Application Support/VoxAgent/config/`       | `_voxagent:_voxagent` 0750 | `config.yaml` (0640), `operator-token` (0640), master key file (0600)       |
| `/Library/Application Support/VoxAgent/data/`         | `_voxagent:_voxagent` 0700 | SQLite store, content, downloaded models                                    |
| `/Library/Logs/VoxAgent/`                             | `_voxagent:_voxagent` 0750 | Service and worker logs, readable by operators                              |

The launchd label is `io.github.nsheaps.voxagent.service` (provisional: it follows the app's bundle identifier once that is fixed with signing, Q-30). The daemon runs a binary that only an administrator can change, so a non-admin operator cannot swap the code `_voxagent` runs.

#### launchd job contract

Both modes generate their plist from one template; golden files pin the output (§8.1).

| Key                                    | Agent mode                                                                            | Daemon mode                                                                |
| :------------------------------------- | :------------------------------------------------------------------------------------ | :------------------------------------------------------------------------- |
| `Label`                                | the label above (brew: `homebrew.mxcl.voxagent`)                                      | the label above                                                            |
| `ProgramArguments` or `BundleProgram`  | the binary in the app bundle or the brew `opt` path, then `serve`                     | `/Library/Application Support/VoxAgent/bin/voxagentd`, `serve`, `--system` |
| `UserName`, `GroupName`                | absent                                                                                | `_voxagent`, `_voxagent`                                                   |
| `RunAtLoad`                            | `true`                                                                                | `true`                                                                     |
| `KeepAlive`                            | `{ SuccessfulExit: false }`                                                           | same                                                                       |
| `ThrottleInterval`                     | `5`                                                                                   | `5`                                                                        |
| `ProcessType`                          | `Interactive` (live audio must not be throttled)                                      | `Interactive`                                                              |
| `AssociatedBundleIdentifiers`          | the app's bundle identifier, so Login Items and the Local Network grant name VoxAgent | the same                                                                   |
| `StandardOutPath`, `StandardErrorPath` | under `~/Library/Logs/VoxAgent/`                                                      | under `/Library/Logs/VoxAgent/`                                            |

The crash limit of `VA-DEPLOY-04.AC2` is the service's own: launchd has no start limit, so the service records its start times and, on the sixth start within 10 minutes, logs `crash_limit` and exits 0, which `SuccessfulExit: false` does not restart.

#### Choosing the mode

| Way                                            | Result                                                                                                                                                 |
| :--------------------------------------------- | :----------------------------------------------------------------------------------------------------------------------------------------------------- |
| First run of the app                           | agent mode (`SMAppService` agent)                                                                                                                      |
| `brew services start voxagent`                 | agent mode, plist written by Homebrew from the formula's `service do` block                                                                            |
| `voxagentd service install --mode agent`       | agent mode (the default when `--mode` is omitted)                                                                                                      |
| `sudo voxagentd service install --mode daemon` | daemon mode (v1); creates `_voxagent`, adds the invoking user (`SUDO_USER`) as an operator, migrates config and data                                   |
| App settings, "Start at boot, before login"    | runs the daemon install with administrator authorisation (v1)                                                                                          |
| `sudo brew services start voxagent`            | not supported: the service refuses to run as root (`VA-DEPLOY-19.AC2`); the doctor points to `sudo brew services stop voxagent` and the daemon install |

`SMAppService.daemon` was considered for daemon mode and not chosen for v1: it needs the signed bundle (Q-30) and cannot create the role account or serve brew installs. It can replace the plist file later for app installs without changing this contract.

## 4. Requirements: MVP

### VA-DEPLOY-04 Native macOS app with a background service (MVP)

Agent mode (§3.4) is the default and the only mode in the MVP; daemon mode is `VA-DEPLOY-19` (v1).

- **AC1** The app installs as a signed and notarised bundle; on first run it registers `voxagentd` in agent mode with `SMAppService`, so it starts at login with no visible window ([Q-15](../decisions/questions/Q-15-login-vs-boot-macos.md)).
- **AC2** After a crash the service is restarted within 5 s (`ThrottleInterval` 5, §3.4); after 5 crashes in 10 minutes it stays down and the tray shows `attention`.
- **AC3** Stopping and disabling the service are available from the tray and from settings; disabling removes the login registration.
- **AC4** OS permissions the service needs are requested once from the visible app, and the doctor (`VA-DOCS-02`) shows each one's state. Meeting audio comes from the bot's browser, not the microphone (Q-17), so the service requests no microphone grant; the only grant the MVP service may need is Local Network, for meeting servers on the local network (§3.4 fact 7). Spike S2 ([stack research](../research/stack-options.md#spikes-recommended-before-accepting-decisions)) confirms the list.
- **AC5** On sleep, active sessions enter `reconnecting` on wake (meeting join spec `VA-JOIN-15.AC3`); on logout the service stops cleanly and sessions end with `service_stopping`.
- **AC6** A Homebrew formula `voxagent` installs `voxagentd` and the `voxagent` CLI and declares a `service do` block (`run` `voxagentd serve` from the `opt` path, `keep_alive` on crash, `log_path` under `~/Library/Logs/VoxAgent/`); `brew services start voxagent` gives agent mode with the paths of §3.1, and `brew services stop voxagent` removes the login registration. The tray app is installed separately and connects to it like to an app-registered service.
- **AC7** `voxagentd service install [--mode agent]`, `voxagentd service uninstall [--purge]` and `voxagentd service status [--json]` manage agent mode without the app. `status` reports the mode, label, plist path, whether it is registered and running, the PID and the version; `/v1/version` reports `serviceMode: 'launch_agent'`.
- **AC8** Only one registration exists at a time: installing agent mode while a brew service, an app registration or daemon mode is registered refuses with the command that removes the other one, and the doctor reports two registrations as a failure.
- **AC9** Uninstall unregisters the job and stops the service; config and data stay unless `--purge` is given, which also deletes the config, data and log directories of §3.1. After `uninstall --purge` none of the agent-mode paths of §3.1 and no plist under `~/Library/LaunchAgents` for VoxAgent remain.
- **AC10** Under uid 0 the service refuses to start: it logs `refuse_root` naming the supported daemon install, exits 0 so launchd does not restart it, and the doctor reports it.

### VA-DEPLOY-05 Native Linux app with a background service (MVP)

- **AC1** Packages for the distributions in the deployment guide (at least Ubuntu 24.04 LTS and Fedora current, x64) install a systemd user unit for `voxagentd` started with the user session; `voxagentd enable-boot` enables lingering so it starts at boot.
- **AC2** Crash restart behaves as `VA-DEPLOY-04.AC2` (`Restart=on-failure` with a start limit).
- **AC3** On desktops without a tray host, the app installs a launcher entry that opens the UI and a status notification instead; this is reported by the doctor.
- **AC4** Headless Linux servers are directed to the container (`VA-DEPLOY-01`) by the install docs.

### VA-DEPLOY-06 Tray icon (MVP)

- **AC1** The tray shows one of three states: `idle` (service running, no active session), `in_call` (with the number of active sessions), `attention` (an approval is waiting, a session failed in the last 10 minutes, or the service is down).
- **AC2** The menu lists active sessions (agent, meeting, state) and offers: open UI, leave (per session), approve or deny pending approvals, start or stop the service, quit the tray.
- **AC3** Every action works with the UI window closed, through the HTTP API with the operator token.
- **AC4** When the service is not running, the tray shows `attention` and offers to start it.
- **AC5** While the service runs and an operator is logged in, the tray is present: it is registered as a login item for the operator in every service mode, and in agent mode it also starts with the service registration; quitting the tray while sessions are active asks for confirmation and warns that agents stay in their calls.
- **AC6** The tray finds the active service mode without configuration (§3.4) and shows it in its menu (`at login` or `at boot`); when it cannot read the operator token (daemon mode, user not an operator) it shows `attention` with the command that adds the user as an operator.

### VA-DEPLOY-07 Thin UI that never disturbs sessions (MVP)

- **AC1** Killing the UI process during an active session leaves the session `active`, with no gap in its transcript; reopening the UI shows the same live state within 2 s.
- **AC2** The UI keeps no session state of its own (it may cache view preferences only).
- **AC3** Version mismatches follow §3.2.
- **AC4** The UI behaves the same against agent mode and daemon mode; features the active mode lacks are hidden through `/v1/version` `features` (for example `osSpeech` in daemon mode, §3.4), not broken.

### VA-DEPLOY-08 Web UI served by the backend (MVP)

- **AC1** The service serves the same UI build at `/` that the desktop window loads.
- **AC2** Every feature in the UI works in a browser except those the target's `features` flags mark unavailable (tray, tab discovery); unavailable features are hidden, not broken.
- **AC3** By default the UI is reachable only on localhost; exposing it requires changing the listen address and creates a reminder in the UI to use TLS (a reverse proxy example is in the deployment guide).
- **AC4** Sign-in in a browser uses the operator token or an operator API key.

### VA-DEPLOY-01 Single container image (MVP)

- **AC1** One image, `ghcr.io/nsheaps/voxagent:<version>`, runs `voxagentd serve` as a non-root user, with `/data` as its only writable volume and port 7316.
- **AC2** `docker run -e VOXAGENT_ANALYTICS_ENABLED=true -v voxagent-data:/data -p 127.0.0.1:7316:7316 --shm-size=1g ghcr.io/nsheaps/voxagent:<version>` (set the variable to `false` to turn analytics off, analytics spec §2.1.5) gives a working deployment; the scripted call (agent harness spec §13) passes against it.
- **AC3** The image declares a `HEALTHCHECK` that calls `/health`.
- **AC4** The image contains the browser runtime and the machine-equivalent TTS used for headless Linux, and no speech models; models are downloaded on opt-in into `/data/models` (Q-20).
- **AC5** Several sessions run at once (`VA-DEPLOY-10`).

### VA-DEPLOY-02 Docker Compose (MVP)

- **AC1** A `compose.yaml` ships with profiles: default (service only), `local-voice` (adds a local STT and TTS service), `metrics` (adds Prometheus and Grafana scraping `/metrics`).
- **AC2** `docker compose up` with each profile passes the self-test.
- **AC3** `docker compose pull && docker compose up -d` upgrades without data loss (covered by `VA-DEPLOY-14` in v1; for MVP, a CI test upgrades from the previous commit's image).
- **AC4** The `local-voice` profile with analytics off makes no external connection during the self-test except to the meeting platform (checked by the egress test harness used for `VA-DEPLOY-15`).

### VA-DEPLOY-10 Several concurrent sessions (MVP)

- **AC1** Each session runs in its own bot worker process (meeting join spec); a worker crash ends only that session.
- **AC2** On the reference hardware (voice spec §8) four concurrent sessions each meet the voice latency budget; the deployment guide states measured memory and CPU per session.
- **AC3** API access to a session's transcript is limited to the session's own agent token and operator credentials.
- **AC4** Native sessions do not use the host's audio devices; each worker has its own virtual audio, so sessions never hear each other.

### VA-DEPLOY-12 Health endpoint and self-test (MVP)

- **AC1** `/health`, `/v1/health/ready` and `/v1/selftest` behave as in §3.3.
- **AC2** Each self-test stage reports `pass`, `fail` or `skipped` with a reason, and the whole test finishes within 60 s with local providers.
- **AC3** The UI and the doctor (`VA-DOCS-02`) show the latest self-test; a failing stage links to its troubleshooting entry.
- **AC4** An expired remote TTS key makes the `tts` stage fail with the provider's `auth` error code, without revealing the key.

### VA-DEPLOY-16 No VoxAgent-run backend required (MVP)

- **AC1** The full feature test suite passes in a network namespace with no route to any host operated by the VoxAgent project.
- **AC2** Optional project-hosted features (update checks, adapter pack updates) fail quietly with a status in the UI, never blocking a feature.
- **AC3** No feature requires an account with the VoxAgent project.

## 5. Settings

| Key                   | Default                                  | Values and requirement           |
| :-------------------- | :--------------------------------------- | :------------------------------- |
| `server.host`         | `127.0.0.1` (`0.0.0.0` in the container) | DEPLOY-08                        |
| `server.port`         | 7316                                     | DEPLOY-08                        |
| `server.publicUrl`    | unset                                    | DEPLOY-08, PART-05 (board links) |
| `egress.mode`         | `normal`                                 | `normal` or `zero` (DEPLOY-15)   |
| `updates.automatic`   | `ask`                                    | `off`, `ask`, `on` (DEPLOY-13)   |
| `workers.maxMemoryMb` | 1536                                     | DEPLOY-10                        |

## 6. Requirements: v1

### VA-DEPLOY-03 Kubernetes (v1)

- **AC1** A Helm chart installs the service as a Deployment with a PersistentVolumeClaim and namespace-scoped RBAC (decision 0011); `helm template` output passes schema validation in CI.
- **AC2** Each session runs in its own Pod created by the service; deleting a session pod fails only that session with `worker_crashed`.
- **AC3** A NetworkPolicy per session pod allows egress only to the meeting platform, the session's configured providers and the service; a test in a kind cluster with a policy-enforcing CNI shows other egress blocked.
- **AC4** Restarting the service Deployment re-attaches to running session pods by label; sessions stay `active`.

### VA-DEPLOY-09 Desktop UI against a remote backend (v1)

- **AC1** The desktop app and tray keep a list of backends (name, URL); credentials are stored in the OS keychain.
- **AC2** The active backend is always named in the window title and tray menu.
- **AC3** An unreachable backend shows a clear state and retry; features that need the local machine (`VA-JOIN-12`) are hidden for remote backends.

### VA-DEPLOY-11 amd64 and arm64 images (v1)

- **AC1** Every release publishes a multi-arch image (linux/amd64, linux/arm64) and native builds for macOS arm64, Linux x64 and Linux arm64.
- **AC2** CI runs the self-test on both image architectures; a missing architecture fails the release.

### VA-DEPLOY-13 Auto-update for the native app (v1)

- **AC1** With `updates.automatic` `ask` or `on`, the app checks for updates at most once a day; with `off` or in zero-egress mode it never does.
- **AC2** An update is installed only when no session is active, or after the operator confirms ending active sessions.
- **AC3** Updates are signature-checked before install; a failed update leaves the previous version running.

### VA-DEPLOY-14 Backup, restore and upgrade path (v1)

- **AC1** `voxagentd backup <file>` writes a consistent archive of config, data and secrets (secrets stay encrypted, `VA-PRIV-06`); `voxagentd restore <file>` restores it to an empty data directory.
- **AC2** CI upgrades a deployment with data from the previous release to the current one for each target type (native Linux, container) and checks agents, settings and transcripts survive.
- **AC3** Schema migrations are forward-only; the deployment guide documents how to roll back by restoring a backup.

### VA-DEPLOY-15 Verified zero-egress install (v1)

- **AC1** `egress.mode = zero` turns off update checks, adapter pack updates, analytics export, model downloads and every remote provider; settings that would cause egress are rejected while it is on.
- **AC2** An automated test runs a full scripted call on the test platform with local providers, inside a network namespace that logs and blocks every connection except localhost; any attempted connection fails the test.
- **AC3** A second variant allows only the meeting platform's hosts and the harness's model provider and runs against a real platform in the nightly suite.
- **AC4** The privacy page (`VA-DOCS-08`) lists exactly the connections each configuration makes, generated from the same allow-lists the tests use.

### VA-DEPLOY-19 macOS daemon mode: start at boot as a LaunchDaemon (v1)

The owner's preferred mode ([Q-15](../decisions/questions/Q-15-login-vs-boot-macos.md)); whether it should become the default is [Q-61](../decisions/questions/Q-61-macos-daemon-vs-agent.md). Built only after spike S6 (§8.2) passes; if S6 shows bot workers cannot run in the system context, this requirement is reopened instead of shipped with broken sessions.

- **AC1** `sudo voxagentd service install --mode daemon` creates the hidden role account and group `_voxagent` if missing, adds the invoking user (`SUDO_USER`) to the group as an operator, lays out the files of §3.4 with the owners and modes listed there, writes `/Library/LaunchDaemons/<label>.plist` per the job contract of §3.4 and bootstraps it in the system domain. Run without root it refuses and prints the `sudo` command. The app offers the same from settings ("Start at boot, before login") with administrator authorisation.
- **AC2** The service runs as `_voxagent`, never as root (`VA-DEPLOY-04.AC10`); `sudo brew services start voxagent`, which would run it as root, is detected by the doctor with the commands to replace it by daemon mode.
- **AC3** After a reboot with no user logged in (and FileVault off or unlocked, §3.4 fact 9), `GET /health` answers within 60 s of the login window appearing, and the scripted call (agent harness spec §13) with a harness started over SSH passes.
- **AC4** Logging out, or switching to another user, leaves the service and its sessions running; at the operator's next login the tray shows sessions that started or ended meanwhile.
- **AC5** The tray and `voxagent` CLI of an operator reach the daemon over `127.0.0.1:7316` with the operator token from the group-readable file (§3.4); a local user who is not an operator cannot read the token and gets `401` on authenticated endpoints. `sudo voxagentd service add-operator <user>` and `remove-operator <user>` manage the group.
- **AC6** Features that need a user session are absent from the daemon, not broken: it never connects to the window server, posts no notifications itself (the tray does) and uses no data protection keychain (§3.4 facts 4 to 6). `/v1/version` reports `serviceMode: 'launch_daemon'` and `features.osSpeech: false` unless spike S6 showed the macOS speech helper works in the system context; the setup wizard (`VA-DOCS-01`) then offers a local model or a remote provider for voice.
- **AC7** Switching modes is one command: `sudo voxagentd service install --mode daemon` on an agent-mode install, or `sudo voxagentd service install --mode agent` on a daemon install (the invoking operator becomes the owner), refuses while a session is active, then stops and unregisters the old job, moves config and data to the other mode's paths with the right owner, registers the new one and passes the self-test. Agents, settings and transcripts survive the switch (checked like `VA-DEPLOY-14.AC2`).
- **AC8** Upgrade: re-running the daemon install from a newer version replaces the binary copy, waits until no session is active (or, after the operator confirms, ends them with `service_stopping`, as `VA-DEPLOY-13.AC2`) and restarts the job. The doctor reports a daemon older than the installed app or `voxagentd` on `PATH`, with the upgrade command.
- **AC9** `sudo voxagentd service uninstall` boots the job out of the system domain and removes the plist and the binary copy, keeping config, data and logs; `--purge` also removes them and the `_voxagent` account and group. After `--purge` none of the daemon-mode paths of §3.4 remain.
- **AC10** The deployment guide (`VA-DOCS-05`) states which features each mode has, using the table of §3.4, including that daemon mode starts before login only without FileVault or after an authenticated restart.

## 7. Non-goals

| ID           | Feature                                               | Note                                        |
| :----------- | :---------------------------------------------------- | :------------------------------------------ |
| VA-DEPLOY-17 | Windows app                                           | Windows hosts can run the container (Q-21). |
| VA-DEPLOY-18 | Hosted SaaS, paid tiers or billing run by the project | See feature doc.                            |

## 8. Verification

- Feature suite against each target (native Linux in CI; macOS on a macOS runner; container; kind cluster in v1).
- Lifecycle tests: kill the UI, kill a worker, kill and restart the service, simulate sleep and wake on the test platform.
- Egress harness: a network namespace with connection logging and an allow-list, shared by `VA-DEPLOY-02.AC4`, `VA-DEPLOY-15` and `VA-DEPLOY-16`.
- Upgrade tests from the previous release (v1).

### 8.1 Service registration without a Mac

CI on Linux cannot run launchd, so the generated files are pinned and checked statically, and a macOS runner checks the real thing:

| Check                      | Where                       | What it proves                                                                                                                                                                                                                                                                                          |
| :------------------------- | :-------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Golden files               | unit tests, Linux CI        | The plist generator's output for agent mode (app and `voxagentd service install`), daemon mode and the brew formula's `service do` block, and the systemd user unit, match committed golden files byte for byte.                                                                                        |
| Plist structure            | unit tests, Linux CI        | Each generated plist parses as an XML property list, has the keys and value types of the §3.4 job contract, and has no `UserName` in agent mode.                                                                                                                                                        |
| Unit file lint             | integration tests, Linux CI | `systemd-analyze verify` accepts the generated user unit (`VA-DEPLOY-05`).                                                                                                                                                                                                                              |
| `plutil -lint`             | macOS runner                | The generated plists and the golden files are valid property lists to macOS itself.                                                                                                                                                                                                                     |
| Agent mode lifecycle       | macOS runner                | `voxagentd service install`, `launchctl print gui/<uid>/<label>`, kill the service and see it back within 5 s, six crashes leave it down, `uninstall --purge` leaves no file (`VA-DEPLOY-04.AC2`, `AC7`, `AC9`).                                                                                        |
| Daemon mode lifecycle (v1) | macOS runner, with `sudo`   | The same in the system domain, plus owners and modes of §3.4, the operator-token permissions (`VA-DEPLOY-19.AC5`), mode switching and purge. GitHub-hosted macOS runners run with passwordless `sudo` ([runner reference](https://docs.github.com/en/actions/reference/runners/github-hosted-runners)). |
| Not automated              | manual release check        | `SMAppService` registration and the System Settings approval need the signed app (Q-30) and a person; a reboot with nobody logged in (`VA-DEPLOY-19.AC3`) needs a Mac that can reboot unattended.                                                                                                       |

### 8.2 Spike S6: system context on macOS

Before `VA-DEPLOY-19` is built, a spike on the macOS runner runs `voxagentd serve` as a LaunchDaemon under `_voxagent` and records, with logs: (1) a bot worker's headless browser joins the local test platform and completes the scripted call; (2) the macOS speech helper synthesises and recognises the self-test phrases, or fails with which error; (3) a non-root daemon can or cannot read a System keychain item created for it at install. Results go to `docs/research/`; (1) failing reopens `VA-DEPLOY-19`, (2) sets `features.osSpeech` in daemon mode, (3) decides the master key source.

## 9. Assumptions on open questions

| Q    | Assumption in this spec                                                                                                                                                                                                                       |
| :--- | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Q-5  | MVP includes the native service, tray and thin UI on macOS and Linux, plus the container and Compose; Kubernetes is v1.                                                                                                                       |
| Q-13 | VoxAgent ships its own service and web UI.                                                                                                                                                                                                    |
| Q-15 | Answered: login start is acceptable for now; brew service and/or LaunchDaemon, LaunchDaemon preferred. Agent mode (login) is the MVP default, daemon mode is v1 (§3.4, `VA-DEPLOY-19`). Linux unchanged: at login, or at boot with lingering. |
| Q-16 | Answered 2026-11-28: the tray and desktop window are a Tauri 2 app with a small Rust layer (decision 0003); nothing in this spec depends on Rust.                                                                                             |
| Q-17 | Answered 2026-11-28: meeting audio only; the native app does not capture the laptop microphone. Direct conversations on Slack and Discord (`VA-JOIN-23`, v1) come through the platform, not the microphone.                                   |
| Q-21 | Windows is out of scope.                                                                                                                                                                                                                      |
| Q-61 | Agent mode stays the default and daemon mode is an opt-in v1 mode until the owner decides otherwise.                                                                                                                                          |

## 10. Traceability

| ID           | Tier     | Sections                   |
| :----------- | :------- | :------------------------- |
| VA-DEPLOY-01 | MVP      | §3.1, §4                   |
| VA-DEPLOY-02 | MVP      | §4                         |
| VA-DEPLOY-03 | v1       | §2, §6                     |
| VA-DEPLOY-04 | MVP      | §3.1, §3.4, §4, §8.1       |
| VA-DEPLOY-05 | MVP      | §3.1, §4, §8.1             |
| VA-DEPLOY-06 | MVP      | §3.4, §4                   |
| VA-DEPLOY-07 | MVP      | §2, §3.2, §4               |
| VA-DEPLOY-08 | MVP      | §3.1, §4, §5               |
| VA-DEPLOY-09 | v1       | §6                         |
| VA-DEPLOY-10 | MVP      | §4, §5                     |
| VA-DEPLOY-11 | v1       | §6                         |
| VA-DEPLOY-12 | MVP      | §3.3, §4                   |
| VA-DEPLOY-13 | v1       | §5, §6                     |
| VA-DEPLOY-14 | v1       | §6                         |
| VA-DEPLOY-15 | v1       | §5, §6, §8                 |
| VA-DEPLOY-16 | MVP      | §4, §8                     |
| VA-DEPLOY-17 | non-goal | §7                         |
| VA-DEPLOY-18 | non-goal | §7                         |
| VA-DEPLOY-19 | v1       | §3.1, §3.4, §6, §8.1, §8.2 |
