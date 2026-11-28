# Deployment and service

Where VoxAgent runs and how people operate it: a native app on macOS and Linux built around a background service, a tray icon and a thin UI, and headless deployments as a container, with Docker Compose or on Kubernetes. IDs `VA-DEPLOY-*` from the [feature matrix](../feature-matrix.md#deploy-deployment-and-service).

These are owner constraints ([CLAUDE.md](../../../CLAUDE.md)). For comparison: Vibeconferencing is an Electron desktop app (macOS confirmed, Linux and Windows claimed but unverified) with an AWS "cloud box" VM for always-on use, and depends on a closed vendor-hosted backend for sign-in, rooms and the whiteboard ([VC §0][vc-id], [VC §2.12][vc-deploy]). Vexa ships Docker Compose, a single-container "Lite" and a beta Helm chart, but no native app ([VX §8][vx-deploy]). The desktop shell is Tauri 2 ([decision 0003](../../decisions/0003-service-and-desktop-shell.md), owner-approved direction from Q-16); packaging is decided in decision records, not here.

Terms used below:

- **Service**: the long-running VoxAgent backend that owns sessions.
- **UI**: the user interface, a client of the service, either in a desktop window or a browser.

## MVP

### VA-DEPLOY-04 Native macOS app with a background service

- **What:** On macOS, the service starts at login as a per-user LaunchAgent, registered by the app or as a Homebrew service (owner question Q-15), and keeps running in the background; it owns every session. Starting at boot as a LaunchDaemon, the owner's preferred mode, is VA-DEPLOY-19 (v1).
- **Why:** Owner constraint. Vibeconferencing's app is the session: closing it ends the calls ([VC §2.12][vc-deploy]).
- **User story:** As a Mac user, my scheduled agent joins its 9 am call even if I never opened the VoxAgent window.
- **Acceptance sketch:** Installs as a signed app or with Homebrew (`brew services start voxagent`); the service starts at login without a visible window; it restarts after a crash; it can be stopped and disabled from the tray and settings.
- **Edge cases:** OS permissions that must be granted once from a visible UI (the service needs no microphone, since meeting audio comes from the bot's browser, Q-17). Sleep and wake during a call. User logs out (sessions end). The Mac reboots and nobody logs in (nothing runs until login; see VA-DEPLOY-19).
- **Privacy:** A background service that can hear calls must be visible: tray icon always present while running, sessions listed (VA-DEPLOY-06).

### VA-DEPLOY-05 Native Linux app with a background service

- **What:** As VA-DEPLOY-04, on Linux; the service starts at login, or at boot when lingering is enabled.
- **Why:** Owner constraint; Vibeconferencing's Linux support is unverified ([VC §0][vc-id]).
- **User story:** As a Linux developer, I get the same always-on agent as Mac users.
- **Acceptance sketch:** Installs on the distributions listed in the deployment guide; service managed by the user's session manager; same behaviour as macOS.
- **Edge cases:** Desktop environments without a tray. Wayland screen-capture restrictions. Headless Linux servers (use the container, VA-DEPLOY-01).
- **Privacy:** As VA-DEPLOY-04.

### VA-DEPLOY-06 Tray icon

- **What:** A tray (menu bar) icon that talks to the service: shows whether agents are in calls, lets the user open the UI, leave a call, approve requests and quit.
- **Why:** Owner constraint.
- **User story:** As an operator, I glance at the menu bar to see that my agent is in a call, and end it in two clicks.
- **Acceptance sketch:** The icon shows at least: idle, in call, needs attention (approval, failure). Actions work with the UI closed.
- **Edge cases:** Service not running (icon offers to start it). Several agents in several calls.
- **Privacy:** The icon is the always-visible signal that an agent is listening.

### VA-DEPLOY-07 Thin UI that never disturbs sessions

- **What:** The UI holds no session state; opening, closing, crashing or updating it never affects running sessions.
- **Why:** Owner constraint.
- **User story:** As an operator, I close the window mid-call and the agent stays in the call.
- **Acceptance sketch:** Killing the UI process during a call leaves the session `active`; reopening shows the same live state.
- **Edge cases:** UI and service versions differ after an update (compatibility rules in the spec).
- **Privacy:** None.

### VA-DEPLOY-08 Web UI served by the backend

- **What:** The same UI is served by the service over HTTP, so any browser can manage a deployment.
- **Why:** Owner constraint; Vexa serves a web UI ([VX §9][vx-ui]). Needed for container and Kubernetes deployments, which have no desktop.
- **User story:** As an operator running VoxAgent on a server, I manage agents from my browser.
- **Acceptance sketch:** Feature parity between the desktop window and the browser for everything except OS-level features (tray, tab detection).
- **Edge cases:** Access from another machine (authentication, VA-AGENT-17; TLS guidance in the deployment guide).
- **Privacy:** Bound to localhost by default; exposing it is an explicit setting.

### VA-DEPLOY-01 Single container image

- **What:** One container image that runs the service headless, with everything needed to join calls.
- **Why:** Owner constraint. Replaces Vibeconferencing's AWS-specific cloud box ([VC §2.12][vc-deploy]); comparable to Vexa Lite, which is effectively one browser session at a time ([VX §8][vx-deploy]).
- **User story:** As an operator, I run one container on my home server and my agents are always available.
- **Acceptance sketch:** `docker run` with a data volume and a config gives a working deployment; several sessions at once (VA-DEPLOY-10); health check (VA-DEPLOY-12).
- **Edge cases:** Local STT/TTS models in a container (size, GPU access). Shared memory and sandbox settings needed by browsers.
- **Privacy:** Data stays in the mounted volume.

### VA-DEPLOY-02 Docker Compose

- **What:** A Compose file for the service plus optional companions (for example a local STT or TTS service, a metrics stack).
- **Why:** Owner constraint; Vexa's main deployment path ([VX §8][vx-deploy]).
- **User story:** As a self-hoster, I start a full local stack with one command.
- **Acceptance sketch:** Documented profiles: minimal, with local voice providers, with metrics. Upgrades keep data.
- **Privacy:** A profile with every provider local and analytics off connects only to the meeting platform; the harness still reaches its own model provider (VA-DEPLOY-15).

### VA-DEPLOY-10 Several concurrent sessions

- **What:** One service runs several sessions at once: several agents, several meetings.
- **Why:** Vibeconferencing needs a separate app instance per bot; Vexa a workload per bot ([VC §2.9][vc-multi], [VX §8][vx-deploy]).
- **User story:** As an operator, my coding agent and my note-taker each attend different meetings at the same time.
- **Acceptance sketch:** Sessions are isolated (a crash in one does not end the others); the concurrency cap applies (VA-JOIN-19).
- **Edge cases:** One machine's audio devices shared by several native sessions.
- **Privacy:** Sessions cannot read each other's transcripts unless the operator allows it.

### VA-DEPLOY-12 Health endpoint and self-test

- **What:** A health endpoint and a self-test that exercise the whole pipeline (platform reachable, STT, TTS, harness connection) before a meeting.
- **Why:** Vexa has `/health` with an STT probe and a `make probe` journey ([VX §9][vx-ui]); Vibeconferencing plans a doctor ([VC §1][vc-sum]). Pairs with VA-DOCS-02.
- **User story:** As an operator, I find out the TTS key expired before the meeting, not in it.
- **Acceptance sketch:** Health is machine-readable for containers and Kubernetes; the self-test reports each stage as pass, fail or skipped with a reason.
- **Privacy:** Self-test uses synthetic audio, never recorded meeting audio.

### VA-DEPLOY-16 No VoxAgent-run backend required

- **What:** Every feature works with only the operator's own deployment and the providers they chose; nothing depends on a service run by the VoxAgent project.
- **Why:** Vibeconferencing's sign-in, rooms and whiteboard depend on its closed hosted backend ([VC §2.12][vc-deploy]).
- **User story:** As a self-hoster, VoxAgent keeps working if the project's website disappears.
- **Acceptance sketch:** A test deployment with no route to project-run hosts passes the full feature test suite (except optional update checks, which fail gracefully).
- **Privacy:** Foundation for zero egress.

## v1

### VA-DEPLOY-03 Kubernetes

- **What:** Manifests or a chart to run VoxAgent on Kubernetes, with each meeting session isolated in its own workload.
- **Why:** Owner constraint; Vexa's Helm chart runs a pod per bot but has no NetworkPolicy ([VX §8][vx-deploy], [VX §10][vx-sec]).
- **User story:** As a platform team, we run VoxAgent for our organisation on our cluster.
- **Acceptance sketch:** Installs on a standard cluster; network policies restrict egress to configured providers; sessions survive a service replica restart or fail with a reason.
- **Privacy:** Egress limited by policy by default.

### VA-DEPLOY-09 Desktop UI against a remote backend

- **What:** The desktop UI and tray can connect to a VoxAgent service on another machine instead of the local one.
- **Why:** Owner constraint.
- **User story:** As an operator, I manage the agents on my server from my laptop's tray.
- **Acceptance sketch:** Add, switch and remove backends; authentication per VA-AGENT-17; clear indication of which backend is active.
- **Edge cases:** Backend unreachable. Features that need the local machine (tab detection, VA-JOIN-12).

### VA-DEPLOY-11 amd64 and arm64 images

- **What:** Container images and native builds for both architectures.
- **Why:** Vexa's bot image is amd64-only ([VX §13][vx-gaps]).
- **Acceptance sketch:** Every release publishes both; CI runs the self-test on both.

### VA-DEPLOY-13 Auto-update for the native app

- **What:** The native app checks for, downloads and installs updates, with the operator's consent, without ending sessions unexpectedly.
- **Why:** Parity ([VC §1][vc-sum]).
- **Acceptance sketch:** Updates wait until no session is active, or ask. Off in zero-egress mode.
- **Privacy:** Update checks are egress, listed on the privacy page (VA-DOCS-08).

### VA-DEPLOY-14 Backup, restore and upgrade path

- **What:** Documented and tested backup, restore and version upgrade for every deployment target.
- **Why:** Vexa documents none ([VX §13][vx-gaps]).
- **Acceptance sketch:** Upgrade from the previous release keeps data, tested in CI.

### VA-DEPLOY-15 Verified zero-egress install

- **What:** A documented configuration (local STT and TTS, analytics off, update checks off) in which VoxAgent makes no network connection except to the meeting platform and the harness's own model provider, checked by an automated test.
- **Why:** Owner privacy constraint; Vibeconferencing's "local" claims are overstated and Vexa's air-gap is untested ([VC §0][vc-id], [VX §8][vx-deploy]).
- **User story:** As a privacy officer, I can verify what VoxAgent sends where.
- **Acceptance sketch:** CI runs a session with all egress except an allow-list blocked and logged; any unexpected connection fails the test.
- **Privacy:** This is the privacy guarantee in testable form.

### VA-DEPLOY-19 macOS daemon mode (start at boot)

- **What:** An opt-in macOS mode in which the service runs as a LaunchDaemon: it starts at boot, before anyone logs in, and keeps sessions running across logout and user switching. The tray and UI stay per-user clients.
- **Why:** The owner prefers a LaunchDaemon (Q-15). Whether it becomes the default is Q-61.
- **User story:** As the owner of an always-on Mac mini, my agents' service is up after a power cut without anyone logging in.
- **Acceptance sketch:** One administrator command installs it and switches back; the service never runs as root; operators' trays reach it, other local users cannot; features a daemon cannot have (UI, notifications, possibly the macOS system voices) are hidden, not broken.
- **Edge cases:** FileVault keeps the Mac locked at startup until someone unlocks it. Harnesses that attach from a user session are absent while nobody is logged in. Homebrew's `sudo brew services` would run it as root and is not supported.
- **Privacy:** With nobody logged in there is no tray to show that an agent is in a call; the deployment guide says so, and the tray shows what ran when the operator next logs in.

## Non-goals

| ID           | Feature                                               | Reason                                                                                                                                                              |
| :----------- | :---------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| VA-DEPLOY-17 | Windows app                                           | Not in the owner's targets (macOS, Linux); Windows hosts can run the container. Vibeconferencing's Windows build is unverified ([VC §0][vc-id]). Revisit on demand. |
| VA-DEPLOY-18 | Hosted SaaS, paid tiers or billing run by the project | VoxAgent is free, open source and self-hosted. Vexa sells a hosted cloud ([VX §7][vx-auth]).                                                                        |

[vc-id]: ../../research/vibe-conferencing-feature-inventory.md#0-identity-and-confidence-read-first
[vc-sum]: ../../research/vibe-conferencing-feature-inventory.md#1-summary-table
[vc-multi]: ../../research/vibe-conferencing-feature-inventory.md#29-multi-agent--multi-human-rooms
[vc-deploy]: ../../research/vibe-conferencing-feature-inventory.md#212-self-host--deploy
[vx-auth]: ../../research/vexa-feature-inventory.md#7-auth-tiers-pricing-hosted-vs-self-host
[vx-deploy]: ../../research/vexa-feature-inventory.md#8-deployment
[vx-ui]: ../../research/vexa-feature-inventory.md#9-ui-sdks-analytics
[vx-sec]: ../../research/vexa-feature-inventory.md#10-security-and-privacy
[vx-gaps]: ../../research/vexa-feature-inventory.md#13-gaps-and-weaknesses-voxagent-could-beat
