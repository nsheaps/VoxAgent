# System context

VoxAgent as a single box: who uses it, which outside systems it talks to, and what crosses each boundary. Dashed lines are optional connections that exist only when the operator configures them; none of them is needed for a working install (`VA-DEPLOY-16`), and egress mode `zero` turns all of them off except the meeting platform (`VA-DEPLOY-15`).

```mermaid
flowchart LR
  op(["Operator<br/>VA-DEPLOY-06, VA-DEPLOY-08, VA-AGENT-15"])
  ppl(["Meeting participants<br/>VA-PRIV-01, VA-PART-02"])
  subgraph VA["VoxAgent (one deployment)"]
    sys["VoxAgent<br/>service, bot workers, UI, tray<br/>VA-DEPLOY-01 to 16"]
  end
  harn["Agent harness<br/>Claude Code, OpenCode, Codex, Hermes, any MCP or HTTP agent<br/>VA-AGENT-01 to 05, VA-AGENT-08, VA-AGENT-10"]
  llm["Harness model provider<br/>not controlled by VoxAgent<br/>VA-PRIV-03"]
  plat["Meeting platforms<br/>Google Meet; v1: Zoom, Teams, Slack, Discord, WhatsApp, Telegram<br/>VA-JOIN-01 to 09, 22, 23"]
  rsp["Remote speech providers, optional<br/>VA-VOICE-03, VA-VOICE-08"]
  hosts["Model download hosts, opt-in<br/>VA-VOICE-03, VA-DEPLOY-15"]
  obs["Operator observability<br/>Prometheus, OTLP, analytics destination<br/>VA-OBS-02, VA-OBS-05"]
  rel["Project release channel, optional<br/>updates and adapter packs<br/>VA-DEPLOY-13, VA-JOIN-20, VA-DEPLOY-16"]
  cal["Calendar feeds, v1<br/>VA-JOIN-13"]
  osm["OS service manager<br/>launchd, systemd, Kubernetes<br/>VA-DEPLOY-03 to 05"]
  op -- "UI, tray, approvals, API keys" --> sys
  harn -- "MCP tools, HTTP API, agent token" --> sys
  harn -- "prompts and meeting text" --> llm
  sys -- "joins as a participant, audio, captions, chat" --> plat
  ppl -- "speak and chat" --> plat
  sys -. "audio or text, if configured" .-> rsp
  sys -. "model files, after opt-in" .-> hosts
  obs -. "scrapes /metrics" .-> sys
  sys -. "analytics events, if on and destination set" .-> obs
  sys -. "update checks, if enabled" .-> rel
  sys -. "reads ICS feeds" .-> cal
  osm -- "starts and restarts" --> sys
```

## Elements

