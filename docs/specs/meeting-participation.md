# Spec: meeting participation

- Status: draft
- Area: `VA-PART` ([feature doc](../product/features/meeting-participation.md), [matrix](../product/feature-matrix.md#part-meeting-participation))
- Depends on: [voice pipeline spec](voice-pipeline.md), [agent harness and tools spec](agent-harness-and-tools.md), [meeting join and platforms spec](meeting-join-and-platforms.md)
- Owner questions this spec depends on: Q-13; answered: Q-9 (see [Assumptions](#8-assumptions-on-open-questions))

What the agent does once it is in the call: modes, chat, the transcript, private operator notes, the whiteboard, screen share, seeing shares, the avatar, recording, memory, several agents in one call, floor control and post-meeting notes.

## 1. Scope

In scope: the behaviour behind the participation tools and their data. The tool surface (names, scopes, auth) follows the [agent harness spec §5](agent-harness-and-tools.md#5-mcp-tools-and-http-operations); this spec adds the participation tools to that table. Consent, retention, deletion and encryption of the data created here are in the analytics/privacy spec.

## 2. Terms

| Term           | Meaning                                                                                                    |
| :------------- | :--------------------------------------------------------------------------------------------------------- |
| Mode           | `active`, `passive` or `silent`: how present the agent is.                                                 |
| Surface        | Something the agent owns and may show in the call: its whiteboard, or a page it opened in its own browser. |
| Board          | A whiteboard: an ordered list of blocks (Markdown, Mermaid, image) stored on the operator's deployment.    |
| Floor manager  | The component that decides which agent of one deployment may start speaking in a meeting.                  |
| Meeting record | Everything stored for a session: transcript, chat, captures, recordings, boards, memory and notes.         |

## 3. Data contracts

```ts
interface ChatMessage {
  id: string;
  sessionId: string;
  seq: number; // shares the session's input seq (agent harness spec §6.1)
  sender: Speaker; // voice spec §4.3; the agent's own messages have kind 'agent'
  direction: 'in' | 'out';
  visibility: 'everyone' | 'direct'; // 'direct' when the platform marks a private message
  text: string;
  atMs: number;
}

interface OperatorNote {
  // VA-PART-04, v1
  id: string;
  sessionId: string;
  text: string; // 1 to 4000 characters
  atMs: number;
  // delivered as an InputItem of type 'operator_note', provenance { kind: 'operator', channel: 'whisper', verified: true }
}

interface Board {
  // VA-PART-05, v1
  id: string;
  title: string;
  ownerAgentId: string;
  editors: string[]; // agent ids allowed to edit
  blocks: BoardBlock[];
  createdAt: string;
  updatedAt: string;
  linkAccess: 'off' | 'token'; // participant link: off, or a URL with an unguessable token
}
interface BoardBlock {
  id: string;
  type: 'markdown' | 'mermaid' | 'image';
  content: string; // Markdown or Mermaid source, or an image asset id
  author: string; // agent id
  version: number; // increments on every change to this block
}
type BoardOp =
  | {
      op: 'insert';
      afterBlockId: string | null;
      block: Omit<BoardBlock, 'id' | 'version' | 'author'>;
    }
  | { op: 'update'; blockId: string; expectedVersion: number; content: string }
  | { op: 'delete'; blockId: string; expectedVersion: number }
  | { op: 'move'; blockId: string; afterBlockId: string | null };

interface WorkingMemory {
  // VA-PART-14, v1
  sessionId: string;
  understanding: string; // the agent's running summary
  stance: string; // what it would say if asked now
  people: { participantId?: string; displayName: string; note: string }[];
  updatedAt: string;
}

interface Recording {
  // VA-PART-12, v1
  id: string;
  sessionId: string;
  tracks: {
    kind: 'mixed_audio' | 'participant_audio' | 'agent_view_video';
    participantId?: string;
    assetId: string;
  }[];
  startedAt: string;
  endedAt?: string;
  announcedAt: string; // consent announcement time (VA-PRIV-02)
}

interface MeetingNotes {
  // VA-PART-19, v1
  sessionId: string;
  summary: string;
  decisions: string[];
  actionItems: { text: string; owner?: string; due?: string }[];
  authorAgentId: string;
  createdAt: string;
}
```

### 3.1 Participation tools (added to the agent harness spec §5)

| MCP tool             | HTTP                                  | Scope          | Tier |
| :------------------- | :------------------------------------ | :------------- | :--- |
| `board_create`       | `POST /boards`                        | `whiteboard`   | v1   |
| `board_get`          | `GET /boards/{b}`                     | `whiteboard`   | v1   |
| `board_apply`        | `POST /boards/{b}/ops`                | `whiteboard`   | v1   |
| `share_start`        | `POST /sessions/{s}/share`            | `share_screen` | v1   |
| `share_stop`         | `DELETE /sessions/{s}/share`          | `share_screen` | v1   |
| `share_scroll`       | `POST /sessions/{s}/share/scroll`     | `share_screen` | v1   |
| `capture_call_view`  | `POST /sessions/{s}/captures`         | `view_shares`  | v1   |
| `recording_start`    | `POST /sessions/{s}/recordings`       | `record`       | v1   |
| `recording_stop`     | `DELETE /sessions/{s}/recordings/{r}` | `record`       | v1   |
| `memory_get`         | `GET /sessions/{s}/memory`            | none           | v1   |
| `memory_update`      | `PATCH /sessions/{s}/memory`          | none           | v1   |
| `list_past_sessions` | `GET /agents/{a}/history`             | `memory_read`  | v1   |
| `read_past_session`  | `GET /agents/{a}/history/{s}`         | `memory_read`  | v1   |
| `notes_write`        | `PUT /sessions/{s}/notes`             | `memory_write` | v1   |

`memory_read` is a new scope (default `allow`, limited to the sessions the operator has linked, `VA-PART-15`); the agent harness spec's scope list gains it in the same PR as this spec's code.

## 4. Modes and wake rules (`VA-PART-01`)

```mermaid
flowchart TD
  item["New input item"] --> kind{"Kind"}
  kind -- "operator note or session event" --> yes["forAgent = true"]
  kind -- "participant segment or chat" --> mode{"Agent mode"}
  mode -- "active" --> yes
  mode -- "passive" --> named{"Names the agent, replies to it, or is a direct message?"}
  named -- "yes" --> yes
  named -- "no" --> no["forAgent = false"]
  mode -- "silent" --> no
  yes --> speak{"May the agent speak aloud?"}
  speak -- "active or passive" --> aloud["speak allowed (voice turn rules)"]
  speak -- "silent" --> chatonly["speak returns denied; chat allowed if chat_send"]
```

"Names the agent" uses the voice spec's addressing rule (`VA-VOICE-12.AC4`): the agent's name or an alias as whole words. "Replies to it" means a chat message the platform marks as a reply to the agent's message. Passing mentions ("I told Claude yesterday") count as naming in MVP; better addressee detection is `VA-VOICE-21` (later).

## 5. Requirements: MVP

### VA-PART-01 Modes: active, passive, silent (MVP)

- **AC1** Each session has a mode, initially the agent's `defaultMode` (a direct conversation starts in `join.direct.initialMode` instead, meeting join spec `VA-JOIN-23`, v1). It can be changed by the `set_mode` tool, the UI, or the API; the agent changes it when a participant asks (through the tool; VoxAgent does not parse mode requests from speech itself).
- **AC2** Wake rules follow §4: `forAgent` on input items matches the diagram for every mode in a table-driven test.
- **AC3** In `silent` mode `speak` returns `denied` with reason `silent_mode`; in `passive` mode `speak` is allowed only within 60 s after the last item that named the agent, otherwise `denied` with reason `passive_mode` (urgent speech included).
- **AC4** Every mode change is logged with who changed it and announced in meeting chat when the agent has `chat_send` and the platform supports chat ("Switched to passive: I'll speak when named."); the UI shows the mode at all times. From v1 the avatar also shows it (`VA-PART-10`).
- **AC5** Silent mode still listens and transcribes; the disclosure (`VA-PRIV-01`), when on for the session, says so.

### VA-PART-02 Read and send in-call chat (MVP)

- **AC1** On every MVP platform with `chat.read`, incoming messages become `ChatMessage`s and input items within 2 s of appearing in the call.
- **AC2** `send_chat` posts text and returns the message id; text longer than the platform limit is split at paragraph, then sentence boundaries, in order.
- **AC3** Sending requires `chat_send`; reading requires `chat_read` (agent harness spec §7).
- **AC4** The agent's own outgoing messages are stored with `direction: 'out'` and never wake the agent.
- **AC5** Direct messages to the agent (where the platform supports them) are marked `visibility: 'direct'` and always wake the agent, in any mode except `silent`.
- **AC6** Chat text is treated like transcript text for storage, retention, deletion and analytics (never in events).

### VA-PART-03 Transcript of the call (MVP)

- **AC1** `read_transcript` returns final segments and chat messages, interleaved by time, filtered by `sinceMs`/`untilMs` or by `seq` range, paged (at most 500 items per page).
- **AC2** Drafts are returned only when asked for and are marked as drafts.
- **AC3** The operator can view the live and past transcript in the UI and export it as Markdown and as JSON (the `TranscriptSegment` and `ChatMessage` shapes).
- **AC4** A 4-hour meeting transcript loads its first page in the UI in under 1 s and reads back with no missing `seq`.
- **AC5** The transcript is stored only on the operator's deployment, is covered by retention and deletion (`VA-PRIV-04`, `VA-PRIV-05`), and never appears in analytics.

## 6. Floor control (`VA-PART-17`, v1)

```mermaid
sequenceDiagram
  participant A as Agent A
  participant F as Floor manager (one per meeting per deployment)
  participant B as Agent B
  participant M as Meeting
  M-->>F: human speech ends
  A->>F: request floor (urgency 0.3, at t1)
  B->>F: request floor (urgency 0.3, at t2 later than t1)
  F-->>A: granted
  F-->>B: queued (yielding)
  A->>M: playout
  A->>F: release
  F-->>B: granted after silence gap
  B->>M: playout
  B->>F: release
```

- Agents of one deployment in one meeting (same `meetingKey`) share a floor manager. Each queued utterance is a floor request; the voice turn rules still apply on top.
- Order: an agent that was named in the last human segment first; then higher urgency; then request time.
- An urgent utterance from one agent never interrupts another agent of the same deployment.
- Agents on **different** deployments cannot coordinate directly; each treats the other's speech as participant speech (voice spec `VA-VOICE-14.AC5`), and on a start collision (two agents start within 300 ms of each other) the agent whose name sorts later stops and yields. Cross-deployment coordination is out of scope until a need is shown.

## 7. Requirements: v1

### VA-PART-04 Private note to the agent (v1)

- **AC1** The operator can send an `OperatorNote` from the UI or the tray; it reaches the agent as an `operator_note` input item within 1 s.
- **AC2** Operator notes are never posted to the meeting, never spoken, and are visible only to the operator in the transcript view, marked as private.

### VA-PART-05 Shared whiteboard (v1)

- **AC1** Agents create and edit boards with `BoardOp`s; Markdown and Mermaid blocks render in the board view; invalid Mermaid shows its error inside the block, not a blank.
- **AC2** The board view is a page served by the operator's deployment; with `linkAccess: 'token'`, anyone with the link can view (read only); `off` restricts it to the operator's UI.
- **AC3** Boards outlive the session, are listed in the UI, and are deletable (`VA-PRIV-04`).
- **AC4** The platform guide documents that participants outside the operator's network can open the link only if the deployment is reachable to them.

### VA-PART-06 Whiteboard edits without collisions (v1)

- **AC1** Updates and deletes carry `expectedVersion`; a stale version is rejected with `conflict` and the current block, and nothing is overwritten.
- **AC2** Two agents editing different blocks concurrently both keep their changes; two agents editing the same block produce one success and one `conflict`, never a silent loss. Tested with 1000 random concurrent op sequences.

### VA-PART-07 Screen share of the agent's surface (v1)

- **AC1** `share_start` takes a target: a board id or a URL; VoxAgent opens it in a separate page of the agent's own browser context and shares only that page. No tool can share the operator's desktop, another application, or another tab.
- **AC2** Size presets (fit, 1280x720, 1920x1080) and `share_scroll` (by pixels or to an element id) work on the shared page.
- **AC3** The operator's UI shows a live preview of what is shared and a stop button.
- **AC4** Works headless in container deployments; on macOS desktop installs any OS permission needed is checked by the doctor (`VA-DOCS-02`).
- **AC5** Requires `share_screen` (default `ask`).

### VA-PART-09 See what others share (v1)

- **AC1** `capture_call_view` returns a PNG of the agent's call view (including others' screen shares) at most 1920 pixels wide, within 2 s.
- **AC2** Requires `view_shares` (default `ask`); every capture is logged and stored as part of the meeting record.

### VA-PART-10 Avatar showing state (v1)

- **AC1** On platforms with `camera`, the agent's camera shows a non-photoreal avatar that reflects `AgentVoiceState` (voice spec §4.5) plus a `thinking` state (an input item for the agent was delivered and no utterance is queued yet) and the mode.
- **AC2** The tile updates within 1 s of a state change.
- **AC3** Optional subtitles show the agent's current utterance text.
- **AC4** The camera can be turned off per agent; with it off, state still shows in the UI.
- **AC5** The avatar includes a visible "AI" label while disclosure is on for the session; it is one of the items the disclosure setting turns off (analytics/privacy spec §5.1).

### VA-PART-12 Recording (v1)

- **AC1** `recording_start` requires `record` (default `ask`), then plays and posts the consent announcement (`VA-PRIV-02`) before the first recorded frame.
- **AC2** Recorded tracks: mixed meeting audio always; per-participant audio where the platform exposes separate tracks; the agent's view as video only when asked.
- **AC3** While recording, the indicator shows on the avatar (when on), in chat at start, and in the UI; participants who join later get the chat notice again.
- **AC4** Recordings are stored only on the operator's deployment, encrypted at rest (`VA-PRIV-06`), and covered by retention and deletion.

### VA-PART-14 Visible working memory (v1)

- **AC1** The agent can read and update its `WorkingMemory` with `memory_get` and `memory_update`.
- **AC2** The operator sees it live in the UI ("See the agent's mind").
- **AC3** It is session data: deleted with the session; notes on people are never in analytics.

### VA-PART-15 Memory across calls (v1)

- **AC1** The operator links past sessions to an agent (all, none, or a chosen list); `list_past_sessions` and `read_past_session` return only linked sessions (transcript, chat, boards, notes).
- **AC2** In managed mode the agent can be resumed from the harness session it used before (agent harness spec `VA-AGENT-13`).
- **AC3** Unlinking takes effect on the next call.

### VA-PART-16 Several agents in one call (v1)

- **AC1** Several agents (any harness, one deployment or several) can be in one meeting; the duplicate guard applies per agent only (`VA-JOIN-19`).
- **AC2** Each agent marks other VoxAgent agents of the same deployment as `kind: 'agent'` in speaker data, and the adapter marks participants whose names match the operator's configured agent-name patterns as agents too.
- **AC3** An agent never receives its own speech as input; it receives other agents' speech, labelled as agent speech.

### VA-PART-17 Floor control between agents (v1)

- **AC1** With two agents of one deployment in one test meeting and 200 scripted questions addressed to "everyone", there are zero overlapping starts.
- **AC2** Ordering follows §6.
- **AC3** Across deployments, collisions resolve by the §6 back-off within 500 ms.

### VA-PART-19 Post-meeting notes and action items (v1)

- **AC1** When a session ends in `left`, the agent (if its harness is still connected) is offered a `post_meeting` input event with a 5-minute window to call `notes_write`.
- **AC2** Notes are stored with the session and shown to the operator; exported with the transcript.
- **AC3** No notes are generated by VoxAgent itself (VoxAgent has no model of its own); without a connected harness, none are written.

## 8. Assumptions on open questions

| Q    | Assumption in this spec                                                                                                                                                                         |
| :--- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Q-9  | Answered 2026-11-28: the disclosure is on by default, mentions silent listening and recording, and an operator can turn it off (analytics/privacy spec §5.1); the recording announcement stays. |
| Q-13 | Boards and the board view are served by VoxAgent's own service, not a hosted project service.                                                                                                   |

## 9. Later and non-goals (not specified)

| ID         | Feature                                          | Tier     | Note                                            |
| :--------- | :----------------------------------------------- | :------- | :---------------------------------------------- |
| VA-PART-08 | Agent operates the shared page                   | later    | Scope `operate_shared_page`, default `deny`.    |
| VA-PART-11 | Photoreal lip-synced avatar                      | non-goal | See feature doc.                                |
| VA-PART-13 | Recording playback in the UI                     | later    | After `VA-PART-12`.                             |
| VA-PART-18 | Play sounds or audio clips                       | later    | Would reuse the playout path of the voice spec. |
| VA-PART-20 | Stream the call view to RTMP or social platforms | non-goal | See feature doc.                                |
| VA-PART-21 | Understand participants' camera video            | later    | Privacy review first.                           |

## 10. Verification

All tests run on the test platform (meeting join spec §8): table-driven wake-rule tests, chat round trips with splitting, transcript paging over a long synthetic meeting, board concurrency fuzzing, share-isolation tests (a second tab and the desktop are never in the shared stream), floor-control simulations with two agents, and a recording test that checks the announcement precedes the first recorded frame.

## 11. Traceability

| ID         | Tier     | Sections |
| :--------- | :------- | :------- |
| VA-PART-01 | MVP      | §4, §5   |
| VA-PART-02 | MVP      | §3, §5   |
| VA-PART-03 | MVP      | §5       |
| VA-PART-04 | v1       | §3, §7   |
| VA-PART-05 | v1       | §3, §7   |
| VA-PART-06 | v1       | §3, §7   |
| VA-PART-07 | v1       | §3.1, §7 |
| VA-PART-08 | later    | §9       |
| VA-PART-09 | v1       | §3.1, §7 |
| VA-PART-10 | v1       | §7       |
| VA-PART-11 | non-goal | §9       |
| VA-PART-12 | v1       | §3, §7   |
| VA-PART-13 | later    | §9       |
| VA-PART-14 | v1       | §3, §7   |
| VA-PART-15 | v1       | §3.1, §7 |
| VA-PART-16 | v1       | §7       |
| VA-PART-17 | v1       | §6, §7   |
| VA-PART-18 | later    | §9       |
| VA-PART-19 | v1       | §3, §7   |
| VA-PART-20 | non-goal | §9       |
| VA-PART-21 | later    | §9       |
