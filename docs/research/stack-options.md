# Stack options for VoxAgent

- Status: research input to decision records (not a decision)
- Date: 2026-11-28
- Author: Road Runner (deep researcher)
- Scope: desktop shell and service lifecycle, backend runtime, web UI and docs site, harness abstraction, local speech, and observability/analytics.

**How to read this.** Each area starts with a comparison table, then the analysis, then a **recommended default** and a **runner-up**. Versions come from the package registries on 2026-11-28 (npm, crates.io, PyPI, the Go module proxy), unless a row says otherwise. **(unverified)** marks a claim that comes from one secondary source or that I could not confirm. Confidence levels: High / Medium-High / Medium / Low.

**Licence context.** VoxAgent is GPL-3.0 ([LICENSE](../../LICENSE)). GPL-3.0 components such as Piper and espeak-ng are therefore compatible. The licence column flags what an owner might still care about: non-OSI terms, model-weight terms, and AGPL network clauses.

## Summary of recommendations

| Area | Recommended default | Runner-up | Confidence |
| :-- | :-- | :-- | :-- |
| 1. Desktop shell + service lifecycle | A **separate service binary** (`voxagentd`) run by a launchd LaunchAgent (registered with `SMAppService`) or a systemd **user** unit, plus a **Tauri 2** tray/UI app that is only a client | Electrobun 2 tray/UI app (TS-only, org precedent) with the same service split | Medium-High |
| 2. Backend runtime | **TypeScript on Bun** (Hono) for the control plane; media and bot **workers as separate processes** (Node for LiveKit Agents, Playwright for browser bots) | Go service (pion/webrtc, LiveKit server SDK), which also makes Wails 3 a single-language shell | Medium-High |
| 3. Web UI / docs | **Vite 8 + React 19 SPA** in a shared `ui` package, served by the backend and loaded by the desktop webview; **Astro 7 + Starlight** docs with Playwright-captured screenshots | Svelte 5 or Solid 2 for the UI if bundle size wins; Fumadocs for docs | Medium-High (UI), High (docs) |
| 4. Harness abstraction | **ACP** as the control protocol (VoxAgent is the ACP client) + **MCP** to give harnesses VoxAgent's meeting tools; native SDK adapters only where ACP falls short | Per-harness native adapters (Claude Agent SDK, Codex app-server, `opencode serve`, Hermes API server) behind one internal interface | High |
| 5. Local speech | **sherpa-onnx** as the one local runtime (Parakeet / Whisper / Moonshine STT, Kokoro / Piper-VITS TTS, Silero VAD), plus OS-native helpers (macOS SpeechAnalyzer + AVSpeechSynthesizer; Linux espeak-ng / speech-dispatcher) and remote providers behind one interface | whisper.cpp + Piper as separate processes (the Handy-style stack) | Medium |
| 6. Observability / analytics | **OpenTelemetry JS SDK 3** for traces/metrics with a local **Prometheus `/metrics`**, a **local analytics event store** shown in-app, and an optional exporter to self-hosted **PostHog** or **Umami** | Plausible CE (AGPL) as the export target | Medium-High |

---

## 1. Desktop shell, tray, and service lifecycle

### Comparison table

