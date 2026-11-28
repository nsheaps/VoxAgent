# Module map

The future Nx workspaces that implement the [containers](containers.md), with the `scope:` and `platform:` tags of [decision 0002](../decisions/0002-nx-tag-taxonomy.md). The layout itself is [decision 0015](../decisions/0015-workspace-map.md). Today only `packages/protocol` and `apps/docs` exist; the others are created by the code PRs that need them, each with its tags, a reference page and an entry in the `CLAUDE.md` package table ([docs travel with code](../../.claude/rules/docs-travel-with-code.md)).

Arrows point from a workspace to the workspaces it imports. Every arrow obeys the lint-enforced constraints: `scope:shared` imports only shared; `client` imports shared and client; `server` imports shared and server; `platform:none` imports only none; `platform:web` imports none and web; `platform:native` imports anything.

```mermaid
flowchart BT
  subgraph Shared["scope:shared, platform:none"]
    protocol["packages/protocol<br/>VA-AGENT-09, VA-JOIN-20, VA-OBS-04"]
    core["packages/core<br/>VA-JOIN-15, VA-VOICE-12 to 15, VA-AGENT-15, VA-PART-01"]
  end
  subgraph ClientNone["scope:client, platform:none"]
    apic["packages/api-client<br/>VA-AGENT-09, VA-DEPLOY-07"]
  end
  subgraph ClientWeb["scope:client, platform:web"]
    ui["packages/ui<br/>VA-DEPLOY-07, VA-OBS-03"]
    web["apps/web<br/>VA-DEPLOY-08"]
  end
  subgraph ClientNative["scope:client, platform:native"]
    desk["apps/desktop<br/>VA-DEPLOY-06, VA-DEPLOY-09"]
    cli["apps/cli: voxagent<br/>VA-AGENT-07, VA-DOCS-02"]
  end
  subgraph ServerNative["scope:server, platform:native"]
    storage["packages/storage<br/>VA-DEPLOY-14, VA-PRIV-04 to 06"]
    speech["packages/speech<br/>VA-VOICE-03, VA-VOICE-08"]
    adapters["packages/adapters<br/>VA-JOIN-01 to 04, VA-JOIN-20"]
    telemetry["packages/telemetry<br/>VA-OBS-01 to 06"]
    testplat["packages/test-platform<br/>VA-DEPLOY-12"]
    service["apps/service: voxagentd serve<br/>VA-AGENT-08, VA-DEPLOY-01 to 05"]
    worker["apps/worker: voxagentd worker<br/>VA-DEPLOY-10, VA-VOICE-02"]
  end
  subgraph Docs["scope:docs, platform:web"]
    docs["apps/docs<br/>VA-DOCS-11"]
  end
  core --> protocol
  apic --> protocol
  ui --> apic
  ui --> core
  web --> ui
  desk --> ui
  desk --> apic
  cli --> apic
  storage --> protocol
  telemetry --> storage
  speech --> protocol
  adapters --> protocol
  testplat --> protocol
  service --> core
  service --> storage
  service --> telemetry
  service --> testplat
  worker --> core
  worker --> speech
  worker --> adapters
```

Implied transitive edges (for example everything reaching `packages/protocol`) are left out of the diagram for readability.

## Workspaces

