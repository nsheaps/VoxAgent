# Containers

The processes and stores inside one VoxAgent deployment, and how they talk. "Container" means a separately running unit (a process or a store), not a Docker container; where each one runs on each target is in the [deployment views](deployment.md), and which workspace implements each one is in the [module map](module-map.md).

```mermaid
flowchart TB
  harn["Agent harness<br/>VA-AGENT-01 to 05"]
  shim["voxagent mcp, stdio shim<br/>VA-AGENT-07, VA-AGENT-08"]
  subgraph Clients["Clients (stateless)"]
    tray["Tray app<br/>VA-DEPLOY-06"]
    win["Desktop window, thin UI<br/>VA-DEPLOY-07, VA-DEPLOY-09"]
    web["Browser, web UI<br/>VA-DEPLOY-08"]
  end
  subgraph Svc["voxagentd serve: control plane"]
    api["HTTP API /v1 and OpenAPI<br/>VA-AGENT-09, VA-AGENT-17"]
    mcp["MCP server /mcp<br/>VA-AGENT-08, VA-AGENT-10"]
    gate["Permission gate and approvals<br/>VA-AGENT-15, VA-AGENT-16"]
    sm["Session manager and input log<br/>VA-JOIN-15 to 19, VA-AGENT-10"]
    cfg["Settings and secrets<br/>VA-AGENT-18, VA-PRIV-06"]
    obsv["Analytics recorder, exporter, metrics<br/>VA-OBS-01 to 07"]
    acp["ACP client, managed mode, v1<br/>VA-AGENT-13"]
    st["Health and self-test<br/>VA-DEPLOY-12"]
  end
  db[("Data directory: SQLite and encrypted content<br/>VA-DEPLOY-14, VA-PRIV-04 to 06")]
  subgraph W["Bot worker, one per session"]
    br["Browser and platform adapter<br/>VA-JOIN-01 to 04, VA-JOIN-18"]
    media["Media plane: VAD, captions, attribution, turn manager, playout<br/>VA-VOICE-01, 02, 05, 11 to 15"]
    prov["Speech provider clients<br/>VA-VOICE-03, VA-VOICE-08"]
  end
  eng["Local speech engines: in worker, OS helper, or shared speech server<br/>VA-VOICE-03, VA-VOICE-08"]
  rsp["Remote speech providers<br/>VA-VOICE-03, VA-VOICE-08"]
  plat["Meeting platform<br/>VA-JOIN-01"]
  prom["Operator observability<br/>VA-OBS-02, VA-OBS-05"]
  harn -- "MCP over stdio" --> shim
  shim -- "Streamable HTTP, agent token" --> mcp
  harn -. "MCP or HTTP directly" .-> api
  tray --> api
  win --> api
  web --> api
  api --> gate
  mcp --> gate
  gate --> sm
  sm --> db
  cfg --> db
  obsv --> db
  sm -- "worker channel: control and text events" --> media
  acp -. "spawns over ACP, v1" .-> harn
  br <--> plat
  br <--> media
  media --> prov
  prov --> eng
  prov -.-> rsp
  prom -. "scrape /metrics" .-> obsv
```

## Elements

### Clients and harness side

| Element             | Process                                 | Responsibility                                                                                                                                                  | Requirements                                  |
| :------------------ | :-------------------------------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------------- | :-------------------------------------------- |
| Agent harness       | The user's own (attached) or child (v1) | Runs the listen loop and calls tools. Never touches audio.                                                                                                      | `VA-AGENT-01` to `VA-AGENT-05`, `VA-AGENT-10` |
| `voxagent mcp` shim | Started by the harness, one per agent   | Forwards MCP over stdio to `/mcp` with the agent's token. Holds no state ([agent harness spec §3](../specs/agent-harness-and-tools.md#3-architecture), rule 3). | `VA-AGENT-07`, `VA-AGENT-08`                  |
| Tray app            | Tauri 2 desktop shell, native only      | Shows `idle`, `in_call` or `attention`; lists sessions; approves; starts and stops the service. Uses the HTTP API with the operator token.                      | `VA-DEPLOY-06`                                |
| Desktop window      | Tauri 2 desktop shell, native only      | Loads the same UI build the service serves. Can point at a remote backend in v1.                                                                                | `VA-DEPLOY-07`, `VA-DEPLOY-09`                |
| Web UI              | Any browser                             | The same UI build, served at `/` by the service. Hides features the target's `features` flags mark unavailable.                                                 | `VA-DEPLOY-08`                                |

