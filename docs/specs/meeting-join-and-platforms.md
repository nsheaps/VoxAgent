# Spec: meeting join and platforms

- Status: draft
- Area: `VA-JOIN` ([feature doc](../product/features/meeting-join-and-platforms.md), [matrix](../product/feature-matrix.md#join-meeting-join-and-platforms))
- Related decisions: [0004 backend runtime](../decisions/0004-backend-runtime.md) (browser bots as worker processes), [0010 platform adapter packs](../decisions/0010-platform-adapter-packs.md), [0016 platform order and attach modes](../decisions/0016-platform-order-and-attach-modes.md) (all `proposed`)
- Depends on: [voice pipeline spec](voice-pipeline.md), [agent harness and tools spec](agent-harness-and-tools.md)
- Owner questions this spec depends on: Q-8, Q-9 and Q-17 (answered 2026-11-28), Q-18, Q-20, Q-31, [Q-62](../decisions/questions/Q-62-messaging-platform-terms.md) (see [Assumptions](#9-assumptions-on-open-questions))

How an agent gets into a meeting, stays there, and leaves: the session lifecycle, failure reasons, the bot worker, the platform adapter contract, timers, identity, scheduling and the duplicate guard.

## 1. Scope

In scope: sessions and their lifecycle, platform adapters (Meet in the MVP; Zoom, Teams, Slack, Discord, WhatsApp and Telegram in v1, in the order of §1.1), direct conversations on Slack and Discord (§10.2), the test platform used by every other spec's verification, identity and accounts, auto-leave, leave on request, "call now", tab discovery, scheduled joins, the concurrency cap, and adapter updates. Jitsi, phone and SIP are later; §11.1 notes how they fit the contract.

Out of scope: what happens inside the call (voice pipeline and participation specs), the AI disclosure text (analytics/privacy spec, triggered here on admission), how the service is deployed (deployment spec), and capturing the host machine's own microphone (Q-17: VoxAgent hears meeting and platform audio only).

### 1.1 Platform order (Q-8)

The owner's answer to Q-8 (2026-11-28): "Platform order after Google Meet: Zoom, Teams; Slack, Discord next; then WhatsApp, Telegram; phone jitsi, sip later". Every platform in steps 1 to 4 is specified in this document before any of it is implemented. Implementation order inside a step, and whether steps overlap, is the team's call ([decision 0016](../decisions/0016-platform-order-and-attach-modes.md)).

| Step | Platforms                                                | Tier  | Requirements                       | Attach mode (§2)                   |
| :--- | :------------------------------------------------------- | :---- | :--------------------------------- | :--------------------------------- |
| 1    | Google Meet                                              | MVP   | VA-JOIN-01                         | `browser`                          |
| 2    | Zoom, Microsoft Teams                                    | v1    | VA-JOIN-02, 03                     | `browser`                          |
| 3    | Slack huddles, Discord voice channels, direct calls      | v1    | VA-JOIN-05, 09, 23                 | `browser` (Slack), `api` (Discord) |
| 4    | WhatsApp, Telegram (call links, group and inbound calls) | v1    | VA-JOIN-06, 07, 22                 | `browser` and `api`                |
| 5    | Jitsi, phone (PSTN), SIP                                 | later | VA-JOIN-04, 08, 21 (not specified) | `browser`, `telephony`             |

## 2. Terms

| Term                | Meaning                                                                                                                                                                                          |
| :------------------ | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Session             | One agent in one meeting or direct conversation, from "join requested" to `left` or `failed`.                                                                                                    |
| Bot worker          | The process that runs a session's browser or API client and media I/O (decision 0004). One per session.                                                                                          |
| Adapter             | The platform-specific code that connects a session to the platform inside the bot worker.                                                                                                        |
| Attach mode         | How an adapter reaches the platform: `browser` (drives the platform's web client), `api` (a documented bot or account API, no browser) or `telephony` (a SIP user agent, later).                 |
| Adapter pack        | Signed, versioned data (selectors, text patterns, timeouts) that an adapter loads (decision 0010, v1).                                                                                           |
| Meeting key         | A canonical identifier of a meeting, used for the duplicate guard: platform plus normalised meeting id.                                                                                          |
| Human               | A participant that is not a known agent (VoxAgent agent or a bot the adapter recognises).                                                                                                        |
| Direct conversation | A session with exactly one human and the agent, in a space the platform provides for a call (a Slack DM huddle, a Discord voice channel the human summoned the agent to). Not a meeting (§10.2). |

## 3. Architecture

```mermaid
flowchart LR
  req["Join request (UI, API, MCP, schedule, inbound call)"] --> sm["Session manager"]
  sm --> gate["Checks: scope, cap, duplicate, providers, allowlist, terms"]
  gate --> worker["Bot worker (one per session)"]
  subgraph worker_box["Bot worker"]
    br["Browser attach: isolated browser context and agent profile"]
    api["API attach: platform client and media port"]
    ad["Platform adapter (meet, zoom, teams, slack, discord, whatsapp, telegram, test)"]
    io["Virtual mic, audio capture, captions, chat, speaker signals"]
  end
  worker --> br
  worker --> api
  br --> ad
  api --> ad
  ad --> io
  io <--> voice["Voice pipeline"]
  ad -- "AdapterEvent" --> sm
  sm -- "SessionEvent" --> out["UI, listen loop, logs, metrics"]
  packs[("Adapter packs, versioned and signed (v1)")] -.-> ad
```

Rules:

1. **Join as an ordinary participant** through the platform's web client in a browser controlled by VoxAgent (Q-18: own bot). No host-side plugin and no meeting-bot vendor. Exception: where the platform forbids automating user clients or offers no web client for calls, and documents a bot or account API that carries call audio, the adapter uses that API (attach mode `api`; Discord, WhatsApp Business, Telegram). Each adapter's section names its attach mode and why.
2. **One bot worker per session**, with its own browser context or API connection. A crash of one worker never affects another session (`VA-DEPLOY-10`).
3. **One account session per agent account.** Signed-in state (browser profile, bot token, API session) lives in the agent's profile directory; two sessions never share a signed-in profile at the same time (`VA-JOIN-18.AC3`), except where an adapter section says the platform multiplexes one account (Discord: one bot user, one voice connection per server).
4. **Every outcome is typed.** A session ends only in `left` or `failed`, each with a reason from §4.3.

## 4. Data contracts

### 4.1 Meeting reference

```ts
type PlatformId =
  | 'meet'
  | 'zoom'
  | 'teams'
  | 'slack'
  | 'discord'
  | 'whatsapp' // WhatsApp Web, consumer account (VA-JOIN-06)
  | 'whatsapp_business' // WhatsApp Business Platform calling (VA-JOIN-07)
  | 'telegram'
  | 'jitsi' // later
  | 'phone' // later
  | 'sip' // later
  | 'test';

interface MeetingRef {
  platform: PlatformId;
  meetingKey: string; // e.g. "meet:abc-defg-hij", "discord:<guild id>/<channel id>"
  url: string; // as given; stored as a secret when it embeds a passcode or token
  passcode?: string; // secret
  displayHint?: string; // e.g. event title from a calendar feed
  inbound?: IncomingCall; // set when the session answers a call (§4.4)
}
```

Normalisation (`meetingKey`): lower-case host and meeting id, strip tracking query parameters and fragments, map known URL forms of one meeting to one key (Meet: code or `meet.google.com/<code>`; Zoom: meeting number regardless of subdomain; Teams: the meeting thread id; Slack: workspace id plus conversation id; Discord: server (guild) id plus channel id; WhatsApp: call-link token; Telegram: group call id; Jitsi: host plus room). Inbound calls use `<platform>:call:<platform call id>`. Unknown URLs are rejected with `link_invalid` or `platform_unsupported`. URL forms marked unverified in an adapter section are confirmed by that adapter's first spike and recorded in its adapter pack tests.

### 4.2 Session

```ts
type SessionState =
  | 'requested'
  | 'joining'
  | 'waiting_for_admission'
  | 'active'
  | 'reconnecting'
  | 'leaving'
  | 'left'
  | 'failed';

interface Session {
  id: string;
  agentId: string;
  meeting: MeetingRef;
  kind: 'meeting' | 'direct'; // §10.2; 'meeting' for every MVP session
  state: SessionState;
  reason?: SessionReason; // set for 'left' and 'failed'
  requestedBy: { kind: 'operator' | 'agent' | 'schedule' | 'caller'; id?: string }; // 'caller': inbound call or summon (v1)
  history: { state: SessionState; at: string; reason?: SessionReason }[]; // ISO 8601
  adapter: { id: PlatformId; version: string; packVersion?: string };
  participants: Speaker[]; // voice spec §4.3
}
```

### 4.3 Reasons

```ts
type SessionReason =
  // left (normal ends)
  | { code: 'left_by_request'; by: 'operator' | 'agent' | 'participant'; who?: string }
  | { code: 'alone_timeout' }
  | { code: 'empty_start_timeout' }
  | { code: 'meeting_ended' }
  | { code: 'harness_gone' }
  | { code: 'service_stopping' }
  // failed
  | { code: 'link_invalid' }
  | { code: 'platform_unsupported' }
  | { code: 'passcode_required' }
  | { code: 'passcode_invalid' }
  | { code: 'signin_required' }
  | { code: 'account_signed_out' }
  | { code: 'account_challenged' } // captcha, 2FA or verification prompt
  | { code: 'host_denied' }
  | { code: 'lobby_timeout' }
  | { code: 'removed_by_host' }
  | { code: 'meeting_full' }
  | { code: 'platform_refused'; detail: string } // the platform blocked this client or account
  | { code: 'platform_ui_changed'; step: string } // an expected page element was not found
  | { code: 'network_lost' }
  | { code: 'service_restarted' }
  | { code: 'worker_crashed' }
  | { code: 'stt_unavailable' } // voice spec VA-VOICE-03.AC3
  | { code: 'cap_exceeded'; limit: number }
  | { code: 'forbidden_scope' } // agent lacks the join scope
  // added for the v1 platforms (§10.1 to §10.3)
  | { code: 'permission_missing'; permission: string } // a platform permission the bot or account lacks, e.g. "CONNECT"
  | { code: 'terms_not_acknowledged'; platform: PlatformId } // §10.3, Q-62
  | { code: 'call_not_answered' } // an outgoing call rang out or was declined
  | { code: 'unknown'; detail: string };
```

Reasons and their `detail` never contain transcript text, chat text or secrets. Each code has a user-facing message and a troubleshooting link in the docs (`VA-DOCS-07`). The reason list is append-only.

### 4.4 Platform adapter

```ts
interface PlatformCapabilities {
  captions: boolean; // VA-VOICE-01
  speakerSignals: boolean; // VA-VOICE-05
  chat: { read: boolean; send: boolean }; // VA-PART-02
  screenShare: boolean; // VA-PART-07
  camera: boolean; // VA-PART-10
  createMeeting: boolean; // VA-JOIN-11
  guestJoin: boolean;
  // added for the v1 platforms
  attach: 'browser' | 'api' | 'telephony'; // §2
  inbound: boolean; // can answer incoming calls (VA-JOIN-07, 23)
  directConversation: boolean; // §10.2
}

interface PlatformAdapter {
  id: PlatformId;
  version: string; // semver of the adapter code
  capabilities: PlatformCapabilities;
  /** Pure: returns a MeetingRef or null; never touches the network. */
  parse(url: string): MeetingRef | null;
  /** Drives the web client or the platform API; yields events until the session ends. */
  run(
    ctx: BotContext,
    meeting: MeetingRef,
    identity: AgentIdentity,
    signal: AbortSignal,
  ): AsyncIterable<AdapterEvent>;
  sendChat?(text: string): Promise<void>;
  createMeeting?(ctx: BotContext, identity: AgentIdentity): Promise<MeetingRef>; // v1
  /** v1, adapters with inbound: true. Yields calls and summons; the session manager applies the allowlist (VA-PRIV-07) before run(). */
  listenInbound?(
    ctx: BotContext,
    identity: AgentIdentity,
    signal: AbortSignal,
  ): AsyncIterable<IncomingCall>;
}

interface IncomingCall {
  platform: PlatformId;
  callId: string;
  from: string; // platform user id or E.164 number; secret, hashed in logs
  fromName?: string;
  oneToOne: boolean; // true for DM huddles, 1:1 calls and summons by a human alone in a channel
  declineBy: string; // ISO 8601: after this the platform stops ringing
}

type AdapterEvent =
  | { type: 'state'; state: 'joining' | 'waiting_for_admission' | 'active' | 'reconnecting' }
  | { type: 'ended'; reason: SessionReason }
  | { type: 'participants'; participants: Speaker[] }
  | { type: 'speaker'; participantId: string; speaking: boolean; atMs: number }
  | { type: 'caption'; participantId?: string; displayName?: string; text: string; atMs: number }
  | { type: 'chat'; messageId: string; sender: Speaker; text: string; atMs: number }
  | {
      type: 'warning';
      code: 'captions_off' | 'step_slow' | 'popup_dismissed' | 'listen_only'; // listen_only: v1, the platform does not let the agent speak yet
      detail: string;
    };

interface AgentIdentity {
  displayName: string;
  account?: { platform: PlatformId; profileDir: string }; // credentials stay in the profile, never in events
}
```

`BotContext` gives the adapter, for `browser` attach, the browser page, the virtual microphone and camera and the remote-audio tap; for `api` attach, a media port (PCM out to the platform, PCM in per remote participant or mixed); and in both cases a clock and the loaded adapter pack. Adapters MUST emit `platform_ui_changed` with the failing step name, never a generic timeout, when an expected element is missing; `api` adapters map every documented platform error to a reason from §4.3 and never end with a generic timeout either.

### 4.5 Adapter pack (v1, decision 0010)

```ts
interface AdapterPack {
  platform: PlatformId;
  packVersion: string; // semver
  requiresAdapter: string; // semver range of adapter code
  selectors: Record<string, string>; // step name -> CSS or ARIA selector
  textPatterns: Record<string, Record<string, string>>; // step -> UI language -> pattern
  timeoutsMs: Record<string, number>;
  flags: Record<string, boolean>;
  signature: string; // detached signature over the canonical JSON of the other fields
}
```

Packs for `api` adapters (Discord, WhatsApp Business, Telegram) carry only `timeoutsMs` and `flags`; their `selectors` and `textPatterns` are empty. A protocol change in those platforms needs a release, not a pack (decision 0010).

## 5. Session lifecycle

```mermaid
stateDiagram-v2
  [*] --> requested
  requested --> joining: checks pass (scope, cap, duplicate, providers)
  requested --> failed: rejected
  joining --> waiting_for_admission: in lobby or waiting room
  joining --> active: admitted directly
  joining --> failed: link, sign-in, passcode or page error
  waiting_for_admission --> active: host admits
  waiting_for_admission --> failed: host denied or lobby timeout
  active --> reconnecting: network or page lost
  reconnecting --> active: rejoined within limit
  reconnecting --> failed: limit reached
  active --> leaving: leave request, alone timeout, harness gone, meeting ended
  active --> failed: removed by host or service error
  leaving --> left: platform confirms or 10 s elapse
  left --> [*]
  failed --> [*]
```

On entering `active` the session emits `admitted`, which triggers the AI disclosure (`VA-PRIV-01`) before the agent's first utterance when disclosure is on for the session (on by default; [analytics/privacy spec §5.1](analytics-metrics-privacy.md#51-ai-disclosure-setting-va-priv-01-q-9)). For v1 platforms: a Discord stage channel or a Telegram group call where the agent may not speak yet maps to `waiting_for_admission` (request to speak pending); an outgoing call that is ringing maps to `joining`.

## 6. Settings

| Key                                | Default  | Range                         | Req.    |
| :--------------------------------- | :------- | :---------------------------- | :------ |
| `join.lobbyTimeoutSec`             | 600      | 30 to 3600                    | JOIN-16 |
| `join.aloneTimeoutSec`             | 60       | 5 to 3600                     | JOIN-16 |
| `join.emptyStartTimeoutSec`        | 600      | 30 to 7200                    | JOIN-16 |
| `join.reconnectLimitSec`           | 60       | 0 to 600                      | JOIN-15 |
| `join.harnessGoneSec`              | 120      | 30 to 3600, or `off`          | JOIN-15 |
| `join.maxConcurrentSessions`       | 4        | 1 to 100                      | JOIN-19 |
| `join.whoMayAskToLeave`            | `anyone` | `anyone`, `operator`          | JOIN-17 |
| `schedule.leadTimeSec` (v1)        | 60       | 0 to 900                      | JOIN-13 |
| `join.inbound.enabled` (v1)        | `false`  | per agent and platform        | JOIN-07 |
| `join.direct.initialMode` (v1)     | `active` | `active`, `passive`, `silent` | JOIN-23 |
| `join.direct.aloneTimeoutSec` (v1) | 10       | 5 to 600                      | JOIN-23 |

`aloneTimeoutSec` is longer than Vibeconferencing's 10 s to tolerate someone dropping and rejoining; `lobbyTimeoutSec` is shorter than Vexa's 900 s ([Vexa inventory §2](../research/vexa-feature-inventory.md#2-meeting-platforms-and-bot-join-mechanics)). A direct conversation ends sooner (10 s, Vibeconferencing's value) because its one human leaving ends the conversation.

## 7. Requirements: MVP

### VA-JOIN-01 Join a Google Meet (MVP)

- **AC1** `join_call` / `POST /v1/sessions` with a Meet URL or bare meeting code (`abc-defg-hij`) creates a session; a malformed link fails with `link_invalid` before any browser starts.
- **AC2** For a meeting with a lobby, the session reaches `waiting_for_admission` within 20 s (p95) of the request on the reference hardware (voice spec §8), and `active` within 3 s of the host admitting it.
- **AC3** In `active`, the agent hears (voice spec `VA-VOICE-01` or `02`) and speaks through the virtual microphone; the scripted call (agent harness spec §13) passes against a real Meet in a nightly job when test accounts exist (`::warning::` otherwise) and against the test platform in CI.
- **AC4** Known interstitials (camera/mic permission prompts, "got it" pop-ups, the "review potential risks" admission path) are handled by the adapter; dismissing a pop-up emits a `popup_dismissed` warning in the session log.
- **AC5** When Meet turns captions off and captions are the hearing source, the adapter emits `captions_off` and re-enables them; the voice spec's stall detection covers the rest.

### VA-JOIN-15 Visible join lifecycle with typed failure reasons (MVP)

- **AC1** Every state change is stored in `Session.history` and published to the UI, the API, the listen loop (`session_state` event) and logs within 1 s.
- **AC2** Every `left` and `failed` session has exactly one `SessionReason` from §4.3; `unknown` is allowed only with a `detail` and is counted in metrics (`VA-OBS-06`).
- **AC3** Network or page loss in `active` enters `reconnecting`; the session returns to `active` if it rejoins within `join.reconnectLimitSec`, else fails with `network_lost`.
- **AC4** When the service stops cleanly, every session leaves the meeting and ends with `service_stopping`; after an unclean stop, sessions found in a non-terminal state at start-up are marked `failed` with `service_restarted` and their bot workers are killed. Sessions are not resumed in the MVP.
- **AC5** Harness gone (attached mode, agent harness spec `VA-AGENT-01.AC3`): when the agent's harness has made no call and holds no listen request for `join.harnessGoneSec`, the session shows a warning at half the limit and leaves with `harness_gone` at the limit. While waiting, the agent says nothing.
- **AC6** A bot worker crash fails only its own session, with `worker_crashed`.
- **AC7** Fault-injection tests on the test platform produce each reason in §4.3 that the test platform can simulate (all except `platform_refused`, `account_challenged` and `meeting_full`, which are covered by adapter unit tests).

### VA-JOIN-16 Auto-leave when alone and lobby timeout (MVP)

- **AC1** In `waiting_for_admission`, the session fails with `lobby_timeout` after `join.lobbyTimeoutSec`.
- **AC2** In `active`, when the session has seen at least one human and then no humans remain for `join.aloneTimeoutSec`, it leaves with `alone_timeout`. Other agents do not count as humans.
- **AC3** When no human has been present since admission for `join.emptyStartTimeoutSec`, the session leaves with `empty_start_timeout` (covers an agent that joins first).
- **AC4** A human joining before a timer expires cancels it.

### VA-JOIN-17 Leave on request (MVP)

- **AC1** Leave from the UI, the API, the agent's `leave_call` tool, or a participant's spoken or written request relayed by the agent ends the session with `left_by_request` and `by` set accordingly, reaching `left` within 10 s.
- **AC2** A participant request is acted on by the agent through `leave_call`; VoxAgent does not parse "leave" from speech itself. With `join.whoMayAskToLeave = operator`, the `leave` scope's approval flow applies to agent-initiated leaves (agent harness spec §7).
- **AC3** If the agent is speaking, playout stops and the session leaves without waiting for the utterance; the utterance returns `failed` with `session_ended`.
- **AC4** Leaving is always allowed for the operator, whatever the agent's scopes.

### VA-JOIN-18 Per-agent identity (MVP)

- **AC1** `displayName` is a per-agent setting and is what the platform shows; Meet guest joins use it as the guest name.
- **AC2** An agent may have one platform account per platform; its credentials live only in that agent's browser profile on the operator's deployment and are never returned by any API (agent harness spec §9.3).
- **AC3** Two sessions never use the same signed-in profile at the same time; a second session for an agent whose profile is in use fails with `conflict` before starting a browser, unless it is the duplicate case (`VA-JOIN-19`, v1).
- **AC4** Sign-in is done by the operator interactively in the agent's browser profile from the UI; VoxAgent never stores the account password itself.
- **AC5** Signed-out and challenged accounts fail with `account_signed_out` or `account_challenged`.

## 8. Test platform

Every spec's end-to-end tests run against `test`, a platform served by the test suite on localhost:

- A small web meeting room using WebRTC between local peers, with join, lobby (host admit/deny), participants, chat, captions (from scripted text), speaker signals, screen share and removal.
- A configurable platform-applied participant label (like Teams' "Unverified"), so tests can check VoxAgent never hides one (`VA-PRIV-01.AC12`).
- Scripted humans: pre-recorded audio clips and chat messages on a timeline, plus fault injection (drop network, change the page so a selector disappears, end the meeting).
- It runs headless in CI, has no external dependencies and makes no network calls outside localhost.
- The `test` adapter implements the full `PlatformAdapter` contract, so the same session code runs against it and against real platforms.

### 8.1 Profiles for the v1 platforms

The v1 platforms behave differently from a meeting room, so the test platform gains profiles, chosen by the test URL (`?profile=<name>`). The `test` adapter declares the capabilities of the profile it runs, so capability-dependent code (captions or STT, chat, listen-only) is exercised. All profiles keep the rules above (localhost only, headless, scripted humans, fault injection).

| Profile            | Simulates                                                                                                                                                                                                                                                                                                                                                                                                       | Attach    | Used by          |
| :----------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :-------- | :--------------- |
| `meeting`          | The room above (default).                                                                                                                                                                                                                                                                                                                                                                                       | `browser` | MVP, Zoom, Teams |
| `workspace-huddle` | Membership: only member accounts may join, others get a refusal message. A participant cap (set to 2 to mimic Slack's free plan). Captions in one language only. A thread chat. A "start call" in a 1:1 space and an incoming ring.                                                                                                                                                                             | `browser` | VA-JOIN-05, 23   |
| `voice-channel`    | A persistent channel with no lobby and no end; a permission set per bot (view, connect, speak, request to speak) with each one removable; one audio stream and speaking events per participant; a stage mode where speaking needs a moderator invite; a "summon" command; a required-encryption switch that refuses a client without the E2EE flag. Served over a localhost WebSocket and UDP pair, no browser. | `api`     | VA-JOIN-09, 23   |
| `call`             | A 1:1 call in both directions: an incoming ring with caller id (accept, decline, missed), an outgoing ring that is answered, declined or rings out, a call-permission grant or refusal, and hang-up by either side.                                                                                                                                                                                             | `api`     | VA-JOIN-07, 23   |
| `group-call`       | A group call joined by invite link (with and without an approval waiting room), a listen-only join until a moderator unmutes, a raise-hand request, and a broadcast mode where the agent can only listen.                                                                                                                                                                                                       | both      | VA-JOIN-06, 22   |

Each profile can add a second scripted human at a set time, which turns a direct conversation into a meeting (§10.2), and can replace the scripted humans with a single one for direct-conversation tests.

## 9. Assumptions on open questions

| Q    | Assumption in this spec                                                                                                                                                                                                                               |
| :--- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Q-8  | Answered 2026-11-28: Meet first; then Zoom, Teams; then Slack, Discord; then WhatsApp, Telegram; phone, Jitsi and SIP later. Steps 2 to 4 are v1 and step 5 is later (§1.1, decision 0016).                                                           |
| Q-9  | Answered 2026-11-28: the disclosure is on by default and the operator may turn it off; direct conversations use the same switch (§10.2).                                                                                                              |
| Q-17 | Answered 2026-11-28: the host machine's microphone is out of scope for v1 (meeting audio only), but a direct conversation with the agent is in scope from the Slack and Discord step. Read here as §10.2 (VA-JOIN-23).                                |
| Q-18 | VoxAgent runs its own browser bot; it does not integrate Vexa. Where §3 rule 1 allows `api` attach, VoxAgent runs its own API client, still with no meeting-bot vendor.                                                                               |
| Q-20 | Adapter pack updates (v1) are network egress and are off in zero-egress deployments, like model downloads.                                                                                                                                            |
| Q-31 | Nightly real-platform runs need test accounts per platform; without them the job skips with `::warning::` and CI relies on the test platform profiles (§8.1).                                                                                         |
| Q-62 | WhatsApp and Telegram adapters are specified for v1 but refuse to start until the operator acknowledges the platform's terms notice for that agent (`terms_not_acknowledged`); Slack's position on automated user accounts is recorded as unverified. |

## 10. Requirements: v1

### VA-JOIN-02 Zoom join, VA-JOIN-03 Microsoft Teams join (v1)

Step 2 of §1.1.

- **AC1** Each platform has an adapter implementing §4.4 with its capabilities declared truthfully; the session code is unchanged.
- **AC2** Zoom: meeting number and passcode from the URL or `passcode`; waiting room maps to `waiting_for_admission`; web-client refusals fail with `platform_refused` and the platform's message.
- **AC3** Teams: passcode, lobby, and government and DoD hosts (by URL host); organisation policies that block anonymous joins fail with `signin_required` or `platform_refused`.
- **AC4** Withdrawn: Jitsi moved to later by Q-8 (§11.1). The number is kept so AC references stay stable.
- **AC5** The nightly real-platform suite runs the scripted call per platform when test accounts exist.

### 10.1 Slack and Discord (step 3)

#### VA-JOIN-05 Slack huddle join (v1)

| Aspect         | Specification                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| :------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Attach mode    | `browser`: the agent's own Slack account, signed in to the Slack web client in the agent's browser profile. Slack supports huddles in Chrome and Firefox as well as its apps ([S2]).                                                                                                                                                                                                                                                                           |
| Why not an app | Slack's Calls API only registers calls that an app hosts elsewhere: "Slack doesn't make the call" ([S1]). No Slack document found describes an app or bot joining a huddle or receiving its audio (absence, so unverified).                                                                                                                                                                                                                                    |
| Identity       | A member or guest account that a workspace admin creates for the agent (`VA-JOIN-18`). VoxAgent never creates Slack accounts; Slack's platform guidelines forbid apps that "create accounts with automation" without prior written approval ([S3]).                                                                                                                                                                                                            |
| Meeting ref    | A copied huddle link (every huddle has one, "Copy huddle link", [S2]) or a channel or DM link plus an explicit "join huddle" request. `meetingKey` is `slack:<workspace id>/<conversation id>`. Exact link URL forms: unverified.                                                                                                                                                                                                                              |
| Capabilities   | `captions: true` (Slack live captions, English only, not saved, [S2]); `speakerSignals: true` (unverified until the spike reads them from the web client); `chat: { read: true, send: true }` (the huddle thread, [S2]); `screenShare: true` (up to two people share at once, [S2]); `camera: true`; `createMeeting: true` (start a huddle in a channel or DM, [S2]); `guestJoin: false`; `inbound: true` (DM huddle ring, §10.2); `directConversation: true`. |
| Limits         | Free plan: at most two participants per huddle. Paid plans: up to 50, video for 25 at a time ([S2]). Non-members invited to a huddle can join but cannot see the conversation ([S2]).                                                                                                                                                                                                                                                                          |
| Platform terms | Slack's API terms forbid using API data to train a large language model for apps offered outside the organisation ([S4]); this adapter uses no Slack API, and VoxAgent never trains models. Whether Slack's terms allow an AI agent to operate a user account in the web client was not found in Slack's published policies ([S3], [S5]): unverified, stated as such on the platform terms page (`VA-DOCS-09`, Q-62).                                          |

- **AC1** A huddle link, or a channel or DM link with a join request, creates a session; the adapter joins the huddle as the agent's signed-in account. Without a signed-in account it fails with `signin_required` before joining.
- **AC2** An account that is neither a member of the conversation nor invited fails with `platform_refused` carrying Slack's message; a huddle at the plan's participant limit fails with `meeting_full`.
- **AC3** Hearing uses Slack's captions when they are on and the session language is English; otherwise VoxAgent's own STT (`VA-VOICE-02`). When captions stop while they are the hearing source, the adapter emits `captions_off` and turns them back on.
- **AC4** The huddle thread is read and written through `chat` events and `sendChat`; the AI disclosure is posted there (`VA-PRIV-01`).
- **AC5** When the huddle ends for everyone, the session leaves with `meeting_ended`.
- **AC6** "Call now" (`VA-JOIN-11`) starts a huddle in a channel or DM the operator picks from those the agent's account belongs to and returns the huddle link.
- **AC7** CI covers AC1 to AC6 on the `workspace-huddle` profile (§8.1); the nightly job runs the scripted call against a real test workspace when one exists (Q-31), else `::warning::`.

#### VA-JOIN-09 Discord voice channel join (v1)

| Aspect          | Specification                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| :-------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Attach mode     | `api`: one Discord bot application per agent, connected through the Gateway and the voice gateway, version 8 ([D1]).                                                                                                                                                                                                                                                                                                                                                                                                        |
| Why not browser | Discord forbids automating user accounts: "Do not use self-bots or user-bots. Each account must be associated with a human, not a bot." ([D2]).                                                                                                                                                                                                                                                                                                                                                                             |
| Install         | A server admin installs the bot (OAuth2) with `VIEW_CHANNEL`, `CONNECT` and `SPEAK`, plus `REQUEST_TO_SPEAK` for stage channels ([D3]). Gateway intent `GUILD_VOICE_STATES` (`1 << 7`) delivers voice state updates; reading text chat needs the privileged `MESSAGE_CONTENT` intent (`1 << 15`) ([D4]).                                                                                                                                                                                                                    |
| Meeting ref     | `https://discord.com/channels/<guild id>/<channel id>` for a voice or stage channel; `meetingKey` is `discord:<guild id>/<channel id>`. Join is Gateway opcode 4 (Update Voice State); the client waits for both Voice State Update and Voice Server Update ([D1]). Opcode 4 requires a `guild_id` ([D5]), so a bot joins server channels only, not DM or group DM calls (inference from the contract; no Discord statement found).                                                                                         |
| Media           | Opus, two channels, 48 kHz ([D1]). Transport encryption: `aead_aes256_gcm_rtpsize` preferred, `aead_xchacha20_poly1305_rtpsize` required ([D1]). DAVE end-to-end encryption is required: Discord supports only E2EE calls from 1 March 2026 ([D1], [D6]); stage channels are excluded ([D7]). The client must send opcode 5 Speaking before any audio ([D1]). Discord documents received voice packets and SSRC-to-user mapping ([D1]) but does not state that receiving audio is supported: a risk the first spike checks. |
| Capabilities    | `captions: false`; `speakerSignals: true` (one stream per participant and Speaking events); `chat: { read: true, send: true }` (the channel's text chat, needs `MESSAGE_CONTENT`; unverified until the spike); `screenShare: false`; `camera: false`; `createMeeting: false` (channels persist; nothing to create); `guestJoin: false`; `inbound: true` (summon, §10.2); `directConversation: true`.                                                                                                                        |
| Limits          | Opcode 4 is keyed by server, so one bot user holds at most one voice connection per server: an agent is in at most one channel per server (§3 rule 3).                                                                                                                                                                                                                                                                                                                                                                      |
| Platform terms  | Discord's Developer Policy (version effective 1 October 2022, [D8]) asks apps to "obtain consent before initiating processes on a user or server's behalf" and to use API data only for the stated functionality. The current version (effective 8 July 2024) could not be retrieved: whether it adds rules on voice processing or AI is unverified (Q-62).                                                                                                                                                                 |

- **AC1** A voice channel link creates a session; the adapter joins through opcode 4, completes the voice gateway handshake and the DAVE session, and reaches `active` within 10 s (p95) on the `voice-channel` profile.
- **AC2** Before connecting, the adapter checks the bot's permissions on the channel; a missing `VIEW_CHANNEL`, `CONNECT` or `SPEAK` fails with `permission_missing` naming it. A bot that is not in the server fails with `platform_refused` ("bot not installed in this server").
- **AC3** The adapter supports DAVE and both required transport modes; a voice server that closes the connection fails the session with `platform_refused` carrying the close code, never a timeout.
- **AC4** Hearing is VoxAgent's own STT on each participant's stream; `speaker` events come from Speaking payloads and the SSRC mapping, so attribution needs no diarization (`VA-VOICE-05`).
- **AC5** The adapter sends opcode 5 before the first audio and plays Opus at 48 kHz stereo; barge-in (voice spec) stops sending within the voice spec's budget.
- **AC6** In a stage channel the agent joins as a listener, requests to speak, emits `listen_only`, and stays in `waiting_for_admission` until a moderator lets it speak; `join.lobbyTimeoutSec` applies.
- **AC7** Channels do not end: the alone and empty-start timers (`VA-JOIN-16`) are the automatic leaves; a deleted channel ends the session with `meeting_ended`.
- **AC8** The bot token is a per-agent secret, never returned by any API; the bot's name is the agent's `displayName` (`VA-JOIN-18`).
- **AC9** CI covers AC1 to AC7 on the `voice-channel` profile; the nightly job runs the scripted call in a real test server when a bot token secret exists (Q-31), else `::warning::`.

### 10.2 Direct conversations (step 3, Q-17)

#### VA-JOIN-23 Direct conversation with the agent on Slack and Discord (v1)

A direct conversation is a session with one human and the agent, started in a place the platform provides for calls, not a meeting. It is how a person talks to their agent by voice without scheduling a meeting. Q-17 keeps the host machine's microphone out of scope: the audio comes from the platform, as in any session.

| Platform | How it starts                                                                                                                                                                                                                                                                                                              | Source     |
| :------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :--------- |
| Slack    | The person starts a huddle in their DM with the agent's account (huddles start "in any channel or direct message", [S2]), or the operator asks the agent to start one in that DM. The adapter sees the ring in the signed-in web client (`listenInbound`); how the ring appears in the page is unverified until the spike. | [S2]       |
| Discord  | A bot cannot join a DM call (§10.1). The person, alone in a voice channel, summons the agent with a slash command (`/voxagent join`) or from the VoxAgent UI; the bot joins that channel. The summon command is VoxAgent's design, not a Discord feature.                                                                  | [D1], [D5] |

- **AC1** A session is `kind: 'direct'` when it starts from a 1:1 Slack DM huddle or from a Discord summon by a human who is the only human in the channel; every other session is `kind: 'meeting'`.
- **AC2** Inbound starts (a DM huddle ring, a summon) need `join.inbound.enabled` for that agent and platform and a caller on the agent's allowlist (`VA-PRIV-07`); others are ignored (Slack) or answered with an ephemeral refusal (Discord), and logged with a hashed caller id only.
- **AC3** A direct conversation starts in `join.direct.initialMode` (default `active`: every human turn is for the agent) instead of the agent's `defaultMode` (`VA-PART-01`); everything else in the participation spec applies unchanged.
- **AC4** The AI disclosure (`VA-PRIV-01`) is given on admission as in a meeting; turning it off follows the same setting and confirmation (Q-9, [analytics/privacy spec §5.1](analytics-metrics-privacy.md#51-ai-disclosure-setting-va-priv-01-q-9)). There is no separate direct-conversation switch.
- **AC5** When a second human joins, the session becomes `kind: 'meeting'` (logged and shown in the UI), the mode changes to the agent's `defaultMode`, and, when disclosure is on for the session, the newcomer gets the disclosure in chat and by voice, whatever `repeatForLateJoiners` says. It does not switch back.
- **AC6** When the one human leaves, the session leaves after `join.direct.aloneTimeoutSec` with `alone_timeout`.
- **AC7** CI covers AC1 to AC6 with a single scripted human on the `workspace-huddle` and `voice-channel` profiles, including the second-human switch and an unlisted caller.

### 10.3 WhatsApp and Telegram (step 4)

These adapters run under platform terms that may not allow an AI agent at all (Q-62). Each one refuses to start until the operator has read and acknowledged that platform's section of the platform terms page (`VA-DOCS-09`) for that agent; otherwise the session fails with `terms_not_acknowledged`.

#### VA-JOIN-06 WhatsApp call-link and group call join (v1)

| Aspect         | Specification                                                                                                                                                                                                                                                                                            |
| :------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Attach mode    | `browser`: WhatsApp Web with the agent's own WhatsApp account (its own phone number), linked by the operator from a phone.                                                                                                                                                                               |
| Source         | WhatsApp Web makes and receives one-to-one and group calls since 28 July 2026, with a waiting room for links that require approval ([W1]). Whether a call link opens a call in WhatsApp Web is not stated ([W1]): unverified until the spike.                                                            |
| Meeting ref    | A WhatsApp call link; `meetingKey` is `whatsapp:<link token>`. Link URL form: unverified.                                                                                                                                                                                                                |
| Capabilities   | `captions: false`; `speakerSignals: false` (unverified, declared false until the spike); `chat: { read: false, send: false }`; `screenShare: false`; `camera: false`; `createMeeting: false`; `guestJoin: false`; `inbound: false` (inbound calls use `whatsapp_business`); `directConversation: false`. |
| Platform terms | WhatsApp's Terms of Service prohibit "any non-personal use of our Services unless otherwise authorized" and access "through automated or other means" that is not authorised; WhatsApp may disable such accounts ([W2]). An agent-operated account is likely outside these terms (Q-62).                 |

- **AC1** Without the operator's terms acknowledgement for this agent, the session fails with `terms_not_acknowledged` before any browser starts.
- **AC2** A call link creates a session; a link that requires approval maps the waiting room to `waiting_for_admission` and `join.lobbyTimeoutSec` applies.
- **AC3** A linked device that WhatsApp has logged out fails with `account_signed_out`; a disabled account fails with `platform_refused` with WhatsApp's message.
- **AC4** Hearing is VoxAgent's own STT (`VA-VOICE-02`).
- **AC5** CI covers AC1 to AC4 on the `group-call` profile; there is no nightly real-WhatsApp job unless the owner provides an account for it (Q-31, Q-62).

#### VA-JOIN-07 Answer inbound WhatsApp and Telegram calls from an allowlist (v1)

| Aspect         | WhatsApp (`whatsapp_business`)                                                                                                                                                                                                                                                                                                                                     | Telegram (`telegram`)                                                                                                                                                                                                                                                                                           |
| :------------- | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Attach mode    | `api`: WhatsApp Business Platform (Cloud API) calling. Signalling by Graph API and webhooks, media over WebRTC (ICE, DTLS, SRTP), Opus by default; SIP signalling is optional ([W3]).                                                                                                                                                                              | `api`: the agent's Telegram user account over MTProto (see VA-JOIN-22).                                                                                                                                                                                                                                         |
| Prerequisites  | A Cloud API business number (not the WhatsApp Business app), messaging permission, a daily messaging limit of at least 2,000 unique recipients (not for test numbers), and an app subscribed to the `calls` webhook field ([W3]). Webhooks need a public HTTPS endpoint, so the deployment must accept inbound traffic from Meta.                                  | An `api_id` registered by the operator (Telegram API terms §2.1, [T4]).                                                                                                                                                                                                                                         |
| Call flow      | User-initiated calls arrive by webhook ([W3]). Business-initiated calls need the user's call permission (production limit: one permission request per day and two per week per business-user pair) and are not offered for business numbers in the US, Canada, Egypt, Vietnam and Nigeria ([W3]); VoxAgent does not place them.                                    | The caller's `phone.requestCall` reaches the agent as an update; the agent accepts with `phone.acceptCall` and verifies the key fingerprint; calls are end-to-end encrypted ([T1]).                                                                                                                             |
| Platform terms | Meta's WhatsApp Business Platform terms §4.7 strictly prohibit "AI Providers" (large language models, generative AI, general-purpose assistants) from using the platform when that technology is the primary functionality, as Meta decides ([W4]). A business's own support line using an agent may be allowed; a general-purpose assistant likely is not (Q-62). | Telegram API terms: users must know the app uses the Telegram API (§2.2), no actions for the user without their knowledge and consent (§1.4), and §1.5 prohibits using data from Telegram to develop or deploy AI or machine learning ([T4]). Transcribing calls for an AI agent may conflict with §1.5 (Q-62). |

- **AC1** With `join.inbound.enabled` for the agent and platform, the adapter's `listenInbound` yields incoming calls; a caller on the agent's allowlist (`VA-PRIV-07`) is answered and starts a session with `requestedBy.kind = 'caller'`; other callers are declined (Telegram `phone.discardCall`, WhatsApp reject) and logged with a hashed caller id only.
- **AC2** With an empty allowlist, or without the terms acknowledgement, no call is answered.
- **AC3** On answer the disclosure is spoken before anything else (`VA-PRIV-01`); the caller hanging up ends the session with `meeting_ended`.
- **AC4** WhatsApp: the webhook endpoint verifies every request's signature with the app secret and drops unsigned or invalid ones (Meta's webhook signing; not re-checked against current Meta docs: unverified detail). In zero-egress mode WhatsApp inbound is unavailable and the UI says why.
- **AC5** Telegram: a call whose key fingerprint does not match is discarded and the session fails with `platform_refused`.
- **AC6** CI covers AC1 to AC5 on the `call` profile, including unlisted callers, a missed ring and a caller hang-up.

#### VA-JOIN-22 Telegram group call join (v1)

| Aspect         | Specification                                                                                                                                                                                                                                                                                                                   |
| :------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Attach mode    | `api`: the agent's own Telegram user account over MTProto. Bots cannot: `phone.requestCall` and `phone.joinGroupCall` say "Only users can use this method" ([T2], [T3]). Media uses Telegram's tgcalls ([T1]); how the bot worker binds to it is a spike (no TypeScript implementation verified).                               |
| Call types     | Video chats and livestreams belong to a group or channel; conference calls stand alone, are end-to-end encrypted "with a blockchain" and must be joined as the account itself ([T5]). Raise hand exists in video chats only; RTMP livestream participants only listen ([T5]).                                                   |
| Meeting ref    | An invite link: for public groups and channels from `phone.exportGroupCallInvite`, optionally with an `invite_hash` that allows speaking; a conference's `invite_link` ([T5]). Private groups cannot export call links ([T5]). `meetingKey` is `telegram:<group call id>`. URL forms: unverified.                               |
| Capabilities   | `captions: false`; `speakerSignals: true` (unverified until the spike); `chat: { read: false, send: false }` (conference messages must be end-to-end encrypted, [T5]; not built); `screenShare: false`; `camera: false`; `createMeeting: false`; `guestJoin: false`; `inbound: true` (VA-JOIN-07); `directConversation: false`. |
| Platform terms | As in VA-JOIN-07 ([T4]).                                                                                                                                                                                                                                                                                                        |

- **AC1** Without the terms acknowledgement for this agent, the session fails with `terms_not_acknowledged` before connecting.
- **AC2** An invite link creates a session joined with `phone.joinGroupCall` as the account itself; for conferences the adapter builds the join block and retries on `CONF_WRITE_CHAIN_INVALID` ([T5]).
- **AC3** When the agent may not unmute itself, the session is in `waiting_for_admission` with `listen_only`; in a video chat it raises its hand; it becomes `active` when a moderator lets it speak, and `join.lobbyTimeoutSec` applies.
- **AC4** In an RTMP livestream the session stays listen-only for its whole life, and `speak` returns `denied` (participation spec).
- **AC5** Documented errors map to reasons: `GROUPCALL_INVALID` to `link_invalid`, `CHAT_ADMIN_REQUIRED` to `permission_missing`, `GROUPCALL_FORBIDDEN` and `CHAT_WRITE_FORBIDDEN` to `platform_refused` ([T3]).
- **AC6** The account's MTProto session lives in the agent's profile directory and is never returned; sign-in (code, 2FA) is done by the operator in the UI; a revoked session fails with `account_signed_out`.
- **AC7** CI covers AC1 to AC5 on the `group-call` profile.

### VA-JOIN-11 Create a new meeting and join it (v1)

- **AC1** For adapters with `createMeeting`, "call now" creates a meeting with the agent's account, joins it, and returns the shareable link within 30 s.
- **AC2** No VoxAgent-run service is contacted (`VA-DEPLOY-16`); a network trace of the test shows only the platform's hosts.
- **AC3** An account without permission fails with `platform_refused`.

### VA-JOIN-12 Find the meeting link from the active browser tab (v1)

- **AC1** Native desktop only, and only when the UI and the service run on the same machine; otherwise the option is hidden.
- **AC2** Only on an explicit join request without a link; tab URLs are read once, filtered by every adapter's `parse`, and discarded.
- **AC3** One match joins it; several ask the operator to choose; none asks for a link.
- **AC4** Supported browsers are listed in the platform guide; reading tabs requires the OS permission the browser needs, requested on first use.

### VA-JOIN-13 Scheduled joins and calendar feeds (v1)

- **AC1** An operator can schedule a join (agent, meeting, time) or add ICS feed URLs per agent (up to 10). Feed URLs are secrets.
- **AC2** Feeds are polled every 5 minutes; events with a meeting link that any adapter parses become scheduled joins; events without one are listed as skipped.
- **AC3** Each scheduled join starts a normal session `schedule.leadTimeSec` before the start, with `requestedBy.kind = schedule`.
- **AC4** Cancelled events remove the scheduled join; moved events move it; overlapping events for one agent start both only if the concurrency cap allows, otherwise the later one is skipped with a reason shown in the UI.
- **AC5** If the service was off at the start time, a join is still attempted when it comes back, until the event's end.
- **AC6** Only start, end, title and meeting link are stored from each event.

### VA-JOIN-19 Concurrency cap and duplicate guard (v1)

- **AC1** A join for an agent that already has a non-terminal session with the same `meetingKey` returns that session instead of creating one (also through different URL forms).
- **AC2** A join beyond `join.maxConcurrentSessions` fails with `cap_exceeded`.

### VA-JOIN-20 Platform adapters updatable without a full release (v1)

- **AC1** Adapter packs (§4.5) are validated (schema, signature, `requiresAdapter`) before use; an invalid pack is rejected and the previous pack stays active.
- **AC2** The UI shows the adapter and pack version per platform and per session; the operator can pin, roll back, turn automatic updates off, or import a pack file.
- **AC3** In zero-egress mode no update check is made (`VA-DEPLOY-15`).
- **AC4** A pack update applies to new sessions only.

## 11. Later (not specified)

| ID         | Feature            | Prerequisite                                                         |
| :--------- | :----------------- | :------------------------------------------------------------------- |
| VA-JOIN-04 | Jitsi Meet join    | Step 5 of Q-8 (§11.1).                                               |
| VA-JOIN-08 | Phone number       | Step 5 of Q-8; telephony provider choice; allowlists (`VA-PRIV-07`). |
| VA-JOIN-21 | SIP join and calls | Step 5 of Q-8 (§11.1).                                               |
| VA-JOIN-10 | FaceTime links     | Spike.                                                               |
| VA-JOIN-14 | Calendar OAuth     | `VA-JOIN-13` shipped.                                                |

### 11.1 Design note: Jitsi, phone and SIP

These are step 5 of Q-8 and get acceptance criteria when they are scheduled. The contract above already accommodates them:

- **Jitsi (`VA-JOIN-04`)** is a `browser` adapter like Meet: it fits §4.4 unchanged and takes an adapter pack (decision 0010) for its selectors. The earlier draft criteria carry over: public and self-hosted servers, room passwords, and self-signed certificates accepted only for hosts the operator lists. With local STT and TTS it is the one platform where a whole call can run with zero third-party egress (`VA-DEPLOY-15`).
- **SIP (`VA-JOIN-21`) and phone (`VA-JOIN-08`)** use the `telephony` attach mode: a SIP user agent in the bot worker, no page. `BotContext` gives it the same media port as `api` adapters (RTP with G.711 or Opus in and out). A meeting reference is a `sip:` URI or a `tel:` number plus an optional keypad (DTMF) sequence for a conference bridge's PIN, stored as a secret like `passcode`. Phone numbers reach the SIP user agent through a SIP trunk from a telephony provider the operator chooses, so no VoxAgent-run service is involved (`VA-DEPLOY-16`). Ringing maps to `joining`, an unanswered call to `call_not_answered`, a rejected PIN to `passcode_invalid`; inbound calls use `listenInbound` with the allowlist and keypad passcode of `VA-PRIV-07`. Audio is one mixed stream, so `speakerSignals` is false and speaker attribution relies on diarization (voice spec).
- **Adapter packs for telephony** carry no selectors; per-bridge prompt timings and keypad delays fit `timeoutsMs` and `flags`. Dial plans and numbers are operator settings, never pack data, because packs are public and signed by the project.
- **Test platform**: a `telephony` profile with a local SIP user agent and a scripted IVR is added in the same PR as the first telephony adapter (validation first).

## 12. Traceability

| ID         | Tier  | Sections                  |
| :--------- | :---- | :------------------------ |
| VA-JOIN-01 | MVP   | §3, §4.4, §7              |
| VA-JOIN-02 | v1    | §1.1, §10                 |
| VA-JOIN-03 | v1    | §1.1, §10                 |
| VA-JOIN-04 | later | §1.1, §11, §11.1          |
| VA-JOIN-05 | v1    | §1.1, §8.1, §10.1         |
| VA-JOIN-06 | v1    | §1.1, §8.1, §10.3         |
| VA-JOIN-07 | v1    | §4.4, §6, §8.1, §10.3     |
| VA-JOIN-08 | later | §1.1, §11, §11.1          |
| VA-JOIN-09 | v1    | §1.1, §8.1, §10.1         |
| VA-JOIN-10 | later | §11                       |
| VA-JOIN-11 | v1    | §10                       |
| VA-JOIN-12 | v1    | §10                       |
| VA-JOIN-13 | v1    | §6, §10                   |
| VA-JOIN-14 | later | §11                       |
| VA-JOIN-15 | MVP   | §4.2, §4.3, §5, §7        |
| VA-JOIN-16 | MVP   | §6, §7                    |
| VA-JOIN-17 | MVP   | §7                        |
| VA-JOIN-18 | MVP   | §3, §4.4, §7              |
| VA-JOIN-19 | v1    | §4.1, §10                 |
| VA-JOIN-20 | v1    | §4.5, §10                 |
| VA-JOIN-21 | later | §1.1, §11, §11.1          |
| VA-JOIN-22 | v1    | §1.1, §8.1, §10.3         |
| VA-JOIN-23 | v1    | §2, §4.2, §6, §8.1, §10.2 |

## 13. Sources

Primary sources for §10, read on 2026-11-28. Anything these do not state is marked unverified where it is used.

- [S1] Slack, [Using the Calls API](https://docs.slack.dev/apis/web-api/using-the-calls-api)
- [S2] Slack Help Center, [Use huddles in Slack](https://slack.com/help/articles/4402059015315-Use-huddles-in-Slack)
- [S3] Slack Help Center, [Slack platform usage guidelines](https://slack.com/help/articles/15011454176915-Slack-platform-usage-guidelines)
- [S4] Slack, [API Terms of Service](https://slack.com/terms-of-service/api) (effective 10 October 2025)
- [S5] Slack, [Acceptable Use Policy](https://slack.com/acceptable-use-policy) (last updated 8 July 2025)
- [D1] Discord Developer Docs, [Voice connections](https://docs.discord.com/developers/topics/voice-connections)
- [D2] Discord, [Community Guidelines](https://discord.com/guidelines)
- [D3] Discord Developer Docs, [Permissions](https://docs.discord.com/developers/topics/permissions)
- [D4] Discord Developer Docs, [Gateway](https://docs.discord.com/developers/events/gateway) (intents)
- [D5] Discord Developer Docs, [Gateway events](https://docs.discord.com/developers/events/gateway-events) (Update Voice State)
- [D6] Discord Developer Docs, [Change log](https://docs.discord.com/developers/change-log?topic=Voice) (2 September 2025: E2EE only from 1 March 2026)
- [D7] Discord blog, [Every voice and video call on Discord is now end-to-end encrypted](https://discord.com/blog/every-voice-and-video-call-on-discord-is-now-end-to-end-encrypted)
- [D8] Discord, [Developer Policy, 2022 version](https://raw.githubusercontent.com/discord/discord-api-docs/48d3c2d324796d8236355262ace3b22c1d29acb0/docs/policies_and_agreements/Developer_Policy.md) (the current [Developer Policy](https://support-dev.discord.com/hc/articles/8563934450327) refused automated access)
- [W1] WhatsApp blog, [Introducing web calling on WhatsApp](https://blog.whatsapp.com/introducing-web-calling-on-whatsapp-plus-more-new-updates?lang=en) (28 July 2026)
- [W2] WhatsApp, [Terms of Service](https://www.whatsapp.com/legal/terms-of-service)
- [W3] Meta for Developers, [WhatsApp Cloud API calling](https://developers.facebook.com/docs/whatsapp/cloud-api/calling)
- [W4] Meta, [Terms for WhatsApp Business Platform](https://www.facebook.com/legal/Meta-Terms-for-WhatsApp-Business-Platform) §4.7 (last modified 23 September 2026)
- [T1] Telegram, [End-to-end encrypted calls](https://core.telegram.org/api/calls)
- [T2] Telegram, [phone.requestCall](https://core.telegram.org/method/phone.requestCall)
- [T3] Telegram, [phone.joinGroupCall](https://core.telegram.org/method/phone.joinGroupCall)
- [T4] Telegram, [API Terms of Service](https://core.telegram.org/api/terms)
- [T5] Telegram, [Group calls](https://core.telegram.org/api/group-calls)
