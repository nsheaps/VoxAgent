# Spec: deployment and service

- Status: draft
- Area: `VA-DEPLOY` ([feature doc](../product/features/deployment-and-service.md), [matrix](../product/feature-matrix.md#deploy-deployment-and-service))
- Related decisions: [0003 service and desktop shell](../decisions/0003-service-and-desktop-shell.md), [0004 backend runtime](../decisions/0004-backend-runtime.md), [0005 UI and docs frameworks](../decisions/0005-ui-and-docs-frameworks.md) (UI framework `accepted`: Svelte 5), [0011 Kubernetes session pods](../decisions/0011-kubernetes-session-pods.md) (the others `proposed`)
- Depends on: [agent harness and tools spec](agent-harness-and-tools.md) (auth), [meeting join and platforms spec](meeting-join-and-platforms.md) (sessions, bot workers)
- Owner questions this spec depends on: Q-5, Q-13, Q-15, Q-16, Q-17, Q-21 (see [Assumptions](#9-assumptions-on-open-questions))

Where VoxAgent runs and how it is operated: the service (`voxagentd`) and its process model, the native app (service, tray, thin UI) on macOS and Linux, the web UI, the container, Docker Compose, Kubernetes, health and self-test, updates, backup and upgrade, and the no-project-backend and zero-egress guarantees.

## 1. Scope

In scope: process model, configuration and data layout, packaging per target, lifecycle (start, stop, crash, sleep), UI/service compatibility, health and self-test contracts, update, backup, restore and upgrade, egress guarantees.

Out of scope: the API itself (agent harness spec), sessions (meeting join spec), metrics and analytics content (analytics/privacy spec). The choice of desktop shell and runtime is in decisions 0003 to 0005 (the shell is Tauri 2, the owner-approved direction from Q-16); this spec states only the behaviour they must deliver.

## 2. Architecture

```mermaid
flowchart TB
  subgraph Native["Native app (macOS, Linux)"]
    lm["launchd LaunchAgent / systemd user unit"] --> svc1["voxagentd"]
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

| Item           | macOS                                                | Linux (native)                          | Container                            |
| :------------- | :--------------------------------------------------- | :-------------------------------------- | :----------------------------------- |
| Config file    | `~/Library/Application Support/VoxAgent/config.yaml` | `$XDG_CONFIG_HOME/voxagent/config.yaml` | `/data/config.yaml`                  |
| Data directory | `~/Library/Application Support/VoxAgent/data`        | `$XDG_DATA_HOME/voxagent`               | `/data`                              |
| Operator token | `<config dir>/operator-token` (mode 0600)            | same                                    | `/data/operator-token` (mode 0600)   |
| Logs           | `~/Library/Logs/VoxAgent/`                           | `$XDG_STATE_HOME/voxagent/logs`         | stdout (JSON lines) and `/data/logs` |
| Listen address | `127.0.0.1:7316`                                     | `127.0.0.1:7316`                        | `0.0.0.0:7316`                       |

- Every setting can also be given as an environment variable `VOXAGENT_<SECTION>_<KEY>` (for example `VOXAGENT_SERVER_PORT`); the environment wins over the file.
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

## 4. Requirements: MVP

### VA-DEPLOY-04 Native macOS app with a background service (MVP)

- **AC1** The app installs as a signed and notarised bundle; on first run it registers `voxagentd` as a per-user LaunchAgent that starts at login with no visible window (Q-15: login, not boot).
- **AC2** After a crash the service is restarted within 5 s; after 5 crashes in 10 minutes it stays down and the tray shows `attention`.
- **AC3** Stopping and disabling the service are available from the tray and from settings; disabling removes the login registration.
- **AC4** OS permissions the service needs are requested once from the visible app, and the doctor (`VA-DOCS-02`) shows each one's state. Which permissions apply depends on spike S2 ([stack research](../research/stack-options.md#spikes-recommended-before-accepting-decisions)); meeting audio comes from the bot's browser, not the microphone (Q-17).
- **AC5** On sleep, active sessions enter `reconnecting` on wake (meeting join spec `VA-JOIN-15.AC3`); on logout the service stops cleanly and sessions end with `service_stopping`.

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
- **AC5** While the service runs, the tray is present (it starts with the service registration); quitting the tray while sessions are active asks for confirmation and warns that agents stay in their calls.

### VA-DEPLOY-07 Thin UI that never disturbs sessions (MVP)

- **AC1** Killing the UI process during an active session leaves the session `active`, with no gap in its transcript; reopening the UI shows the same live state within 2 s.
- **AC2** The UI keeps no session state of its own (it may cache view preferences only).
- **AC3** Version mismatches follow §3.2.

### VA-DEPLOY-08 Web UI served by the backend (MVP)

- **AC1** The service serves the same UI build at `/` that the desktop window loads.
- **AC2** Every feature in the UI works in a browser except those the target's `features` flags mark unavailable (tray, tab discovery); unavailable features are hidden, not broken.
- **AC3** By default the UI is reachable only on localhost; exposing it requires changing the listen address and creates a reminder in the UI to use TLS (a reverse proxy example is in the deployment guide).
- **AC4** Sign-in in a browser uses the operator token or an operator API key.

### VA-DEPLOY-01 Single container image (MVP)

- **AC1** One image, `ghcr.io/nsheaps/voxagent:<version>`, runs `voxagentd serve` as a non-root user, with `/data` as its only writable volume and port 7316.
- **AC2** `docker run -v voxagent-data:/data -p 127.0.0.1:7316:7316 --shm-size=1g ghcr.io/nsheaps/voxagent:<version>` gives a working deployment; the scripted call (agent harness spec §13) passes against it.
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

## 9. Assumptions on open questions

| Q    | Assumption in this spec                                                                                                                                                                                     |
| :--- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Q-5  | MVP includes the native service, tray and thin UI on macOS and Linux, plus the container and Compose; Kubernetes is v1.                                                                                     |
| Q-13 | VoxAgent ships its own service and web UI.                                                                                                                                                                  |
| Q-15 | macOS starts the service at login (per-user LaunchAgent); Linux at login, or at boot with lingering enabled.                                                                                                |
| Q-16 | Answered 2026-11-28: the tray and desktop window are a Tauri 2 app with a small Rust layer (decision 0003); nothing in this spec depends on Rust.                                                           |
| Q-17 | Answered 2026-11-28: meeting audio only; the native app does not capture the laptop microphone. Direct conversations on Slack and Discord (`VA-JOIN-23`, v1) come through the platform, not the microphone. |
| Q-21 | Windows is out of scope.                                                                                                                                                                                    |

## 10. Traceability

| ID           | Tier     | Sections     |
| :----------- | :------- | :----------- |
| VA-DEPLOY-01 | MVP      | §3.1, §4     |
| VA-DEPLOY-02 | MVP      | §4           |
| VA-DEPLOY-03 | v1       | §2, §6       |
| VA-DEPLOY-04 | MVP      | §3.1, §4     |
| VA-DEPLOY-05 | MVP      | §3.1, §4     |
| VA-DEPLOY-06 | MVP      | §4           |
| VA-DEPLOY-07 | MVP      | §2, §3.2, §4 |
| VA-DEPLOY-08 | MVP      | §3.1, §4, §5 |
| VA-DEPLOY-09 | v1       | §6           |
| VA-DEPLOY-10 | MVP      | §4, §5       |
| VA-DEPLOY-11 | v1       | §6           |
| VA-DEPLOY-12 | MVP      | §3.3, §4     |
| VA-DEPLOY-13 | v1       | §5, §6       |
| VA-DEPLOY-14 | v1       | §6           |
| VA-DEPLOY-15 | v1       | §5, §6, §8   |
| VA-DEPLOY-16 | MVP      | §4, §8       |
| VA-DEPLOY-17 | non-goal | §7           |
| VA-DEPLOY-18 | non-goal | §7           |