| Element                 | Kind            | Role                                                                                                                                                                                                                                                                                                                                                                                                        | Requirements                                                                |
| :---------------------- | :-------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :-------------------------------------------------------------------------- |
| Operator                | Person          | Owns the install and the agents; configures, approves `ask`-scoped actions, reads usage and logs. Authenticated by the operator token or an operator API key.                                                                                                                                                                                                                                               | `VA-DEPLOY-06`, `VA-DEPLOY-08`, `VA-AGENT-15`, `VA-AGENT-17`, `VA-OBS-03`   |
| Meeting participants    | People          | Humans in the call. They hear the agent and see its disclosure, and their speech and chat are untrusted input to it.                                                                                                                                                                                                                                                                                        | `VA-PRIV-01`, `VA-AGENT-16`, `VA-PART-02`, `VA-JOIN-17`                     |
| VoxAgent                | This system     | Joins meetings as an agent identity, hears, speaks, chats and exposes all of it to a harness through tools. Broken down in [containers](containers.md).                                                                                                                                                                                                                                                     | `VA-DEPLOY-01` to `VA-DEPLOY-16`                                            |
| Agent harness           | External system | The agent's reasoning. Attaches over MCP in the MVP and may be launched over ACP in v1 ([decision 0009](../decisions/0009-harness-attachment-modes.md)). Exchanges text only.                                                                                                                                                                                                                               | `VA-AGENT-01` to `VA-AGENT-05`, `VA-AGENT-08`, `VA-AGENT-10`, `VA-AGENT-13` |
| Harness model provider  | External system | Whatever model the harness uses. VoxAgent cannot see or limit it; the data-flow view lists it as `known: false`.                                                                                                                                                                                                                                                                                            | `VA-PRIV-03`, `VA-AGENT-16`                                                 |
| Meeting platforms       | External system | Google Meet in the MVP; Zoom, Teams, Slack, Discord, WhatsApp and Telegram in v1, in that order; Jitsi, phone and SIP later (Q-8, [decision 0016](../decisions/0016-platform-order-and-attach-modes.md)). Reached through their web clients as an ordinary participant, or through a documented bot or account API where the platform forbids automating its client (Discord, WhatsApp Business, Telegram). | `VA-JOIN-01` to `VA-JOIN-09`, `VA-JOIN-18`, `VA-JOIN-22`, `VA-JOIN-23`      |
| Remote speech providers | External system | Hosted STT or TTS, used only when the operator configures one. Receive audio (STT) or agent text (TTS).                                                                                                                                                                                                                                                                                                     | `VA-VOICE-03`, `VA-VOICE-08`, `VA-PRIV-03`                                  |
| Model download hosts    | External system | Where local speech models come from, only after explicit opt-in (Q-20). Off in zero-egress mode.                                                                                                                                                                                                                                                                                                            | `VA-VOICE-03`, `VA-DEPLOY-15`                                               |
| Operator observability  | External system | The operator's Prometheus (pull only), optional OTLP collector, and optional analytics destination. Never receives meeting content.                                                                                                                                                                                                                                                                         | `VA-OBS-01`, `VA-OBS-02`, `VA-OBS-05`, `VA-OBS-06`                          |
| Project release channel | External system | Update checks for the native app and signed adapter packs. Optional; failures are quiet (Q-32 for the signing key).                                                                                                                                                                                                                                                                                         | `VA-DEPLOY-13`, `VA-JOIN-20`, `VA-DEPLOY-16`                                |
| Calendar feeds (v1)     | External system | ICS feeds read for scheduled joins. The feed URL is a secret.                                                                                                                                                                                                                                                                                                                                               | `VA-JOIN-13`, `VA-AGENT-18`                                                 |
| OS service manager      | External system | launchd LaunchAgent on macOS (or, from v1, an opt-in LaunchDaemon), systemd user unit on Linux, the container runtime or Kubernetes elsewhere. Starts the service and restarts it after a crash.                                                                                                                                                                                                            | `VA-DEPLOY-03`, `VA-DEPLOY-04`, `VA-DEPLOY-05`, `VA-DEPLOY-19`              |

## What crosses the boundary

| Connection                        | Carries                                | Content leaves the deployment?                 | Requirements                 |
| :-------------------------------- | :------------------------------------- | :--------------------------------------------- | :--------------------------- |
| VoxAgent to meeting platform      | Agent audio, chat, display name        | Yes, to the platform the operator chose        | `VA-JOIN-01`, `VA-PRIV-01`   |
| Harness to VoxAgent               | Tool calls and their results (text)    | Only if the harness runs elsewhere (v1 remote) | `VA-AGENT-08`, `VA-AGENT-09` |
| Harness to its model provider     | Meeting text the harness chose to send | Yes, outside VoxAgent's control                | `VA-PRIV-03`, `VA-AGENT-16`  |
| VoxAgent to remote speech         | Audio or agent text                    | Yes, only if configured                        | `VA-VOICE-03`, `VA-VOICE-08` |
| VoxAgent to analytics destination | Catalogue events, no content           | Only if on, set, and not zero egress           | `VA-OBS-01`, `VA-OBS-04`     |
| Prometheus to VoxAgent            | Metrics with closed label sets         | Pulled by the operator, never pushed           | `VA-OBS-05`                  |
| VoxAgent to release channel       | Version check, pack download           | No content; off in zero egress                 | `VA-DEPLOY-13`, `VA-JOIN-20` |
