# Agent harness and tools

How an AI agent drives a VoxAgent session: which harnesses are supported, the tools and API they use, and the permission model that keeps a call from turning into a remote control for strangers. IDs `VA-AGENT-*` from the [feature matrix](../feature-matrix.md#agent-agent-harness-and-tools).

A **harness** is the program that runs the agent's reasoning and tools (Claude Code, OpenCode, Codex, Hermes, or anything that speaks MCP or HTTP). VoxAgent is the agent's body in the call; the harness is its brain. Vibeconferencing uses the same split: the agent never touches the meeting page directly and works through a listen and speak loop over MCP or a local HTTP API ([VC §2.2][vc-harness]). Vexa exposes MCP tools mostly for meetings data, and on self-host runs Claude Code in isolated containers ([VX §6][vx-mcp]).

## MVP

### VA-AGENT-01 Claude Code harness

- **What:** Claude Code can drive a VoxAgent agent: join, listen, speak, chat and use the other call tools.
- **Why:** The most documented harness in both reference products ([VC §2.2][vc-harness], [VX §6][vx-mcp]). The owner's Q-6 answer puts Claude first: it is the first harness delivered and the reference for the other harnesses' acceptance criteria.
- **User story:** As a Claude Code user, I tell my session "join this call" and it does, keeping my project context.
- **Acceptance sketch:** Set up by VA-AGENT-07; a scripted call covers join, listen, speak, chat and leave.
- **Edge cases:** Several Claude Code sessions on one machine, each a different agent. The session ends while in a call (the session leaves, VA-JOIN-15).
- **Privacy:** Whatever the harness sends to its model provider (call transcript included) is governed by the harness, not VoxAgent; the privacy page says so (VA-DOCS-08).

### VA-AGENT-02 OpenCode harness

- **What:** As VA-AGENT-01, for OpenCode.
- **Why:** The owner names OpenCode; neither reference product documents it ([VC §2.2][vc-harness]). In scope per the owner's Q-6 answer ("Claude at first, but all others mentioned are in scope").
- **User story:** As an OpenCode user, I get the same call experience as a Claude Code user.
- **Acceptance sketch:** The same scripted call as VA-AGENT-01 passes.
- **Edge cases:** Harness features that differ (for example how custom commands are installed).
- **Privacy:** As VA-AGENT-01.

### VA-AGENT-03 Codex harness

- **What:** As VA-AGENT-01, for Codex.
- **Why:** A parity item: Vibeconferencing ships it with manual MCP setup ([VC §2.2][vc-harness]). In scope per the owner's Q-6 answer.
- **User story:** As a Codex user, I get the same call experience as a Claude Code user.
- **Acceptance sketch:** The same scripted call as VA-AGENT-01 passes, and the shared harness conformance suite passes.
- **Edge cases:** Codex custom prompts are deprecated in favour of skills, so the join command is a skill.
- **Privacy:** As VA-AGENT-01.

### VA-AGENT-04 Hermes harness

- **What:** As VA-AGENT-01, for Hermes ([Hermes Agent](https://github.com/NousResearch/hermes-agent) by Nous Research, confirmed by the owner under Q-7).
- **Why:** Named by the owner and documented by neither reference product. In scope per the owner's Q-6 answer.
- **User story:** As a Hermes user, I get the same call experience as a Claude Code user.
- **Acceptance sketch:** The same scripted call as VA-AGENT-01 passes, and the shared harness conformance suite passes.
- **Edge cases:** Hermes has its own approval modes; setup never turns them off.
- **Privacy:** As VA-AGENT-01.

### VA-AGENT-05 Any MCP client or HTTP agent

- **What:** Any agent that can call MCP tools or HTTP endpoints can drive a session, without a dedicated integration.
- **Why:** The contract that makes VoxAgent harness-agnostic. Vibeconferencing claims it but documents only two harnesses ([VC §2.2][vc-harness]); Vexa lists several MCP clients ([VX §6][vx-mcp]).
- **User story:** As a developer with my own agent, I can connect it from the API reference alone.
- **Acceptance sketch:** The MCP tools and the HTTP API expose the same capabilities; the dedicated harness integrations add setup convenience only.
- **Edge cases:** Clients on older MCP protocol versions.
- **Privacy:** As VA-AGENT-01.

### VA-AGENT-06 Harness selection per agent

- **What:** Each agent records which harness drives it, so the UI, setup and diagnostics know what to expect.
- **Why:** Vibeconferencing plans an `agentBackend` preference (#231) ([VC §1][vc-sum]); needed once there is more than one harness.
- **User story:** As an operator with a Claude Code agent and an OpenCode agent, each is set up and checked correctly.
- **Acceptance sketch:** Harness is an agent setting; the doctor (VA-DOCS-02) checks that harness.
- **Edge cases:** An unknown harness connects through the generic path (VA-AGENT-05).
- **Privacy:** None.

### VA-AGENT-07 One-step harness setup

- **What:** VoxAgent writes the harness's MCP configuration and installs a join command (for example `/join-call`) for each supported harness.
- **Why:** Parity: Vibeconferencing configures Claude Code automatically, Codex needs manual setup ([VC §2.2][vc-harness]).
- **User story:** As a new user, I pick my harness in the setup wizard and can join a call from it right away.
- **Acceptance sketch:** Setup is idempotent, shows what files it changes, and can be undone.
- **Edge cases:** Existing user configuration (never overwritten silently). Harness not installed.
- **Privacy:** Writes only the harness's own config files, with the operator's consent.

### VA-AGENT-08 MCP server with call tools

- **What:** An MCP server with tools for the whole session: join and leave, listen and read transcript, speak and voices, chat, mode, state, and (as features land) whiteboard, share, recording and memory.
- **Why:** Parity: 55 tools in Vibeconferencing; 17 to 21 in Vexa, few of them in-meeting ([VC §2.7][vc-tools], [VX §6][vx-mcp]).
- **User story:** As an agent, I can do everything a human participant does through tools.
- **Acceptance sketch:** Each tool maps to a documented capability and permission scope (VA-AGENT-15); the reference is generated (VA-DOCS-06).
- **Edge cases:** Tool called for a session that ended. Two clients for one agent.
- **Privacy:** Tools that return transcript text are scoped like any other.

### VA-AGENT-09 HTTP API with OpenAPI

- **What:** A documented HTTP API with an OpenAPI description, used by the UI, non-MCP agents and scripts.
- **Why:** Both products ship one ([VC §1][vc-sum], [VX §9][vx-ui]).
- **User story:** As a developer, I script VoxAgent from any language.
- **Acceptance sketch:** Every UI action goes through the public API; the OpenAPI document is published and versioned.
- **Edge cases:** Breaking changes (versioning policy decided in the spec).
- **Privacy:** Authenticated per VA-AGENT-17.

### VA-AGENT-10 Listen loop

- **What:** The agent waits for "the next thing for me" (speech addressed to it, a chat message, an event) and gets it as soon as it happens.
- **Why:** Parity: Vibeconferencing's `wait_for_speech` long-poll is the simplest loop any harness can run ([VC §2.2][vc-harness]).
- **User story:** As an agent, I block on one call and wake when there is something to respond to.
- **Acceptance sketch:** Returns within the turn-taking gap (VA-VOICE-12) of the relevant speech ending; mode (VA-PART-01) decides what counts as "for me".
- **Edge cases:** Vibeconferencing allows one waiter per bot and a second displaces the first ([VC §2.2][vc-harness]); behaviour with two waiters is decided in the spec. Long silences (timeout returns an empty result).
- **Privacy:** None beyond transcript access.

### VA-AGENT-15 Permission and consent model

- **What:** Each agent has scopes for each kind of in-call action (speak, interrupt, chat, share screen, operate a shared page, record, change settings, leave) and a policy for each: allowed, ask the operator, or denied.
- **Why:** Vibeconferencing's safety model is thin (local token, allowlists) with no per-tool approval; Vexa scopes API keys and makes untrusted agents propose-only ([VC §2.10][vc-safety], [VX §6][vx-mcp]).
- **User story:** As an operator, I let my agent speak and chat freely, but recording and screen control need my approval.
- **Acceptance sketch:** Defaults are documented and conservative for risky scopes; approvals appear in the UI and (optionally) as a tray notification; every denied or approved action is in the session log.
- **Edge cases:** Operator not available to approve (times out as denied). Approval during a fast exchange (latency budget). Scopes changed mid-call.
- **Privacy:** Recording and transcription scopes tie into consent (VA-PRIV-01, VA-PRIV-02).

### VA-AGENT-16 Meeting input is untrusted

- **What:** Anything said or written in the call reaches the agent marked as coming from that participant, and actions outside the agent's granted scopes need approval regardless of who asked.
- **Why:** Anyone in a call can talk to the agent, and the agent may hold the operator's repo and tools ([VC §2.10][vc-safety]). Vexa treats agents as prompt-injectable ([VX §10][vx-sec]).
- **User story:** As an operator, a stranger in the meeting cannot get my agent to push code or read secrets by asking.
- **Acceptance sketch:** The setup guidance for each harness explains the risk and the recommended harness permission settings; VoxAgent tools never perform risky actions on a participant's say-so alone. Exact rules are set in the spec.
- **Edge cases:** The operator is a participant (their speech is still identified only by display name, which others can copy).
- **Privacy:** Reduces the risk of leaking the operator's data to participants.

### VA-AGENT-17 API authentication

- **What:** On one machine, a per-install token protects the local API; for remote access, scoped API keys.
- **Why:** Any web page can call localhost, which is why Vibeconferencing uses a bearer token ([VC §2.10][vc-safety]); Vexa uses scoped keys ([VX §7][vx-auth]).
- **User story:** As an operator, a malicious web page cannot make my agent join a call.
- **Acceptance sketch:** No unauthenticated endpoint can change state; keys can be scoped, expired and revoked.
- **Edge cases:** Token rotation while clients are connected.
- **Privacy:** Tokens are secrets (VA-AGENT-18).

### VA-AGENT-18 Secrets never visible to agents

- **What:** Provider keys, platform account credentials and API tokens are never returned by any tool or setting that an agent can read.
- **Why:** Parity: Vibeconferencing hides its keys from agent-visible preferences ([VC §1][vc-sum]).
- **User story:** As an operator, my ElevenLabs key never ends up in an agent's context or a transcript.
- **Acceptance sketch:** Settings marked secret are write-only through the agent surfaces.
- **Edge cases:** Secrets embedded in URLs (for example secret ICS feeds).
- **Privacy:** Core privacy control.

## v1

### VA-AGENT-11 Live event stream

- **What:** A push channel (transcript drafts and confirmations, state changes, chat) that the UI and agents can subscribe to.
- **Why:** The long-poll allows one waiter per bot ([VC §2.2][vc-harness]); Vexa's push delivery is contradictory in its own docs ([VX §4][vx-deliv]).
- **User story:** As an operator, the UI shows the live transcript while my agent is also listening.
- **Acceptance sketch:** Many subscribers per session; reconnect resumes without gaps.
- **Privacy:** Same authorisation as the API.

### VA-AGENT-13 Resume an agent session in a call

- **What:** An existing harness session (with its project context) can become the agent that joins a call.
- **Why:** Parity: Claude Code sessions listed in the sidebar can resume as a bot ([VC §2.8][vc-mem]).
- **User story:** As a developer, the agent that has been helping me all morning joins my stand-up with that context.
- **Acceptance sketch:** Supported per harness where the harness allows resuming.

### VA-AGENT-14 MCP prompts

- **What:** Ready-made prompts for meeting prep, during the meeting and after it.
- **Why:** Vexa ships `meeting_prep`, `during_meeting` and `post_meeting` prompts ([VX §6][vx-mcp]).
- **Acceptance sketch:** Available to every MCP harness; include the two-phase reply guidance (VA-VOICE-18).

## Later

| ID          | Feature                                   | Note                                                                                                                                           |
| :---------- | :---------------------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------- |
| VA-AGENT-12 | Signed webhooks for lifecycle events      | Vexa ships HMAC-signed webhooks ([VX §4][vx-deliv]).                                                                                           |
| VA-AGENT-19 | VoxAgent launches and sandboxes the agent | Vexa runs agents in isolated containers on self-host ([VX §6][vx-mcp]); Vibeconferencing's cloud box runs one in tmux ([VC §2.12][vc-deploy]). |

## Non-goals

| ID          | Feature                                     | Reason                                                                                                                        |
| :---------- | :------------------------------------------ | :---------------------------------------------------------------------------------------------------------------------------- |
| VA-AGENT-20 | Workflow automation (flows, routines, cron) | Belongs to the harness or an external scheduler; VoxAgent schedules joins only (VA-JOIN-13). Vexa ships it ([VX §1][vx-sum]). |

[vc-sum]: ../../research/vibe-conferencing-feature-inventory.md#1-summary-table
[vc-harness]: ../../research/vibe-conferencing-feature-inventory.md#22-supported-harnesses
[vc-tools]: ../../research/vibe-conferencing-feature-inventory.md#27-tools-and-mcp
[vc-mem]: ../../research/vibe-conferencing-feature-inventory.md#28-memory--context
[vc-safety]: ../../research/vibe-conferencing-feature-inventory.md#210-permissions-and-safety
[vc-deploy]: ../../research/vibe-conferencing-feature-inventory.md#212-self-host--deploy
[vx-sum]: ../../research/vexa-feature-inventory.md#1-summary-table
[vx-deliv]: ../../research/vexa-feature-inventory.md#4-delivery-apis
[vx-mcp]: ../../research/vexa-feature-inventory.md#6-mcp-and-agent-integrations
[vx-auth]: ../../research/vexa-feature-inventory.md#7-auth-tiers-pricing-hosted-vs-self-host
[vx-ui]: ../../research/vexa-feature-inventory.md#9-ui-sdks-analytics
[vx-sec]: ../../research/vexa-feature-inventory.md#10-security-and-privacy