| Workspace                | Tags                              | Contents                                                                                                                                                                                                                                                                                                                                                                  | Container              | Requirements                                                                                     |
| :----------------------- | :-------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | :--------------------- | :----------------------------------------------------------------------------------------------- |
| `packages/protocol`      | `scope:shared`, `platform:none`   | Schemas and types of every contract: HTTP and MCP operations, `InputItem` and `Provenance`, `SessionReason`, the worker channel messages, the adapter pack schema, the analytics event catalogue. Exists today as a placeholder.                                                                                                                                          | All                    | `VA-AGENT-05`, `VA-AGENT-09`, `VA-JOIN-20`, `VA-OBS-04`                                          |
| `packages/core`          | `scope:shared`, `platform:none`   | Pure logic with an injected clock: the session state machine, the turn state machine and urgency queue, permission policy evaluation, mode and `forAgent` rules, retention rules. No I/O.                                                                                                                                                                                 | Service, worker        | `VA-JOIN-15`, `VA-VOICE-12` to `VA-VOICE-15`, `VA-AGENT-15`, `VA-PART-01`, `VA-PRIV-05`          |
| `packages/api-client`    | `scope:client`, `platform:none`   | Typed client for the HTTP API and SSE stream, with token handling and the `/v1/version` compatibility check.                                                                                                                                                                                                                                                              | UI, tray, CLI          | `VA-AGENT-09`, `VA-AGENT-11`, `VA-DEPLOY-07.AC3`                                                 |
| `packages/ui`            | `scope:client`, `platform:web`    | Svelte 5 components (runes) and `.svelte.ts` stores for every screen ([decision 0005](../decisions/0005-ui-and-docs-frameworks.md)): sessions, live transcript, approvals, agents, settings, usage, data flow, doctor. No platform dependencies.                                                                                                                          | Web UI, desktop window | `VA-DEPLOY-07`, `VA-OBS-03`, `VA-PRIV-03`, `VA-AGENT-15`                                         |
| `apps/web`               | `scope:client`, `platform:web`    | The Vite + Svelte SPA build of `packages/ui` that the service serves at `/` and the desktop window loads ([decision 0005](../decisions/0005-ui-and-docs-frameworks.md)).                                                                                                                                                                                                  | Web UI                 | `VA-DEPLOY-08`                                                                                   |
| `apps/desktop`           | `scope:client`, `platform:native` | The Tauri shell: tray, window, backend list, keychain access for remote backends, service registration on first run ([decision 0003](../decisions/0003-service-and-desktop-shell.md)). Its small Rust layer lives inside this workspace.                                                                                                                                  | Tray, desktop window   | `VA-DEPLOY-04` to `VA-DEPLOY-07`, `VA-DEPLOY-09`                                                 |
| `apps/cli`               | `scope:client`, `platform:native` | The `voxagent` command: `mcp` (stdio shim), `setup <harness>`, `doctor`. A client of the service like the UI.                                                                                                                                                                                                                                                             | Shim                   | `VA-AGENT-07`, `VA-AGENT-08`, `VA-DOCS-02`                                                       |
| `packages/storage`       | `scope:server`, `platform:native` | SQLite access, forward-only migrations, envelope encryption with the master key, backup and restore, deletion ([decisions 0012](../decisions/0012-encryption-key-management.md) and [0014](../decisions/0014-service-state-store.md)).                                                                                                                                    | Data directory         | `VA-DEPLOY-14`, `VA-PRIV-04`, `VA-PRIV-05`, `VA-PRIV-06`                                         |
| `packages/telemetry`     | `scope:server`, `platform:native` | The catalogue-checked analytics recorder, local event store, exporter, Prometheus registry and OpenTelemetry setup ([decision 0008](../decisions/0008-observability-and-analytics.md)).                                                                                                                                                                                   | Service                | `VA-OBS-01` to `VA-OBS-07`                                                                       |
| `packages/speech`        | `scope:server`, `platform:native` | STT and TTS provider implementations behind the voice spec contracts: sherpa-onnx, OS helpers, the shared speech server client, remote providers; VAD ([decision 0007](../decisions/0007-local-speech.md)).                                                                                                                                                               | Worker                 | `VA-VOICE-03`, `VA-VOICE-08`, `VA-VOICE-09`, `VA-VOICE-11`                                       |
| `packages/adapters`      | `scope:server`, `platform:native` | Browser automation, API clients and the platform adapters (`meet`, `zoom`, `teams`, `slack`, `discord`, `whatsapp`, `whatsapp_business`, `telegram`, `test`; `jitsi`, `phone`, `sip` later, [decision 0016](../decisions/0016-platform-order-and-attach-modes.md)), adapter pack loading and verification ([decision 0010](../decisions/0010-platform-adapter-packs.md)). | Worker                 | `VA-JOIN-01` to `VA-JOIN-04`, `VA-JOIN-18`, `VA-JOIN-20`, `VA-PART-02`                           |
| `packages/test-platform` | `scope:server`, `platform:native` | The local `test` meeting room with scripted humans and fault injection ([meeting join spec §8](../specs/meeting-join-and-platforms.md#8-test-platform)); shipped because the self-test joins it.                                                                                                                                                                          | Service (self-test)    | `VA-DEPLOY-12`                                                                                   |
| `apps/service`           | `scope:server`, `platform:native` | `voxagentd`: `serve`, the HTTP API, the MCP server, the permission gate, the session manager and worker supervisor (child processes or Kubernetes pods), the ACP client (v1), and the operator commands `token`, `backup`, `restore`, `enable-boot`, `service` (install, uninstall, status, operators; deployment spec §3.4).                                             | Service                | `VA-AGENT-08` to `VA-AGENT-18`, `VA-DEPLOY-01` to `VA-DEPLOY-05`, `VA-DEPLOY-12`, `VA-DEPLOY-19` |
| `apps/worker`            | `scope:server`, `platform:native` | The bot worker entry point run by `voxagentd worker`: the worker channel client, the media plane and the browser for one session ([decision 0013](../decisions/0013-media-plane-in-bot-worker.md)).                                                                                                                                                                       | Worker                 | `VA-DEPLOY-10`, `VA-VOICE-01`, `VA-VOICE-02`, `VA-VOICE-05`, `VA-VOICE-14`                       |
| `apps/docs`              | `scope:docs`, `platform:web`      | The docs site rendered from `docs/` (exists).                                                                                                                                                                                                                                                                                                                             | none                   | `VA-DOCS-03` to `VA-DOCS-11`                                                                     |

## Rules this map relies on

1. **The service never imports the UI.** `apps/service` serves the built output of `apps/web` as static files copied at build time, not as an import, so `scope:server` never depends on `scope:client`.
2. **The worker and the service share code only through `scope:shared`.** Both import `packages/core` and `packages/protocol`; the worker channel's message types live in `protocol`, so neither app imports the other.
3. **Turn-taking and session logic are platform-free.** They sit in `packages/core` (`platform:none`), so the turn-taking simulator and lifecycle tests run without a browser or audio ([voice spec §10](../specs/voice-pipeline.md#10-verification)).
4. **Native code stays at the edges.** sherpa-onnx, Playwright, SQLite and Tauri appear only in `platform:native` workspaces; `packages/ui` and `packages/api-client` stay usable in a plain browser.
5. **Non-TypeScript parts** (the Tauri Rust layer, the macOS speech helper) live inside the workspace that ships them (`apps/desktop`, `packages/speech`) and are built by that workspace's targets.