| Option | Version (2026-11-28) | Language of shell | Tray | Autostart / login item | Linux | Bundle size (claimed) | Maturity | Notes |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| **Tauri 2** | `tauri` 2.13.0 (crate, 2026-11-28); `@tauri-apps/cli` 2.13.0; `tauri-plugin-autostart` 2.7.0; `tauri-plugin-single-instance` 2.5.5; `tray-icon` 0.27.0 | Rust + web frontend | Yes, `tray-icon` feature ([docs](https://v2.tauri.app/learn/system-tray/)). **On Linux, tray click/hover events are not emitted**; only the menu works | Plugin; macOS uses `MacosLauncher::LaunchAgent` ([docs](https://v2.tauri.app/plugin/autostart/)) | WebKitGTK; tray needs an AppIndicator host on GNOME | ~2–10 MB per Deno's comparison ([Deno](https://docs.deno.com/runtime/desktop/comparison.md)) | Stable since 2.0 (Oct 2024), frequent releases ([releases](https://v2.tauri.app/release/tauri/v2.12.6/)) | Sidecars via `bundle.externalBin` ([sidecar docs](https://v2.tauri.app/develop/sidecar/)). Handy itself is Tauri 2 ([Handy](https://github.com/cjpais/Handy)) |
| **Wails 3** | v3.1.0 (Go proxy, 2026-11-01); v3.0.0 stable 2026-10-26 ([releases](https://github.com/wailsapp/wails/releases)) | Go + web frontend | Yes: menus, light/dark icons, template icons, window attached to tray ([v3.0.0 notes](https://newreleases.io/project/github/wailsapp/wails/release/v3.0.0)) | Not documented as built in **(unverified)** | WebKitGTK | Small Go binary + system webview **(no measured figure found)** | v3 stable for one month only | "Server builds" run the same services as an HTTP server with no window ([release notes](https://github.com/wailsapp/wails/releases)), which fits "daemon + UI" well, but only if the backend is Go |
| **Electrobun 2** | 2.0.7 (npm, 2026-11-20); 2.0.8 in beta | TypeScript (Cottontail runtime by default since v2; Bun optional) | Yes, `Tray` API in `electrobun/bun` ([docs mirror](https://blackboard.sh/electrobun/docs/apis/tray)) | Not documented **(unverified)** | Ubuntu 24.04+ official ([qontacts ADR 0019](https://github.com/nsheaps/qontacts/blob/main/docs/architecture/adr/0019-client-shells-capacitor-electrobun.md)) | Core runtime assets 6.8 MB (macOS arm64) to 21.4 MB (Linux arm64) ([releases](https://github.com/blackboardsh/electrobun/releases)); Deno quotes ~61 MB per app (probably the older Bun runtime) | Young, single vendor. The runtime changed from Bun to Cottontail in v2 (2026-08-21) ([blog](https://electrobun.dev/blog/electrobun-2-0/)) | Used (conditionally) in nsheaps/qontacts; Electron is the fallback there |
| **Deno `deno desktop`** | Deno 2.9.6 (npm `deno`); `deno desktop` added in 2.9.0 (2026-06-25) | TypeScript | Yes, "Tray and dock" APIs ([docs](https://docs.deno.com/runtime/desktop/)) | Not documented | WebKitGTK or bundled CEF | ~40 MB with webview, ~150 MB with CEF (Deno's own figures); a hands-on macOS test got 68.5 MB ([search summary](https://www.digitalapplied.com/blog/deno-cross-platform-desktop-apps-web-framework-2026)) **(unverified)** | **Experimental**; a review reported a broken close button on macOS ([The Register](https://www.theregister.com/a/5261388)) **(unverified)** | Cross-compiles to all targets from one machine (a real CI advantage) |
| **Bun `--compile` + system webview** (`webview-bun`) | Bun 1.4.5 | TypeScript | **No tray** in `webview-bun` ([package](https://npmjs.com/package/@webreflection/webview-bun)); a separate tray library would be needed | DIY | WebKitGTK | Bun single-file binaries are ~50–100 MB ([Bun docs](https://bun.com/docs/compiler/executables); [comparison](https://seanmcp-com.pages.dev/articles/quick-comparison-of-javascript-and-go-executables)) | Hobby-grade bindings; a terminal window opens behind the app on double-click ([search summary](https://socket.dev/npm/package/webview-bun)) **(unverified)** | Good for the **service** binary, poor for the UI shell |
| **Electron** (baseline) | 45.5.0 (npm, 2026-11-24); Chromium 156, Node 24 ([endoflife.date](https://endoflife.date/electron)) | TypeScript | Yes, mature ([Tray API](https://electronjs.org/docs/latest/api/tray)) | `app.setLoginItemSettings` (mature) | Bundled Chromium | ~100 MB+ ([Deno](https://docs.deno.com/runtime/desktop/comparison.md)) | Most mature | Fails the owner's "small/efficient" preference |
| **Native tray-only helper** (Go `fyne.io/systray`, Rust `tray-icon`) | `fyne.io/systray` v1.12.2 (2026-06-09); `tray-icon` 0.27.0 | Go (cgo) or Rust | Yes; Linux tray via StatusNotifierItem/AppIndicator ([fyne systray](https://github.com/fyne-io/systray)) | DIY (`auto-launch` 0.6.0 crate supports `SMAppService` ([docs.rs](https://docs.rs/crate/auto-launch/0.6.0/source/src/macos.rs))) | Needs the AppIndicator extension on GNOME | A few MB | Mature libraries | The tray only opens the UI, either in the user's browser or a minimal webview; the smallest possible footprint |

### Analysis

**The service must be its own process with its own OS registration, whatever the shell.** "Keeps sessions alive when the UI closes" rules out the common pattern where the shell spawns its backend as a child: a Tauri sidecar is spawned by the app ([sidecar docs](https://v2.tauri.app/develop/sidecar/)), and the docs do not promise it survives the app exiting. So the recommended shape is:

```mermaid
flowchart LR
  subgraph OS["OS service manager"]
    LA["launchd LaunchAgent (macOS)<br/>systemd --user unit (Linux)"]
  end
  LA --> D["voxagentd (service)<br/>sessions, harnesses, audio, bots<br/>HTTP + WebSocket API, serves web UI"]
  T["Tray + UI app (Tauri / Electrobun)<br/>thin client"] -- "HTTP/WS (localhost, unix socket, or remote URL)" --> D
  B["Browser"] -- "HTTP/WS" --> D
```

The tray/UI app only holds a backend URL. "Point at a remote backend" then means changing that URL and adding an auth token, nothing more.

**Lifecycle mechanics (High confidence):**

- **macOS.** A per-user **LaunchAgent** starts at **login**, not at boot. Since macOS 13, `SMAppService` registers a LaunchAgent whose plist sits inside the app bundle (`Contents/Library/LaunchAgents`). It is bootstrapped right away and again at every login ([Apple: register()](https://developer.apple.com/documentation/servicemanagement/smappservice/register().md); [SMAppService](https://developer.apple.com/documentation/servicemanagement/smappservice.md)). A **LaunchDaemon** starts at boot but runs outside any user session, and a daemon in the system domain cannot manage the per-user agent ([Apple forums](https://developer.apple.com/forums/thread/737038)). Common pitfalls: helper and app signed inconsistently, giving error 78 ([forum](https://developer.apple.com/forums/thread/726826)).
- **Linux.** A **systemd user unit** plus `loginctl enable-linger` starts the user's manager at boot and keeps it running after logout ([Arch Wiki: systemd/User](https://wiki.archlinux.org/title/Systemd/User)). Without linger it starts at login.
- **Containers / k8s.** The same `voxagentd` binary runs as PID 1. The service manager does not matter there.

**macOS microphone permission constrains where capture happens (Medium confidence, important).** TCC grants microphone access to a "responsible" app. A process reparented to launchd may have none, and captures then return silence ([Apple DTS on responsible code](https://developer.apple.com/forums/thread/853725); [Qt: the responsible process](https://www.qt.io/blog/the-curious-case-of-the-responsible-process); a single [user report](https://claudeissues.com/issue/86217-voice-dictation-always-fails-in-daemon-hosted-background-agent-sessions-recorder)). Design consequences:

1. Meeting audio (bots, SFU, SIP) arrives over the network and needs no TCC grant. The LaunchAgent can own it.
2. **Local mic/speaker** ("talk to my agent from my laptop") should be captured in the **signed UI/tray app bundle** and streamed to the service. Alternatively, the LaunchAgent must be part of the same signed bundle via `SMAppService`; whether TCC then attributes it correctly is **(unverified)** and needs a spike.

**Linux tray caveat (Medium-High).** GNOME Shell shows no StatusNotifierItem icons without the AppIndicator extension, which Ubuntu ships and others do not ([extension](https://extensions.gnome.org/extension/615/appindicator-support/); [Fedora package](https://packages.fedoraproject.org/pkgs/gnome-shell-extension-appindicator/gnome-shell-extension-appindicator)). Every option above inherits this. The UI must stay reachable without the tray (a `.desktop` launcher, or the web UI).

**Why Tauri 2 over the TS-only options.** It is the most mature small shell: two years stable, official tray, autostart and single-instance plugins, and it powers Handy, the reference product the owner named. The cost is a small Rust layer (tray menu, window, opening a URL). The owner already allows another language "only where the desktop shell demands it" ([CLAUDE.md](../../CLAUDE.md)). Because the shell is only a client, the Rust surface stays tiny, and the UI code is the same web bundle the service serves.

**Why not Electrobun as default.** Org precedent counts in its favour: qontacts uses it, gated on a spike. But in 2026 it changed its default runtime to Cottontail, a new JavaScriptCore + Zig runtime from one vendor. The stated reasons were Bun's size growth and Bun's acquisition by Anthropic, per the author ([blog](https://electrobun.dev/blog/electrobun-2-0/)). qontacts' own ADR flags this as maturity risk. It is the right runner-up if keeping the shell 100% TypeScript matters more than maturity.

**Single-binary options.** (a) `bun build --compile` produces a single `voxagentd` binary, roughly 50–100 MB. (b) Go produces a few MB and Wails 3 can put service and UI in one binary (`server` mode vs window mode), but that forces Go for the backend. (c) Tauri can bundle `voxagentd` as an `externalBin`. The installer then registers it as the LaunchAgent/systemd unit instead of spawning it. That gives one download, two processes.

**Recommended default:** a `voxagentd` service binary (Bun-compiled TypeScript) registered as a LaunchAgent via `SMAppService` / a systemd user unit (linger optional), plus a Tauri 2 tray/UI client. Local mic capture lives in the app bundle.
**Runner-up:** the same split with an Electrobun 2.0.x tray/UI client. Pin the runtime, as qontacts does.

---

## 2. Backend runtime for the always-on service

### Comparison table

| Option | Versions | Realtime building blocks | Voice-agent framework | Single binary | Fit with org toolchain | Risks |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| **TypeScript on Bun** | Bun 1.4.5; Hono 4.13.23 | Native WebSocket in `Bun.serve`; WebRTC via `werift` 0.29.0 (pure TS, MIT), `node-datachannel` 0.33.6 (MPL-2.0), or `@livekit/rtc-node` 1.2.3 (Rust FFI) | `@livekit/agents` 1.11.0 (Node, Apache-2.0); Pipecat clients only (`@pipecat-ai/client-js` 1.18.0) | `bun build --compile`, ~50–100 MB | Same as cept/qontacts/time-tracker (Bun, Nx, Hono) | N-API addons are "most" compatible, not all ([Bun Node-API](https://bun.com/docs/runtime/node-api)); onnxruntime-node reportedly failed on Bun ([issue thread](https://github.com/oven-sh/bun/issues/158)) **(unverified as of 2026)**; LiveKit warns against Bun hot reload with rtc-node ([README](https://cdn.jsdelivr.net/npm/@livekit/rtc-node@1.2.2/README.md)) |
| **TypeScript on Node 24** | Node 24 LTS line | Same libraries, best native-addon compatibility | `@livekit/agents` is built for Node ([docs](https://docs.livekit.io/agents-js/)) | Node SEA / pkg, ~70 MB ([pkg comparison](https://yao-pkg.github.io/pkg/guide/vs-bun-deno)) | Good | Slower startup; Bun-specific APIs unavailable |
| **TypeScript on Deno** | Deno 2.9.6 | Native WebSocket; npm compat | Via npm compat **(unverified)** | `deno compile`, ~93–110 MB | Not used in org | Least tested with native audio addons |
| **Go** | `pion/webrtc` v4.2.29 (2026-11-22); `livekit-server` v1.13.11 | Best-in-class WebRTC (Pion); LiveKit itself is Go | No first-party LiveKit Agents for Go **(unverified)** | A few MB | Off-preference; only Wails would use it | Second language across the whole backend |
| **Rust** | `str0m` 0.26.0; `webrtc` 0.21.1; `livekit` 0.12.1 crate | Strong; LiveKit's client core is Rust | None first-party for agents | Small | Off-preference | Highest dev cost |
| **Python (reference only)** | `pipecat-ai` 1.17.0 (BSD-2-Clause); `livekit-agents` 1.9.0 | Pipecat transports (Daily, LiveKit, WebSocket, SIP) | Pipecat is the richest pipeline ecosystem | PyInstaller-class | Off-preference | Packaging into a desktop service is painful |

### Analysis

- **The control plane is I/O-bound; media is not.** Sessions, harness processes, the HTTP/WS API, the UI and metrics are classic TypeScript work. Audio decode/resample, VAD, STT/TTS inference and WebRTC are CPU and native-library work, and every TS option reaches them through native addons or child processes anyway.
- **LiveKit Agents is the best TS-native reference.** `@livekit/agents` reached 1.x for Node in Aug 2025 and is at 1.11.0 today. It provides the STT→LLM→TTS pipeline, Silero VAD and turn detection ([docs](https://docs.livekit.io/agents-js/); [migration](https://docs.livekit.io/reference/migration-guides/v0-migration/nodejs.md)). But in LiveKit's model, an "agent" is the LLM loop. VoxAgent's agent is an external **harness**, so we would use LiveKit for transport and pipeline pieces, not for its LLM orchestration.
- **Pipecat is Python-first.** Releases are frequent (1.17.0 on 2026-11-22), with JS client SDKs implementing RTVI ([client docs](https://docs.pipecat.ai/client/introduction)). Use it as a design reference (frame pipeline, interruption handling) or as an optional Python worker, not as the core.
- **Meeting joining is the hardest and least stable part, and it is language-agnostic.**
  - Open-source bots: **Vexa** (Apache-2.0, v0.12; Meet/Teams/Zoom in production; `/speak` returns 404 in the open-core stack today; serves MCP) ([README](https://raw.githubusercontent.com/Vexa-ai/vexa/main/README.md)). **Attendee** (Python/Django; Zoom via SDK; Meet/Teams status unclear) ([repo](https://github.com/attendee-labs/attendee)).
  - Google blocks headless browsers server-side, so bots need a "humanized" browser ([search summary](https://pypi.org/project/meeto/)) **(unverified)**.
  - Official APIs are unstable as a foundation. **Google is winding down the Meet Media API; endpoints turn off on 2027-01-15** ([Meet release notes](https://developers.google.com/workspace/meet/release-notes?hl=en)). Zoom RTMS went GA in June 2025 but needs account-team enablement and is usage-priced ([Zoom changelog](https://developers.zoom.us/changelog/rtms/june-25-2025/)). Zoom is reported to restrict third-party bots in some enterprise setups ([Nylas](https://www.nylas.com/blog/best-meeting-bot-apis/)) **(unverified)**.
  - Therefore: a **bot worker** process (Playwright 1.65.1 + Chromium, one per meeting, container-friendly), driven by the service over a small internal protocol. That keeps headless Chromium out of the desktop service's memory when it is not needed.
- **A SIP/SFU path.** LiveKit server (Go, Apache-2.0, v1.13.11) self-hosts as the SFU for "native" VoxAgent rooms and for SIP dial-in, and the service joins via `@livekit/rtc-node`. Whether rtc-node works on Bun is unverified, so the **media worker should run on Node** until a spike proves Bun.

**Recommended default:** TypeScript, Bun 1.4.x for `voxagentd` (Hono, same toolchain as sibling repos), with runtime-agnostic code (no `Bun.*` in core packages, mirroring qontacts rule 1). Media and bot workers are separate processes: a Node worker for LiveKit/WebRTC + native speech addons, and a Playwright worker for browser bots.
**Runner-up:** Go for the service (Pion + LiveKit server SDK), which also makes Wails 3 a one-language desktop app. Choose it if the Bun native-addon spike fails badly.

---

## 3. Web UI framework and docs site

### Comparison table: app UI

| Option | Version | Model | Bundle size | Ecosystem for this product | Fit |
| :-- | :-- | :-- | :-- | :-- | :-- |
| **Vite + React** | Vite 8.4.0, React 19.3.1 | SPA | Largest of the four | `@livekit/components-react`, `@pipecat-ai/client-react` ([Pipecat](https://docs.pipecat.ai/client/introduction)); org precedent (qontacts `@qontacts/ui`, cept) | Best reuse of org code and patterns |
| **Vite + Solid** | solid-js 2.0.4 | SPA, fine-grained reactivity | Small | Fewer voice/RTC component kits | Good for a small, efficient UI |
| **Vite + Svelte 5** | svelte 5.59.2 | SPA, compiled | Small | Moderate | Good for a small, efficient UI |
| **Astro islands** | astro 7.4.13 | Content-first, multi-page with islands | Smallest for static pages | Uses React/Solid/Svelte islands anyway | Poor fit for a long-lived, WebSocket-driven app shell; excellent for docs |
| Preact | 11.2.0 | SPA | Small, React-compatible | Most React libraries via compat **(unverified per library)** | A middle path if size matters |

### Comparison table: docs site

| Option | Version | Hosting | Screenshot pipeline | Quality bar evidence | Licence |
| :-- | :-- | :-- | :-- | :-- | :-- |
| **Astro + Starlight** | `@astrojs/starlight` 0.43.2 (2026-11-26) on Astro 7 | Static (GitHub Pages) | Playwright in CI (qontacts pattern: `docs:screenshots`, pixel-diff stability) | **Stainless's docs platform is built on Astro/Starlight** ([Astro blog](https://astro.build/blog/stainless-astro-launch/); [Stainless](https://www.stainless.com/docs/docs-platform)); org precedent in qontacts and cept | MIT |
| Fumadocs | `fumadocs-core` 16.19.7 | Next.js | Same | Polished, React-based | MIT |
| Docusaurus | 3.10.2 (2026-07) | Static | Same | Mature, heavier | MIT |
| Vocs | 2.14.1 | Static (Vite/React) | Same | Minimal | MIT |
| Mintlify | SaaS | Hosted | Their tooling | Anthropic's docs moved to Mintlify in 2024 ([Mintlify](https://www.mintlify.com/customers/anthropic)) | **Proprietary/hosted**; conflicts with "free as possible" and self-hosting |

### Analysis

- One `packages/ui` + `apps/web` SPA is built once. The backend serves it, and the Tauri/Electrobun window loads it from the configured backend URL, so a remote backend works naturally. This is exactly the qontacts design ([ADR 0019 decision 1](https://github.com/nsheaps/qontacts/blob/main/docs/architecture/adr/0019-client-shells-capacitor-electrobun.md)).
- **React vs Solid/Svelte.** "Small/efficient" is mostly a shell concern; the system webview dominates memory, not the framework. React's advantage is the ready-made RTC/voice component kits and sibling-repo reuse. If the owner weighs bundle size heavily, Solid 2 or Svelte 5 cost little: the UI is mostly forms, a transcript view and session controls.
- **Docs.** Starlight gives the closest open-source route to the "Stainless-quality" bar the owner named, since Stainless builds on it. Stainless calls its Starlight use an implementation detail and plans to open-source most of its Astro integration ([Stainless](https://www.stainless.com/docs/docs-platform/customization/integrations-and-plugins/); [public beta post](https://www.stainless.com/blog/stainless-docs-public-beta)). That code could later be reused **(unverified timing)**. API reference can be generated from the service's OpenAPI document.

**Recommended default:** Vite 8 + React 19 SPA (TS strict), and Astro 7 + Starlight 0.43 docs with Playwright-captured, pixel-stable screenshots in CI.
**Runner-up:** Svelte 5 (or Solid 2) SPA; Fumadocs for docs.

---

## 4. Harness abstraction

### Comparison table

| Harness | ACP | Native programmatic interfaces | Licence / terms | Notes |
| :-- | :-- | :-- | :-- | :-- |
| **OpenCode** | **Native**: `opencode acp`, newline-delimited JSON-RPC over stdio, ACP protocol v1 ([docs](https://opencode.ai/docs/acp/)) | `opencode serve`: headless HTTP + OpenAPI 3.1, basic auth ([server docs](https://opencode.ai/docs/server/)); `@opencode-ai/sdk` 1.19.6 | MIT (`opencode-ai` 1.19.6) | ACP mode **ignores audio blocks**, runs one prompt at a time per session, supports stdio + HTTP MCP servers ([docs](https://opencode.ai/docs/acp/)) |
| **Claude Code** | Via adapter `@agentclientprotocol/claude-agent-acp` 0.113.0 (2026-11-26; formerly `@zed-industries/claude-code-acp`) ([ACP agents](https://agentclientprotocol.com/get-started/agents.md)) | `@anthropic-ai/claude-agent-sdk` 0.3.332 (TS/Python); `claude -p --output-format stream-json` ([headless](https://code.claude.com/docs/en/headless.md)) | **Anthropic Commercial Terms, not an OSI licence.** Third-party products may not offer claude.ai login without approval; use API keys ([SDK overview](https://code.claude.com/docs/en/agent-sdk/overview.md)). Branding rules apply | Since 2026-06-15, SDK and `-p` usage on subscriptions draws from a separate monthly credit ([search summary](https://code.claude.com/docs/en/headless.md)) **(unverified wording)** |
| **Codex** | Via adapter `codex-acp` ([ACP agents](https://agentclientprotocol.com/get-started/agents.md)) | `codex app-server` (JSON-RPC over stdio, experimental WebSocket); `@openai/codex-sdk` 0.172.0 (recommended for automation) ([app-server](https://developers.openai.com/codex/app-server)) | Apache-2.0 | **`codex mcp-server` has been removed**; migrate to app-server ([SDK page](https://developers.openai.com/ja-JP/docs/codex-sdk)) |
| **Hermes Agent** (Nous Research) | **Native**: `hermes acp` (stdio JSON-RPC; sessions, streaming, tool calls, permissions, fork, cancel) ([programmatic integration](https://hermes-agent.nousresearch.com/docs/developer-guide/programmatic-integration)) | OpenAI-compatible API server with Runs/Jobs APIs (port 8642) ([API server](https://hermes-agent.nousresearch.com/docs/user-guide/features/api-server)); TUI gateway JSON-RPC (partly legacy); Python library | MIT ([repo](https://github.com/NousResearch/hermes-agent)) | Core is Python. PyPI `hermes-agent` 0.19.0 (2026-07-20) may not be the canonical distribution **(unverified)** |

| Protocol | Version / status | Role for VoxAgent |
| :-- | :-- | :-- |
| **ACP** (Agent Client Protocol) | TS SDK `@agentclientprotocol/sdk` 2.12.0 (Apache-2.0); TS and Rust SDKs 1.0 on 2026-06-25; **ACP v2 in Preview since 2026-11-20**; registry stable since 2026-06-24; remote transports (WebSocket/HTTP) still a working-group draft ([updates](https://agentclientprotocol.com/updates.md)) | **Control plane:** VoxAgent is the ACP *client* and each harness is an ACP *agent* subprocess. Covers prompts, streaming, tool-call events, permission requests, cancel, session load/resume/fork |
| **MCP** | `@modelcontextprotocol/sdk` 1.32.2 | **Tool plane:** VoxAgent exposes an MCP server (`speak`, `get_transcript`, `meeting_chat`, `raise_hand`, `leave`, …) that the harness connects to. All four harnesses are MCP clients |
| CLI / stream-json adapters | Per harness | Fallback only |

### Analysis

ACP fits nearly perfectly. It is the protocol editors use to drive exactly these four harnesses, and all four speak it (two natively, two through maintained adapters). It already standardises permission prompts, which VoxAgent must surface in the UI or answer by policy during a live call. Constraints to design for:

1. **ACP is stdio-only today**, so harness processes run beside `voxagentd` on the same host or in the same pod. Remote ACP transports are not standard yet ([updates](https://agentclientprotocol.com/updates.md)).
2. **Text in, text out.** Audio content blocks are ignored by at least OpenCode, so STT and TTS stay inside VoxAgent and the harness sees text plus MCP tools.
3. **v1 now, v2 later.** v2 is in Preview; build on v1 behind an internal `HarnessAdapter` interface.
4. **Claude Code terms.** VoxAgent cannot ship a "log in with Claude.ai" flow without Anthropic approval. Users bring their own API key, or their own installed Claude Code with its own auth **(the legal reading needs owner/legal confirmation)**.

**Recommended default:** ACP client in `voxagentd` (one adapter class, harness registry entries per agent, using the ACP registry for discovery), plus a VoxAgent MCP server for meeting tools. Native SDK adapters are added only for gaps (e.g. Codex app-server or OpenCode HTTP features ACP does not carry).
**Runner-up:** four native adapters behind the same interface. More code and four protocols to track; it gains nothing for the MVP.

---

## 5. Local STT, TTS and VAD

### Comparison table

| Component | Kind | Version | Licence (code / weights) | Platforms | Notes |
| :-- | :-- | :-- | :-- | :-- | :-- |
| **sherpa-onnx** (`sherpa-onnx-node`) | Unified runtime: STT, TTS, VAD, KWS | 2.0.3 (npm, 2026-11-22) | Apache-2.0 ([secondary](https://pub.dev/packages/sherpa_onnx)) | macOS, Linux, Windows, mobile | Supports Parakeet TDT, Whisper, Kokoro (node-addon), VITS/Piper voices, Silero VAD ([releases](https://github.com/k2-fsa/sherpa-onnx/releases)). **Bun compatibility unverified** |
| **whisper.cpp** | STT | 1.9.x (1.9.5 per an aggregator **(unverified)**; Arch packages 1.9.1) ([releases](https://github.com/ggml-org/whisper.cpp/releases)) | MIT / Whisper weights MIT | All; Metal, CUDA, Vulkan | Used by Handy ([Handy](https://github.com/cjpais/Handy)) |
| **NVIDIA Parakeet TDT 0.6B v3** | STT model | v3 | **CC-BY-4.0** per Hugging Face and NGC; NVIDIA's build page says "NVIDIA open model license" (**conflict**) ([HF](https://huggingface.co/nvidia/parakeet-tdt-0.6b-v3); [build.nvidia.com](https://build.nvidia.com/nvidia/parakeet-tdt-0_6b/modelcard)) | CPU-friendly via ONNX | 25 European languages; Handy's "CPU-optimised" default |
| **Moonshine** | STT model | `moonshine-voice` 0.1.6 (PyPI, 2026-11-06) | MIT package; per-model weight terms **(unverified)** | Edge/CPU | Low-latency streaming |
| **macOS SpeechAnalyzer / SpeechTranscriber** | OS-native STT | macOS 26+ | OS API | macOS 26+ | On-device successor to SFSpeechRecognizer ([WWDC25](https://developer.apple.com/videos/play/wwdc2025/277/)); `DictationTranscriber` for other locales ([docs](https://developer.apple.com/documentation/speech/dictationtranscriber.md)). Needs a Swift helper |
| SFSpeechRecognizer | OS-native STT | older macOS | OS API | macOS | Some locales use the network, so it is **not zero-egress** by default ([Apple docs](https://developer.apple.com/documentation/speech/dictationtranscriber.md)) |
| Linux OS-native STT | — | — | — | — | **None exists**; Linux "machine tools" for STT means local models |
| **AVSpeechSynthesizer / `say`** | OS-native TTS | macOS | OS | macOS | `say` CLI needs no helper |
| **espeak-ng** / **speech-dispatcher** | OS-native TTS | distro packages | GPL-3.0 | Linux | Robotic but universal |
| **Piper** (`piper1-gpl`) | Local neural TTS | `piper-tts` 1.8.0 (2026-09-04) | **GPL-3.0-or-later** (the old MIT `rhasspy/piper` was archived Oct 2025); per-voice dataset terms ([AUR](https://aur.archlinux.org/packages/piper-tts); [releases](https://github.com/OHF-Voice/piper1-gpl/releases)) | All | Fine for a GPL-3.0 project; check each voice's licence |
| **Kokoro-82M** | Local neural TTS | `kokoro` 0.9.4; `kokoro-onnx` 0.6.1 | Weights Apache-2.0; G2P falls back to espeak-ng (GPL-3.0) ([model card](https://huggingface.co/hexgrad/Kokoro-82M)) | All | Best quality per size among these; runs in sherpa-onnx |
| **Silero VAD** | VAD | `silero-vad` 6.3 (PyPI, 2026-11-23) | MIT ([secondary](https://www.nuget.org/packages/VisioForge.DotNet.Core.AI.Whisper/)) **(verify LICENSE)** | All (ONNX) | Used by Handy and LiveKit Agents |
| Remote providers (Deepgram, AssemblyAI, OpenAI, ElevenLabs, Google, Azure, …) | STT/TTS | — | Commercial | — | **Not evaluated in this report**; they sit behind the same interface |

### Analysis

- **One local runtime keeps packaging sane.** sherpa-onnx covers STT (Parakeet, Whisper, Moonshine-class models), TTS (Kokoro, Piper/VITS voices) and VAD in one Apache-2.0 native library with Node bindings. The alternative is Handy's mix: whisper.cpp + an ONNX Parakeet path + Silero, in Rust ([Handy](https://github.com/cjpais/Handy); `transcribe-rs` 0.3.12 on crates.io). That is proven, but it is Rust.
- **OS-native speech needs small native helpers.** On macOS, a signed Swift helper (SpeechAnalyzer, AVSpeechSynthesizer) exchanging PCM/text over stdio. It belongs inside the app bundle, because of the TCC issue in section 1. On Linux, `espeak-ng`/`spd-say` run as subprocesses; there is no OS STT.
- **Models are downloaded, not bundled.** The model catalogue (Parakeet ~0.6B, Whisper sizes, Kokoro 82M) is fetched on first use, so binaries stay small. Downloading a model is network egress and must respect the analytics/egress rules: an explicit user action, documented.
- **Zero egress.** A local-only profile (local STT + TTS + VAD, analytics off) must never call SFSpeechRecognizer's network path or any remote provider. Add a provider capability flag `egress: none | remote`.

**Recommended default:** a `SpeechProvider` interface with three tiers: local via sherpa-onnx (default STT Parakeet v3 or Whisper; TTS Kokoro; VAD Silero), OS-native via helpers, and remote providers. Run it in the media worker (Node) until Bun compatibility is proven.
**Runner-up:** whisper.cpp + Piper + Silero as separate CLI processes, the simplest to ship and debug, at some latency cost.

---

## 6. Observability and product analytics

### Comparison table

| Option | Version | Licence | Self-host | Use in VoxAgent |
| :-- | :-- | :-- | :-- | :-- |
| **OpenTelemetry JS** | SDK 3.0 stable (traces, metrics **and logs** stable) ([blog](https://opentelemetry.io/blog/2026/otel-js-sdk-3-0/)); `@opentelemetry/sdk-node` 0.301.2 | Apache-2.0 | n/a | Instrumentation API for traces and metrics. On Bun, initialise programmatically and disable fs instrumentation ([Datadog guide](https://docs.datadoghq.com/ja/opentelemetry/guide/instrument_unsupported_runtimes/)) **(secondary)** |
| **Prometheus exposition** | `@opentelemetry/exporter-prometheus` 0.301.2 (experimental line); or `prom-client` 15.1.3 (last release 2024-06) | Apache-2.0 | n/a | Local `/metrics` (pull; nothing pushed) |
| **PostHog** | `posthog-node` 6.2.0, `posthog-js` 1.455.4 | MIT (self-host "hobby" Docker Compose, no guarantee, aimed at hobbyists; Kubernetes support sunset) ([disclaimer](https://posthog.com/docs/self-host/open-source/disclaimer)) | Yes, heavy (ClickHouse, Kafka) | Product analytics export target, cloud or self-host |
| **Umami** | 3.4.x (3.4.1, 2026-10-23 per an aggregator **(unverified)**; 3.4 added MCP and a typed API client ([AlternativeTo](https://alternativeto.net/news/2026/9/umami-3-4-launches-with-mcp-support-annotations-account-api-keys-and-a-typed-api-client/))) | MIT | Yes, light (Postgres/MySQL) | Simple event export target |
| **Plausible CE** | v3.2.x (3.2.1, 2026-05-15, CVE fix **(unverified)**) | AGPL-3.0 (tracker MIT) ([docs](https://plausible.io/docs/self-hosting)) | Yes | Mostly web-pageview oriented; weaker for in-app events |

### Analysis: a privacy-respecting design

1. **Three separate pipes.**
   - Ops metrics: local Prometheus `/metrics`, never pushed.
   - Traces/logs: OTLP export, off by default, operator-configured.
   - Product analytics: typed events, toggle.
2. **Local-first analytics.** Every product event is written first to a **local event store** (SQLite) that drives the in-app "your usage" view. An exporter forwards events upstream only when analytics is ON. The export target is pluggable: VoxAgent's project PostHog, a self-hosted PostHog or Umami, or none. Turning analytics off stops the exporter, but the local view still works, which satisfies "user-visible analytics" even when off.
3. **Defaults.** ON for non-enterprise and OFF for enterprise, per [the privacy rule](../../.claude/rules/privacy-analytics.md). Honour `DO_NOT_TRACK=1` as an override that can only turn analytics off, the convention the GitHub CLI, Railway and others follow ([GitHub CLI](https://github.blog/changelog/2026-04-22-github-cli-opt-out-usage-telemetry); [Railway](https://docs.railway.com/cli/telemetry)). Show a first-run notice before the first export.
4. **"Fully off = zero egress"** is a testable property. An e2e test runs the app in the local-only profile behind a deny-all network namespace and asserts no outbound connections. Model downloads, update checks and remote speech are separate, explicit settings.
5. **Event schema** is a typed, versioned catalogue in a spec. No transcripts, audio, prompts or secrets (already a rule). A random install ID that can be reset.

**Recommended default:** OpenTelemetry JS 3 + a local Prometheus `/metrics`; a local SQLite event store with an in-app dashboard; an optional exporter to PostHog (cloud or self-host) with a generic HTTP/Umami adapter.
**Runner-up:** Umami as the default export target (MIT, much lighter to self-host than PostHog), giving up funnels and session-level analysis.

---

## Open questions for the owner

1. **"Starts at boot" vs "starts at login" on macOS.** A per-user LaunchAgent starts at login. True boot start needs a LaunchDaemon, which has no user session, keychain or TCC microphone grant. Is login-time start acceptable on macOS, with Linux using systemd `--user` + linger for true boot start?
2. **Rust in the desktop shell.** Is a small Rust layer acceptable (Tauri 2, recommended), or must the shell be TypeScript-only (Electrobun 2, runner-up)?
3. **Local microphone capture.** Is "talk to my agent from this laptop's mic" in scope for v1? It forces capture into the signed UI app on macOS (TCC) and needs a spike.
4. **Meeting platforms for v1.** Which ones (Meet, Teams, Zoom, Jitsi, LiveKit-native rooms, SIP dial-in)? Google's Meet Media API shuts down on 2027-01-15, so Meet means a browser bot. Should VoxAgent build its own bot worker or integrate Vexa (Apache-2.0, which cannot speak yet)?
5. **Claude Code terms.** Accept that Claude Code is supported only with the user's own API key or installed CLI, and never with a VoxAgent-provided claude.ai login, unless Anthropic approves?
6. **UI framework.** React 19 (org reuse, RTC component kits) or Svelte 5 / Solid 2 (smaller)?
7. **Analytics backend.** Should VoxAgent run a project-owned analytics endpoint (PostHog Cloud or self-hosted PostHog/Umami), and who operates it? This decides where "default ON" sends data.
8. **Model downloads.** Should default local models be fetched on first run (egress) or only after explicit opt-in? Which model hosts are acceptable (Hugging Face, GitHub releases, a self-hosted mirror)?
9. **Windows.** Out of scope for now ("macOS + Linux")? The recommendations keep it possible.

## Spikes recommended before accepting decisions

| Spike | Question | Pass condition |
| :-- | :-- | :-- |
| S1 | Does `sherpa-onnx-node` (and `@livekit/rtc-node`) run under Bun 1.4 compiled binaries? | STT + TTS + VAD round trip in `bun build --compile` output on macOS arm64 and Linux x64 |
| S2 | macOS TCC: can an `SMAppService` LaunchAgent inside the signed bundle capture the mic? | Non-silent capture after one prompt, attributed to VoxAgent |
| S3 | Tauri 2 tray client on Ubuntu 24.04 (with extension), Fedora GNOME (without) and KDE | Tray menu works where SNI is hosted; a launcher fallback works elsewhere |
| S4 | ACP round trip with all four harnesses | One prompt, streamed reply, one permission request, cancel, using the VoxAgent MCP tool |
| S5 | Zero-egress profile | No outbound connections in the local-only profile under a deny-all network |

## Sources

Registry data (queried 2026-11-28): npm registry (`registry.npmjs.org`), crates.io API, PyPI JSON API, Go module proxy (`proxy.golang.org`). The GitHub API was not available for third-party repositories in this session, so stars and release pages come from web fetches.

- Tauri: https://v2.tauri.app/release/tauri/v2.12.6/ · https://v2.tauri.app/plugin/autostart/ · https://v2.tauri.app/develop/sidecar/ · https://v2.tauri.app/learn/system-tray/
- Wails: https://github.com/wailsapp/wails/releases · https://newreleases.io/project/github/wailsapp/wails/release/v3.0.0 · https://docs-preview.wails.io/features/menus/systray/
- Electrobun: https://github.com/blackboardsh/electrobun/releases · https://electrobun.dev/blog/electrobun-2-0/ · https://blackboard.sh/electrobun/docs/apis/tray · nsheaps/qontacts `docs/architecture/adr/0019-client-shells-capacitor-electrobun.md`
- Deno desktop: https://docs.deno.com/runtime/desktop/ · https://docs.deno.com/runtime/desktop/comparison.md · https://www.theregister.com/a/5261388 · https://www.digitalapplied.com/blog/deno-cross-platform-desktop-apps-web-framework-2026
- Bun: https://bun.com/docs/compiler/executables · https://bun.com/docs/runtime/node-api · https://github.com/oven-sh/bun/issues/158 · https://npmjs.com/package/@webreflection/webview-bun
- Electron: https://releases.electronjs.org/ · https://endoflife.date/electron · https://electronjs.org/docs/latest/api/tray
- Tray helpers / GNOME: https://github.com/fyne-io/systray · https://extensions.gnome.org/extension/615/appindicator-support/ · https://packages.fedoraproject.org/pkgs/gnome-shell-extension-appindicator/gnome-shell-extension-appindicator · https://docs.rs/crate/auto-launch/0.6.0/source/src/macos.rs
- macOS service management / TCC: https://developer.apple.com/documentation/servicemanagement/smappservice.md · https://developer.apple.com/documentation/servicemanagement/smappservice/register().md · https://developer.apple.com/forums/thread/737038 · https://developer.apple.com/forums/thread/726826 · https://developer.apple.com/forums/thread/853725 · https://www.qt.io/blog/the-curious-case-of-the-responsible-process · https://claudeissues.com/issue/86217-voice-dictation-always-fails-in-daemon-hosted-background-agent-sessions-recorder
- systemd: https://wiki.archlinux.org/title/Systemd/User
- Size comparisons: https://seanmcp-com.pages.dev/articles/quick-comparison-of-javascript-and-go-executables · https://yao-pkg.github.io/pkg/guide/vs-bun-deno
- LiveKit: https://docs.livekit.io/agents-js/ · https://docs.livekit.io/reference/migration-guides/v0-migration/nodejs.md · https://cdn.jsdelivr.net/npm/@livekit/rtc-node@1.2.2/README.md
- Pipecat: https://github.com/pipecat-ai/pipecat/releases · https://docs.pipecat.ai/client/introduction
- Meeting bots / platform APIs: https://raw.githubusercontent.com/Vexa-ai/vexa/main/README.md · https://github.com/attendee-labs/attendee · https://pypi.org/project/meeto/ · https://www.nylas.com/blog/best-meeting-bot-apis/ · https://developers.google.com/workspace/meet/release-notes?hl=en · https://developers.zoom.us/changelog/rtms/june-25-2025/
- ACP: https://agentclientprotocol.com/get-started/agents.md · https://agentclientprotocol.com/updates.md · https://zed.dev/blog/acp-registry
- OpenCode: https://opencode.ai/docs/acp/ · https://opencode.ai/docs/server/
- Claude Code / Agent SDK: https://code.claude.com/docs/en/agent-sdk/overview.md · https://code.claude.com/docs/en/headless.md
- Codex: https://developers.openai.com/codex/app-server · https://developers.openai.com/ja-JP/docs/codex-sdk
- Hermes Agent: https://github.com/NousResearch/hermes-agent · https://hermes-agent.nousresearch.com/docs/developer-guide/programmatic-integration · https://hermes-agent.nousresearch.com/docs/user-guide/features/api-server
- Speech: https://github.com/cjpais/Handy · https://github.com/k2-fsa/sherpa-onnx/releases · https://pub.dev/packages/sherpa_onnx · https://github.com/ggml-org/whisper.cpp/releases · https://huggingface.co/nvidia/parakeet-tdt-0.6b-v3 · https://build.nvidia.com/nvidia/parakeet-tdt-0_6b/modelcard · https://huggingface.co/hexgrad/Kokoro-82M · https://github.com/OHF-Voice/piper1-gpl/releases · https://aur.archlinux.org/packages/piper-tts · https://developer.apple.com/videos/play/wwdc2025/277/ · https://developer.apple.com/documentation/speech/dictationtranscriber.md · https://www.nuget.org/packages/VisioForge.DotNet.Core.AI.Whisper/
- Observability / analytics: https://opentelemetry.io/blog/2026/otel-js-sdk-3-0/ · https://docs.datadoghq.com/ja/opentelemetry/guide/instrument_unsupported_runtimes/ · https://posthog.com/docs/self-host/open-source/disclaimer · https://posthog.com/blog/sunsetting-helm-support-posthog · https://plausible.io/docs/self-hosting · https://alternativeto.net/news/2026/9/umami-3-4-launches-with-mcp-support-annotations-account-api-keys-and-a-typed-api-client/ · https://github.blog/changelog/2026-04-22-github-cli-opt-out-usage-telemetry · https://docs.railway.com/cli/telemetry
- Docs platforms: https://astro.build/blog/stainless-astro-launch/ · https://www.stainless.com/docs/docs-platform · https://www.stainless.com/blog/stainless-docs-public-beta · https://www.mintlify.com/customers/anthropic
