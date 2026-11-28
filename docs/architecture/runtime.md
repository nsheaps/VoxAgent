# Runtime views

How the [containers](containers.md) work together over time. Each view is a sequence diagram of one scenario, with the requirement IDs it realises on the messages and in the step table under it. The participants are the containers of the container view: the service (`voxagentd serve`), the bot worker for the session, the harness and its shim, and the clients. Audio stays inside the bot worker, and only text and control cross the worker channel ([decision 0013](../decisions/0013-media-plane-in-bot-worker.md)).

| View                                                                          | Scenario                                                                      |
| :---------------------------------------------------------------------------- | :---------------------------------------------------------------------------- |
| [Session lifecycle](#1-session-lifecycle)                                     | An agent joins a meeting, is admitted, takes part and leaves                  |
| [Voice pipeline data flow](#2-voice-pipeline-data-flow)                       | A participant speaks, the agent hears it, replies and is interrupted          |
| [Listen loop and harness interaction](#3-listen-loop-and-harness-interaction) | The harness waits for input, calls a tool that needs approval, and goes quiet |
| [Service restart during a call](#4-service-restart-during-a-call)             | The service restarts while a call runs in its worker (Kubernetes, v1)         |

## 1. Session lifecycle

The states are those of the [meeting join spec §5](../specs/meeting-join-and-platforms.md#5-session-lifecycle); this view shows which container makes each transition. The session manager is the only writer of a session's state, and the worker reports what the platform does through adapter events.

```mermaid
sequenceDiagram
  autonumber
  participant H as Harness (via MCP)
  participant A as voxagentd API and MCP
  participant G as Permission gate
  participant S as Session manager
  participant D as Data store
  participant W as Bot worker
  participant P as Meeting platform
  H->>A: join_call(meeting_url) [VA-AGENT-08]
  A->>G: check scope join [VA-AGENT-15]
  G-->>A: allow
  A->>S: create session (requestedBy agent)
  S->>S: checks: cap, duplicate, providers [VA-JOIN-19, VA-VOICE-03]
  S->>D: session requested [VA-JOIN-15]
  S->>W: spawn worker with session credential [VA-DEPLOY-10]
  W->>S: open worker channel, hello(sessionId)
  S->>W: join(meeting, agent profile, providers)
  S->>D: state joining
  W->>P: open web client, set display name with AI suffix [VA-JOIN-18, VA-PRIV-01]
  alt Lobby or waiting room
    P-->>W: waiting for host
    W->>S: AdapterEvent lobby
    S->>D: state waiting_for_admission
    Note over S: lobby timer, join.lobbyTimeoutSec [VA-JOIN-16]
    P-->>W: admitted
  else Admitted directly
    P-->>W: in call
  end
  W->>S: AdapterEvent admitted
  S->>D: state active
  S->>W: speak disclosure (urgency high) [VA-PRIV-01]
  W->>P: disclosure audio and chat
  A-->>H: SessionRef (state active)
  Note over W,P: call in progress: listen loop and voice pipeline
  alt Agent or operator asks to leave
    H->>A: leave_call [VA-JOIN-17]
    A->>S: leave(left_by_request)
  else Alone, meeting ended or harness gone
    S->>S: timer fires [VA-JOIN-16, VA-JOIN-15]
  end
  S->>D: state leaving
  S->>W: leave
  W->>P: leave call
  W->>S: AdapterEvent left, channel closed
  S->>D: state left with reason [VA-JOIN-15]
  S->>W: terminate worker
```

| Steps | What happens                                                                                                                                                                                                                                                                       | Requirements                                           |
| :---- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :----------------------------------------------------- |
| 1–3   | Every request, from MCP, HTTP, the UI or a schedule, passes the permission gate first. A denied scope fails with `forbidden_scope` before any session exists.                                                                                                                      | `VA-AGENT-08`, `VA-AGENT-09`, `VA-AGENT-15`            |
| 4–6   | The session manager rejects a request over the cap (`cap_exceeded`), a duplicate for the same agent and meeting key, or one whose STT provider cannot start (`stt_unavailable`).                                                                                                   | `VA-JOIN-19`, `VA-VOICE-03.AC3`, `VA-JOIN-15`          |
| 7–9   | One worker per session, started by the service (a child process on native and container targets, a pod on Kubernetes) with a single-use credential.                                                                                                                                | `VA-DEPLOY-10`, `VA-DEPLOY-03`                         |
| 11–16 | The adapter drives the platform's web client with the agent's own profile. Every failure on the way (link, sign-in, passcode, host denied, lobby timeout) ends in `failed` with a typed reason.                                                                                    | `VA-JOIN-01`, `VA-JOIN-15`, `VA-JOIN-16`, `VA-JOIN-18` |
| 17–21 | `admitted` triggers the AI disclosure before the agent's first utterance (skipped when the operator turned disclosure off for the session, [privacy spec §5.1](../specs/analytics-metrics-privacy.md#51-ai-disclosure-setting-va-priv-01-q-9)); only then does `join_call` return. | `VA-PRIV-01`, `VA-JOIN-15`                             |
| 22–24 | Leave on request (by the agent, the operator or, if allowed, a participant), on the alone or empty-start timers, when the meeting ends, or when the harness has been silent too long.                                                                                              | `VA-JOIN-16`, `VA-JOIN-17`, `VA-JOIN-15`               |
| 25–30 | The platform confirms or 10 s pass; the session ends in `left` with a reason and the worker is terminated. A worker crash at any point ends only that session with `worker_crashed`.                                                                                               | `VA-JOIN-15`, `VA-DEPLOY-10.AC1`                       |

## 2. Voice pipeline data flow

The hearing path and the speaking path of the [voice spec §3](../specs/voice-pipeline.md#3-architecture), placed on containers. Everything from audio frames to playout runs inside the bot worker; the service sees only text segments, utterance requests, turn events and metric observations.

```mermaid
sequenceDiagram
  autonumber
  participant P as Meeting platform
  participant B as Browser and adapter
  participant M as Media plane (VAD, turn manager, playout)
  participant STT as STT provider
  participant TTS as TTS provider
  participant S as voxagentd (input log, store)
  participant H as Harness
  P->>B: remote participant audio, captions, speaker signals
  B->>M: 20 ms PCM frames [VA-VOICE-02]
  M->>M: VAD speech start, turn state HumanSpeaking [VA-VOICE-11]
  par Hearing
    M->>STT: push frames [VA-VOICE-03]
    STT-->>M: draft then final segments [VA-VOICE-04]
  and Captions as hearing source
    B->>M: caption text [VA-VOICE-01]
  end
  M->>M: attribute speaker, drop own playout echo [VA-VOICE-05, VA-VOICE-02]
  M->>S: segment (draft, final) over worker channel
  S->>S: assign seq, store, set forAgent by mode [VA-PART-01, VA-PART-03]
  S-->>H: wait_for_input returns items [VA-AGENT-10]
  H->>S: speak(text, urgency) [VA-VOICE-13]
  S->>M: enqueue utterance
  M->>M: VAD speech end, wait silence gap [VA-VOICE-12]
  alt Urgency below threshold and human still talking
    M->>M: Yielding until gap or invited [VA-VOICE-15]
  end
  M->>TTS: synthesize(text, voice) [VA-VOICE-08]
  TTS-->>M: first audio chunk [VA-VOICE-22]
  M->>B: playout to virtual microphone
  B->>P: agent audio
  opt Human starts talking during playout
    P->>B: participant audio
    B->>M: frames
    M->>M: speech longer than back-channel minimum, grace elapses
    M->>TTS: abort synthesis
    M->>B: stop playout [VA-VOICE-14]
    M->>S: TurnEvent interrupted, rest stashed
  end
  M->>S: SpeakResult and latency observations [VA-OBS-06]
  S-->>H: SpeakResult
```

| Steps | What happens                                                                                                                                                             | Requirements                                |
| :---- | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :------------------------------------------ |
| 1–3   | Remote participant audio is captured from the browser in 20 ms frames; VAD always runs, whatever the hearing source, because turn-taking and barge-in depend on it.      | `VA-VOICE-02`, `VA-VOICE-11`                |
| 4–6   | The hearing source is the STT provider (local, machine or remote) or the platform's captions. Captions replace STT, never VAD.                                           | `VA-VOICE-01`, `VA-VOICE-03`, `VA-VOICE-04` |
| 7     | Segments are attributed to a speaker from platform signals; segments that match the agent's own playout are tagged `origin: "self"` and never reach the agent.           | `VA-VOICE-02.AC3`, `VA-VOICE-05`            |
| 8–10  | The service assigns the gap-free `seq`, stores the segment and decides `forAgent` from the agent's mode; the listen loop delivers it (budget 0.05 s p50).                | `VA-AGENT-10`, `VA-PART-01`, `VA-PART-03`   |
| 11–14 | The harness supplies only what to say and how urgent it is; the turn manager in the worker decides when, after the silence gap, or yields while a human holds the floor. | `VA-VOICE-12`, `VA-VOICE-13`, `VA-VOICE-15` |
| 15–18 | TTS streams audio to the virtual microphone; first audio within the budget of the [voice spec §8](../specs/voice-pipeline.md#8-latency-budget).                          | `VA-VOICE-08`, `VA-VOICE-22`                |
| 19–24 | Barge-in: human speech longer than the back-channel minimum past the grace period stops synthesis and playout within 0.15 s p95.                                         | `VA-VOICE-14`                               |
| 25–26 | The result and the stage latencies go back over the channel; the service exposes them as the `voxagent_*_seconds` histograms.                                            | `VA-OBS-06`, `VA-VOICE-22`                  |

## 3. Listen loop and harness interaction

The harness drives the call with tools. This view shows the long-poll listen loop, a second reader that does not steal input, an `ask`-scoped tool call that waits for the operator, and what happens when the harness stops calling.

```mermaid
sequenceDiagram
  autonumber
  participant H as Harness
  participant X as voxagent mcp shim
  participant A as voxagentd MCP server
  participant G as Permission gate
  participant L as Input log
  participant U as Operator UI or tray
  participant W as Bot worker
  H->>X: tools/call wait_for_input
  X->>A: forward with agent token [VA-AGENT-07, VA-AGENT-17]
  A->>G: check scope transcript_read [VA-AGENT-15]
  G-->>A: allow
  A->>L: read after connection cursor, hold up to 55 s [VA-AGENT-10]
  alt Items arrive
    W->>L: final segment or chat from the worker channel
    L-->>A: items with provenance verified false [VA-AGENT-16]
    A-->>X: items, next cursor
  else Timeout
    L-->>A: no items
    A-->>X: items empty, timedOut true
  end
  X-->>H: tool result, meeting text delimited [VA-AGENT-16]
  par Other readers never steal input
    U->>L: GET transcript or events with own cursor [VA-AGENT-11]
  end
  H->>X: tools/call send_chat(text)
  X->>A: forward
  A->>G: check scope chat_send
  alt Scope policy ask
    G->>U: ApprovalRequest with triggering quote [VA-AGENT-15]
    U-->>G: approve once
    G-->>A: allow, decision logged
  else Scope policy deny
    G-->>A: forbidden_scope
  end
  A->>W: post chat [VA-PART-02]
  A-->>X: result
  X-->>H: result
  opt Harness stops calling
    Note over A,L: no wait_for_input for join.harnessGoneSec
    A->>W: leave with harness_gone [VA-JOIN-15]
  end
```

| Steps | What happens                                                                                                                                                              | Requirements                                |
| :---- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | :------------------------------------------ |
| 1–2   | In attached mode (MVP) the harness talks MCP over stdio to the shim, which adds the agent token and forwards to `/mcp`. Managed mode (v1) reaches the same server.        | `VA-AGENT-07`, `VA-AGENT-08`, `VA-AGENT-17` |
| 3–5   | The read itself is scope-checked. Without a cursor the MCP server uses the connection's own cursor, so a plain loop needs no bookkeeping.                                 | `VA-AGENT-10`, `VA-AGENT-15`                |
| 6–11  | The call returns as soon as one item for the agent exists, or at the timeout. Participant input is always `verified: false`, and meeting text is delimited in the result. | `VA-AGENT-10`, `VA-AGENT-16`, `VA-PART-01`  |
| 12    | Reading never consumes: the UI, a logger and the harness each follow the session with their own cursor (SSE in v1).                                                       | `VA-AGENT-10`, `VA-AGENT-11`                |
| 13–19 | An `ask` scope blocks the call while the operator sees the request with the input that likely triggered it; nothing is approved by default; every decision is logged.     | `VA-AGENT-15`, `VA-AGENT-16`                |
| 20–22 | The action is carried out by the worker on the platform; the result returns through the same surface.                                                                     | `VA-PART-02`                                |
| 23    | A harness that stops listening for `join.harnessGoneSec` makes the session leave with `harness_gone`, so no agent sits silently in a call.                                | `VA-JOIN-15`                                |

## 4. Service restart during a call

The service holds state but not the call: audio and the platform connection live in the worker ([decision 0013](../decisions/0013-media-plane-in-bot-worker.md)). On Kubernetes a session pod outlives a service restart and re-attaches. On native and container targets the workers are children of the service and their sessions end with `service_restarted`.

```mermaid
sequenceDiagram
  autonumber
  participant K as Kubernetes or service manager
  participant S as voxagentd serve
  participant D as Data store
  participant W as Bot worker (session pod)
  participant P as Meeting platform
  Note over W,P: session active, audio flows inside the worker [VA-DEPLOY-03]
  K->>S: stop (upgrade, crash, eviction)
  W->>W: channel lost, keep call running, buffer events [VA-DEPLOY-03.AC4]
  W->>P: keeps hearing and finishing queued speech
  K->>S: start new service process
  S->>D: load sessions in state active
  S->>K: list session pods by label [VA-DEPLOY-03]
  W->>S: reconnect worker channel with session credential
  S->>D: re-attach session, assign seq to buffered items in order [VA-AGENT-10]
  S-->>W: resume
  alt Worker did not reconnect within the re-attach window
    S->>D: state failed, reason service_restarted [VA-JOIN-15]
    S->>K: delete session pod
  end
```

| Steps | What happens                                                                                                                                             | Requirements                      |
| :---- | :------------------------------------------------------------------------------------------------------------------------------------------------------- | :-------------------------------- |
| 1–3   | The worker keeps the call going and buffers at least 10 minutes of outgoing events; new `speak` requests cannot arrive until the service is back.        | `VA-DEPLOY-03.AC4`                |
| 4–6   | The new service process (single replica, [decision 0014](../decisions/0014-service-state-store.md)) loads active sessions and finds their pods by label. | `VA-DEPLOY-03`                    |
| 7–9   | Buffered items get their `seq` in order, so a harness resuming from its last cursor sees no gap.                                                         | `VA-AGENT-10`, `VA-DEPLOY-03.AC4` |
| 10–11 | A session whose worker does not come back ends with a typed reason and its pod is removed.                                                               | `VA-JOIN-15`                      |
