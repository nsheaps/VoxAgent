# Spec: meeting join and platforms

- Status: draft
- Area: `VA-JOIN` ([feature doc](../product/features/meeting-join-and-platforms.md), [matrix](../product/feature-matrix.md#join-meeting-join-and-platforms))
- Related decisions: [0004 backend runtime](../decisions/0004-backend-runtime.md) (browser bots as worker processes), [0010 platform adapter packs](../decisions/0010-platform-adapter-packs.md) (both `proposed`)
- Depends on: [voice pipeline spec](voice-pipeline.md), [agent harness and tools spec](agent-harness-and-tools.md)
- Owner questions this spec depends on: Q-8, Q-18, Q-20 (see [Assumptions](#9-assumptions-on-open-questions))

How an agent gets into a meeting, stays there, and leaves: the session lifecycle, failure reasons, the bot worker, the platform adapter contract, timers, identity, scheduling and the duplicate guard.

## 1. Scope

In scope: sessions and their lifecycle, platform adapters (Meet in MVP; Zoom, Teams and Jitsi in v1), the test platform used by every other spec's verification, identity and accounts, auto-leave, leave on request, "call now", tab discovery, scheduled joins, the concurrency cap, and adapter updates.

Out of scope: what happens inside the call (voice pipeline and participation specs), the AI disclosure text (analytics/privacy spec, triggered here on admission), and how the service is deployed (deployment spec).

## 2. Terms

| Term         | Meaning                                                                                                 |
| :----------- | :------------------------------------------------------------------------------------------------------ |
| Session      | One agent in one meeting, from "join requested" to `left` or `failed`.                                  |
| Bot worker   | The process that runs a session's browser and media I/O (decision 0004). One per session.               |
| Adapter      | The platform-specific code that drives the platform's web client inside the bot worker.                 |
| Adapter pack | Signed, versioned data (selectors, text patterns, timeouts) that an adapter loads (decision 0010, v1).  |
| Meeting key  | A canonical identifier of a meeting, used for the duplicate guard: platform plus normalised meeting id. |
| Human        | A participant that is not a known agent (VoxAgent agent or a bot the adapter recognises).               |

## 3. Architecture

```mermaid
flowchart LR
  req["Join request (UI, API, MCP, schedule)"] --> sm["Session manager"]
  sm --> gate["Checks: scope, cap, duplicate, providers"]
  gate --> worker["Bot worker (one per session)"]
  subgraph worker_box["Bot worker"]
    br["Isolated browser context and agent profile"]
    ad["Platform adapter (meet, zoom, teams, jitsi, test)"]
    io["Virtual mic, audio capture, captions, chat, speaker signals"]
  end
  worker --> br
  br --> ad
  ad --> io
  io <--> voice["Voice pipeline"]
  ad -- "AdapterEvent" --> sm
  sm -- "SessionEvent" --> out["UI, listen loop, logs, metrics"]
  packs[("Adapter packs, versioned and signed (v1)")] -.-> ad
```

Rules:

1. **Join as an ordinary participant** through the platform's web client in a browser controlled by VoxAgent (Q-18: own bot). No host-side plugin and no meeting-bot vendor.
2. **One bot worker per session**, with its own browser context. A crash of one worker never affects another session (`VA-DEPLOY-10`).
3. **One browser profile per agent account.** Signed-in state lives in the agent's profile directory; two sessions never share a signed-in profile at the same time (`VA-JOIN-18.AC3`).
4. **Every outcome is typed.** A session ends only in `left` or `failed`, each with a reason from §4.3.

## 4. Data contracts

### 4.1 Meeting reference

```ts
type PlatformId = 'meet' | 'zoom' | 'teams' | 'jitsi' | 'test';

interface MeetingRef {
  platform: PlatformId;
  meetingKey: string; // e.g. "meet:abc-defg-hij", "jitsi:meet.example.org/standup"
  url: string; // as given; stored as a secret when it embeds a passcode or token
  passcode?: string; // secret
  displayHint?: string; // e.g. event title from a calendar feed
}
```

Normalisation (`meetingKey`): lower-case host and meeting id, strip tracking query parameters and fragments, map known URL forms of one meeting to one key (Meet: code or `meet.google.com/<code>`; Zoom: meeting number regardless of subdomain; Teams: the meeting thread id; Jitsi: host plus room). Unknown URLs are rejected with `link_invalid` or `platform_unsupported`.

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
  state: SessionState;
  reason?: SessionReason; // set for 'left' and 'failed'
  requestedBy: { kind: 'operator' | 'agent' | 'schedule'; id?: string };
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
}

interface PlatformAdapter {
  id: PlatformId;
  version: string; // semver of the adapter code
  capabilities: PlatformCapabilities;
  /** Pure: returns a MeetingRef or null; never touches the network. */
  parse(url: string): MeetingRef | null;
  /** Drives the web client; yields events until the session ends. */
  run(
    ctx: BotContext,
    meeting: MeetingRef,
    identity: AgentIdentity,
    signal: AbortSignal,
  ): AsyncIterable<AdapterEvent>;
  sendChat?(text: string): Promise<void>;
  createMeeting?(ctx: BotContext, identity: AgentIdentity): Promise<MeetingRef>; // v1
}

type AdapterEvent =
  | { type: 'state'; state: 'joining' | 'waiting_for_admission' | 'active' | 'reconnecting' }
  | { type: 'ended'; reason: SessionReason }
  | { type: 'participants'; participants: Speaker[] }
  | { type: 'speaker'; participantId: string; speaking: boolean; atMs: number }
  | { type: 'caption'; participantId?: string; displayName?: string; text: string; atMs: number }
  | { type: 'chat'; messageId: string; sender: Speaker; text: string; atMs: number }
  | { type: 'warning'; code: 'captions_off' | 'step_slow' | 'popup_dismissed'; detail: string };

interface AgentIdentity {
  displayName: string;
  account?: { platform: PlatformId; profileDir: string }; // credentials stay in the profile, never in events
}
```

`BotContext` gives the adapter the browser page, the virtual microphone and camera, the remote-audio tap, a clock, and the loaded adapter pack. Adapters MUST emit `platform_ui_changed` with the failing step name, never a generic timeout, when an expected element is missing.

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

On entering `active` the session emits `admitted`, which triggers the AI disclosure (`VA-PRIV-01`) before the agent's first utterance.

## 6. Settings

| Key                          | Default  | Range                | Req.    |
| :--------------------------- | :------- | :------------------- | :------ |
| `join.lobbyTimeoutSec`       | 600      | 30 to 3600           | JOIN-16 |
| `join.aloneTimeoutSec`       | 60       | 5 to 3600            | JOIN-16 |
| `join.emptyStartTimeoutSec`  | 600      | 30 to 7200           | JOIN-16 |
| `join.reconnectLimitSec`     | 60       | 0 to 600             | JOIN-15 |
| `join.harnessGoneSec`        | 120      | 30 to 3600, or `off` | JOIN-15 |
| `join.maxConcurrentSessions` | 4        | 1 to 100             | JOIN-19 |
| `join.whoMayAskToLeave`      | `anyone` | `anyone`, `operator` | JOIN-17 |
| `schedule.leadTimeSec` (v1)  | 60       | 0 to 900             | JOIN-13 |

`aloneTimeoutSec` is longer than Vibeconferencing's 10 s to tolerate someone dropping and rejoining; `lobbyTimeoutSec` is shorter than Vexa's 900 s ([Vexa inventory §2](../research/vexa-feature-inventory.md#2-meeting-platforms-and-bot-join-mechanics)).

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
- Scripted humans: pre-recorded audio clips and chat messages on a timeline, plus fault injection (drop network, change the page so a selector disappears, end the meeting).
- It runs headless in CI, has no external dependencies and makes no network calls outside localhost.
- The `test` adapter implements the full `PlatformAdapter` contract, so the same session code runs against it and against real platforms.

## 9. Assumptions on open questions

| Q    | Assumption in this spec                                                                                              |
| :--- | :------------------------------------------------------------------------------------------------------------------- |
| Q-8  | Meet is the only MVP platform; Zoom, Teams and Jitsi are v1; Slack, WhatsApp, Telegram, phone and Discord are later. |
| Q-18 | VoxAgent runs its own browser bot; it does not integrate Vexa.                                                       |
| Q-20 | Adapter pack updates (v1) are network egress and are off in zero-egress deployments, like model downloads.           |

## 10. Requirements: v1

### VA-JOIN-02 Zoom join, VA-JOIN-03 Microsoft Teams join, VA-JOIN-04 Jitsi Meet join (v1)

- **AC1** Each platform has an adapter implementing §4.4 with its capabilities declared truthfully; the session code is unchanged.
- **AC2** Zoom: meeting number and passcode from the URL or `passcode`; waiting room maps to `waiting_for_admission`; web-client refusals fail with `platform_refused` and the platform's message.
- **AC3** Teams: passcode, lobby, and government and DoD hosts (by URL host); organisation policies that block anonymous joins fail with `signin_required` or `platform_refused`.
- **AC4** Jitsi: public and self-hosted servers, room passwords; self-signed certificates are accepted only for hosts the operator lists explicitly.
- **AC5** The nightly real-platform suite runs the scripted call per platform when test accounts exist.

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

| ID         | Feature                             | Prerequisite                           |
| :--------- | :---------------------------------- | :------------------------------------- |
| VA-JOIN-05 | Slack huddle join                   | Owner priority (Q-8).                  |
| VA-JOIN-06 | WhatsApp call-link join             | Account-risk guidance (`VA-DOCS-09`).  |
| VA-JOIN-07 | Inbound Telegram and WhatsApp calls | Allowlists (`VA-PRIV-07`).             |
| VA-JOIN-08 | Phone number                        | Telephony provider choice; allowlists. |
| VA-JOIN-09 | Discord voice                       | Owner priority (Q-8).                  |
| VA-JOIN-10 | FaceTime links                      | Spike.                                 |
| VA-JOIN-14 | Calendar OAuth                      | `VA-JOIN-13` shipped.                  |

## 12. Traceability

| ID         | Tier  | Sections           |
| :--------- | :---- | :----------------- |
| VA-JOIN-01 | MVP   | §3, §4.4, §7       |
| VA-JOIN-02 | v1    | §10                |
| VA-JOIN-03 | v1    | §10                |
| VA-JOIN-04 | v1    | §10                |
| VA-JOIN-05 | later | §11                |
| VA-JOIN-06 | later | §11                |
| VA-JOIN-07 | later | §11                |
| VA-JOIN-08 | later | §11                |
| VA-JOIN-09 | later | §11                |
| VA-JOIN-10 | later | §11                |
| VA-JOIN-11 | v1    | §10                |
| VA-JOIN-12 | v1    | §10                |
| VA-JOIN-13 | v1    | §6, §10            |
| VA-JOIN-14 | later | §11                |
| VA-JOIN-15 | MVP   | §4.2, §4.3, §5, §7 |
| VA-JOIN-16 | MVP   | §6, §7             |
| VA-JOIN-17 | MVP   | §7                 |
| VA-JOIN-18 | MVP   | §3, §4.4, §7       |
| VA-JOIN-19 | v1    | §4.1, §10          |
| VA-JOIN-20 | v1    | §4.5, §10          |