### `voxagentd serve` (control plane)

One process per deployment. It owns every durable record and is the only writer of the data directory ([decision 0014](../decisions/0014-service-state-store.md)).

| Element                         | Responsibility                                                                                                                                                                                                             | Requirements                                                            |
| :------------------------------ | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :---------------------------------------------------------------------- |
| HTTP API `/v1`                  | Every operation of the [agent harness spec §5](../specs/agent-harness-and-tools.md#5-mcp-tools-and-http-operations), OpenAPI at `/v1/openapi.json`, the operator-only operations, SSE events (v1). Origin and Host checks. | `VA-AGENT-05`, `VA-AGENT-09`, `VA-AGENT-11`, `VA-AGENT-17`              |
| MCP server `/mcp`               | Streamable HTTP. Each tool maps to one HTTP operation with the same inputs, outputs, errors and scope. Keeps one listen cursor per MCP connection.                                                                         | `VA-AGENT-08`, `VA-AGENT-10`, `VA-AGENT-14`                             |
| Permission gate and approvals   | Checks the scope of every call from either surface; `ask` scopes block on an approval shown in the UI and tray; logs every decision with the triggering input's provenance.                                                | `VA-AGENT-15`, `VA-AGENT-16`                                            |
| Session manager and input log   | Runs the session state machine, the cap and duplicate guard, timers (lobby, alone, harness gone), and the per-session input log that assigns the gap-free `seq` the listen loop reads. Spawns and supervises bot workers.  | `VA-JOIN-15` to `VA-JOIN-19`, `VA-AGENT-10`, `VA-PART-01`, `VA-PART-03` |
| Settings and secrets            | One settings schema with `secret` fields; secrets are write-only for operators and `{ "set": bool }` for agents; envelope-encrypted at rest ([decision 0012](../decisions/0012-encryption-key-management.md)).             | `VA-AGENT-18`, `VA-PRIV-06`                                             |
| Analytics recorder and exporter | Catalogue-checked events into the local event store; the usage page reads it; the exporter forwards only when on, a destination is set and egress is `normal`.                                                             | `VA-OBS-01` to `VA-OBS-04`                                              |
| Metrics registry                | `/metrics` for the whole deployment, including observations the workers report over the worker channel. Closed label sets only.                                                                                            | `VA-OBS-05`, `VA-OBS-06`, `VA-VOICE-22`                                 |
| ACP client (v1)                 | Starts a harness as an ACP agent subprocess in managed mode and answers its permission requests by policy.                                                                                                                 | `VA-AGENT-13`                                                           |
| Health and self-test            | `/health`, `/v1/health/ready`, `/v1/selftest`; the self-test drives a worker against the local test platform.                                                                                                              | `VA-DEPLOY-12`                                                          |
| UI host                         | Serves the web UI build at `/` and `/v1/version` for compatibility checks.                                                                                                                                                 | `VA-DEPLOY-07.AC3`, `VA-DEPLOY-08`                                      |

### Bot worker (`voxagentd worker`, one per session)

Owns everything that touches audio or the meeting page for exactly one session ([decision 0013](../decisions/0013-media-plane-in-bot-worker.md)). A worker crash ends only its own session with `worker_crashed` (`VA-DEPLOY-10.AC1`).

| Element                 | Responsibility                                                                                                                                                                                                                                                                                                                                                       | Requirements                                                                |
| :---------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :-------------------------------------------------------------------------- |
| Browser and adapter     | An isolated browser context with the agent's profile; the platform adapter drives join, lobby, captions, chat, speaker signals and leave; loads adapter packs (v1). From v1, API-attach adapters (Discord, WhatsApp Business, Telegram) use a platform API client here instead of a browser ([decision 0016](../decisions/0016-platform-order-and-attach-modes.md)). | `VA-JOIN-01` to `VA-JOIN-04`, `VA-JOIN-18`, `VA-JOIN-20`, `VA-PART-02`      |
| Media plane             | Virtual microphone and capture, always-on VAD, caption reader, speaker attribution, the turn state machine, the urgency queue, playout and barge-in.                                                                                                                                                                                                                 | `VA-VOICE-01`, `VA-VOICE-02`, `VA-VOICE-05`, `VA-VOICE-11` to `VA-VOICE-15` |
| Speech provider clients | The STT and TTS contracts of the [voice spec §4.2](../specs/voice-pipeline.md#42-providers), backed by an engine in the worker, an OS helper, a shared speech server or a remote API.                                                                                                                                                                                | `VA-VOICE-03`, `VA-VOICE-08`, `VA-VOICE-09`                                 |

### Speech engines and stores

| Element                 | Responsibility                                                                                                                                                                                                                                                          | Requirements                                 |
| :---------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :------------------------------------------- |
| Local speech engines    | sherpa-onnx models loaded in the worker by default; OS helpers (macOS speech, espeak-ng) as subprocesses; optionally one shared speech server per host, as in the Compose `local-voice` profile ([Q-40](../decisions/questions/Q-40-local-speech-engine-placement.md)). | `VA-VOICE-03`, `VA-VOICE-08`, `VA-DEPLOY-02` |
| Remote speech providers | Hosted STT and TTS behind the same contracts, `egress: remote`.                                                                                                                                                                                                         | `VA-VOICE-03`, `VA-VOICE-08`, `VA-PRIV-03`   |
| Data directory          | SQLite database for records and the event store, plus content (transcripts, chat, recordings) encrypted per object. Backup, restore, retention and deletion act on it.                                                                                                  | `VA-DEPLOY-14`, `VA-PRIV-04` to `VA-PRIV-06` |

## Interfaces

| From                  | To                 | Protocol                                                                   | Auth                                     | Requirements                   |
| :-------------------- | :----------------- | :------------------------------------------------------------------------- | :--------------------------------------- | :----------------------------- |
| Harness               | Shim               | MCP over stdio                                                             | none (same user)                         | `VA-AGENT-07`                  |
| Shim, MCP clients     | Service `/mcp`     | MCP Streamable HTTP                                                        | Agent token or agent API key             | `VA-AGENT-08`, `VA-AGENT-17`   |
| UI, tray, HTTP agents | Service `/v1`      | HTTP and JSON, SSE (v1)                                                    | Operator token, API key or agent token   | `VA-AGENT-09`, `VA-AGENT-17`   |
| Service               | Bot worker         | Worker channel: WebSocket the worker opens to the service, JSON messages   | Single-use session worker credential     | `VA-DEPLOY-10`, `VA-DEPLOY-03` |
| Bot worker            | Meeting platform   | The platform's web client (HTTPS, WebRTC)                                  | The agent's platform account, if any     | `VA-JOIN-01`, `VA-JOIN-18`     |
| Bot worker            | Speech engines     | In-process call, stdio (OS helper) or local HTTP/WebSocket (speech server) | none, or the provider key                | `VA-VOICE-03`, `VA-VOICE-08`   |
| Bot worker            | Remote providers   | The provider's API                                                         | Provider key, held in worker memory only | `VA-VOICE-03`, `VA-AGENT-18`   |
| Prometheus            | Service `/metrics` | Prometheus text, pull                                                      | Loopback, or a `read_only` API key       | `VA-OBS-05`                    |

Only text, control messages and metric observations cross the worker channel; audio never leaves the worker except to the platform and the chosen speech providers ([decision 0013](../decisions/0013-media-plane-in-bot-worker.md)).
