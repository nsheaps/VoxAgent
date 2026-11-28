# Spec: voice pipeline

- Status: draft
- Area: `VA-VOICE` ([feature doc](../product/features/voice-pipeline.md), [matrix](../product/feature-matrix.md#voice-voice-pipeline))
- Related decisions: [0004 backend runtime](../decisions/0004-backend-runtime.md), [0007 local speech](../decisions/0007-local-speech.md) (both `proposed`)
- Owner questions this spec depends on: Q-17, Q-20 (see [Assumptions](#9-assumptions-on-open-questions))

How a VoxAgent agent hears a meeting, decides when to talk, speaks, and gets interrupted. The harness (the agent's "brain", see the agent harness spec) supplies only **what** to say; this spec owns **when** and **how** it is heard and said.

## 1. Scope

In scope: hearing (captions and own STT), voice activity detection, transcripts and speaker attribution, speaking (TTS and voices), turn-taking, urgency, barge-in, yielding, the latency budget, and the provider contracts behind STT and TTS.

Out of scope: joining and the browser bot (meeting join spec), the MCP and HTTP surfaces that expose these capabilities (agent harness spec), modes active/passive/silent (`VA-PART-01`, participation spec), metrics export and analytics (analytics/privacy spec). This spec defines the speech-level semantics those specs bind to.

## 2. Terms

| Term         | Meaning                                                                                                                                                   |
| :----------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Session      | One agent in one meeting (meeting join spec).                                                                                                             |
| Provider     | An STT or TTS engine behind the contracts in §4. Kind `machine` (ships with the OS), `local` (model on the operator's hardware) or `remote` (hosted API). |
| Egress       | Whether a provider sends audio or text off the machine: `none` or `remote`.                                                                               |
| Segment      | A span of one speaker's transcribed speech. It is `draft` while it may still change and `final` once it will not.                                         |
| Utterance    | One `speak` request from the agent, from queueing to the end of playout.                                                                                  |
| Floor        | Who is currently speaking in the meeting as far as VoxAgent can tell: nobody, a human, this agent, or another agent.                                      |
| Silence gap  | Time with no detected speech after a human stops, before the agent may take the floor.                                                                    |
| Grace        | Time the agent keeps speaking after a human starts, before it stops (barge-in).                                                                           |
| Back-channel | Short human speech ("mm-hmm") that must not stop the agent.                                                                                               |

## 3. Architecture

```mermaid
flowchart LR
  subgraph Meeting["Meeting platform (browser bot)"]
    rx["Remote audio (participants)"]
    cap["Live captions"]
    spk["Active-speaker signals"]
    mic["Virtual microphone"]
  end
  subgraph Hear["Hearing"]
    vad["VAD (always on)"]
    stt["STT provider (machine, local, remote)"]
    capin["Caption reader"]
    attr["Speaker attribution"]
  end
  subgraph Turn["Turn manager"]
    tm["Turn state machine"]
    q["Speech queue (urgency)"]
  end
  subgraph Speak["Speaking"]
    tts["TTS provider (machine, local, remote)"]
    play["Playout"]
  end
  store[("Transcript store")]
  agent["Agent via listen loop and speak tool"]
  rx --> vad
  rx --> stt
  cap --> capin
  spk --> attr
  stt --> attr
  capin --> attr
  attr --> store
  vad --> tm
  store --> agent
  agent -- "speak(text, urgency)" --> q
  q --> tm
  tm --> tts
  tts --> play
  play --> mic
  tm -- "barge-in stop" --> play
```

Design rules:

1. **Audio is always captured and VAD always runs**, whatever the hearing source. Turn-taking and barge-in depend on VAD, never on captions (`VA-VOICE-14`). Captions only replace STT, not VAD.
2. **The agent's own playout is never a participant.** The bot hears only remote participant audio; the turn manager also knows when its own playout is active and tags any segment that overlaps it and matches it as `origin: "self"` so it is excluded from what the agent hears (`VA-VOICE-02.AC3`).
3. **Turn-taking runs in VoxAgent, not in the harness.** The harness cannot react within the timing budget, so it only queues utterances with an urgency (§6).
4. **Providers are processes or remote services behind one contract** (§4). Which engines ship is decided in [decision 0007](../decisions/0007-local-speech.md), not here.

## 4. Contracts

### 4.1 Audio

```ts
/** PCM audio exchanged between the bot, VAD, providers and playout. */
interface AudioFormat {
  encoding: 'pcm_s16le';
  sampleRateHz: 16000 | 24000 | 48000; // providers declare which they accept; 16000 is the hearing default
  channels: 1;
}
interface AudioFrame {
  format: AudioFormat;
  /** Monotonic session clock, milliseconds since session start. */
  startMs: number;
  durationMs: number; // 20 ms frames on the hearing path
  data: Uint8Array;
}
```

### 4.2 Providers

```ts
type ProviderKind = 'machine' | 'local' | 'remote';
type Egress = 'none' | 'remote';

interface ProviderDescriptor {
  id: string; // stable, e.g. "local.parakeet-v3"; shown in the data-flow view (VA-PRIV-03)
  kind: ProviderKind;
  egress: Egress; // 'remote' for every remote provider; 'none' only if verified (VA-DEPLOY-15)
  languages: string[] | 'any'; // BCP-47
  requiresSecret: boolean; // the secret itself is never readable by agents (VA-AGENT-18)
  requiresDownload: boolean; // local models fetched on explicit opt-in (Q-20)
}

interface SttProvider {
  describe(): ProviderDescriptor & { streaming: boolean; acceptedFormats: AudioFormat[] };
  open(opts: { language: string | 'auto'; sessionId: string }): Promise<SttStream>;
}
interface SttStream {
  push(frame: AudioFrame): void;
  /** Ends input; resolves after the last 'final' event. */
  close(): Promise<void>;
  events: AsyncIterable<SttEvent>;
}
type SttEvent =
  | { type: 'draft'; segmentKey: string; text: string; startMs: number; endMs: number }
  | {
      type: 'final';
      segmentKey: string;
      text: string;
      startMs: number;
      endMs: number;
      language?: string;
      confidence?: number;
    }
  | { type: 'error'; code: ProviderErrorCode; retryable: boolean; message: string };

type ProviderErrorCode =
  | 'unavailable' // cannot start (missing model, binary, key, network)
  | 'auth' // rejected credentials
  | 'rate_limited'
  | 'unsupported_language'
  | 'internal';

interface TtsProvider {
  describe(): ProviderDescriptor & { streaming: boolean; outputFormats: AudioFormat[] };
  listVoices(): Promise<Voice[]>;
  /** Yields audio as soon as the first chunk is ready; aborting stops synthesis. */
  synthesize(
    req: { text: string; voiceId: string; language?: string },
    signal: AbortSignal,
  ): AsyncIterable<AudioFrame>;
}
interface Voice {
  id: string; // unique within the provider
  providerId: string;
  name: string;
  languages: string[];
  gender?: 'female' | 'male' | 'neutral';
}
```

A provider that does not stream (`streaming: false`) emits only `final` events (STT) or yields one chunk (TTS); the pipeline still works, with higher latency, and the latency metrics show it.

### 4.3 Transcript segment

```ts
interface Speaker {
  status: 'known' | 'unknown';
  participantId?: string; // platform participant handle, when the platform exposes one
  displayName?: string; // only when status is 'known'; never guessed
  kind?: 'human' | 'agent'; // 'agent' for VoxAgent agents and other known bots
}

interface TranscriptSegment {
  id: string; // stable across revisions
  sessionId: string;
  source: 'captions' | 'stt';
  providerId?: string; // for source 'stt'
  origin: 'participant' | 'self';
  speaker: Speaker;
  status: 'draft' | 'final';
  revision: number; // increments on every change; a final segment never changes again
  text: string;
  startMs: number;
  endMs: number;
  language?: string;
  addressedToAgent?: boolean; // set by the turn manager when the agent's name is detected
}
```

Segments with `origin: 'self'` are stored (they are what the agent said) but never returned by the listen loop as something to respond to.

### 4.4 Speak request and result

```ts
interface SpeakRequest {
  text: string; // 1 to 4000 characters
  urgency?: number; // 0 to 1, default 0.2
  voiceId?: string; // overrides the agent voice for this utterance only
  /** Drop the utterance if it has not started within this many ms. Default: staleAfterMs setting. */
  staleAfterMs?: number;
}
interface SpeakResult {
  utteranceId: string;
  outcome: 'spoken' | 'interrupted' | 'dropped_stale' | 'withdrawn' | 'denied' | 'failed';
  spokenText: string; // what was actually played (prefix of text when interrupted)
  stashedText?: string; // unspoken rest, when interrupted (VA-VOICE-16)
  waitedMs: number; // queue time before playout started
  error?: {
    code: ProviderErrorCode | 'too_long' | 'voice_unavailable' | 'session_ended';
    message: string;
  };
}
```

`speak` returns when the utterance ends (any outcome). A non-blocking variant that returns `utteranceId` at once is defined by the agent harness spec on top of this contract.

### 4.5 Turn events

The turn manager emits these to the transcript store, the UI and the live event stream (`VA-AGENT-11`):

```ts
type TurnEvent =
  | { type: 'speech_start'; atMs: number; speaker: Speaker }
  | { type: 'speech_end'; atMs: number; speaker: Speaker }
  | { type: 'agent_state'; atMs: number; state: AgentVoiceState }
  | {
      type: 'utterance';
      atMs: number;
      utteranceId: string;
      phase: 'queued' | 'started' | 'finished';
      outcome?: SpeakResult['outcome'];
    }
  | {
      type: 'hearing_warning';
      atMs: number;
      code: 'captions_stalled' | 'stt_error' | 'fallback_active';
      detail: string;
    };

type AgentVoiceState = 'idle' | 'listening' | 'yielding' | 'speaking' | 'interrupted';
```

`AgentVoiceState` is what the UI and avatar (`VA-PART-10`) show. `listening` means a human holds the floor; `yielding` means the agent has a queued utterance it is holding back (`VA-VOICE-15`).

## 5. Settings

Per agent, overridable per session. "Agent-settable" means the agent may change it through the preference tool (`VA-VOICE-23`, v1); all other settings change only through the operator surfaces.

| Key                        | Default               | Range / values                        | Agent-settable | Req.         |
| :------------------------- | :-------------------- | :------------------------------------ | :------------- | :----------- |
| `hearing.source`           | see §7.1              | `captions`, `stt`                     | no             | VOICE-01, 02 |
| `hearing.fallback`         | `stt` when configured | `stt`, `none`                         | no             | VOICE-01     |
| `stt.provider`             | see §7.1              | provider id                           | no             | VOICE-03     |
| `stt.onUnavailable`        | `fallback`            | `fail`, `fallback`                    | no             | VOICE-03     |
| `stt.fallbackProviders`    | `[]`                  | provider ids, in order                | no             | VOICE-03     |
| `language`                 | `en`                  | BCP-47 or `auto` (v1)                 | yes            | VOICE-06     |
| `tts.provider`             | the machine provider  | provider id                           | no             | VOICE-08     |
| `tts.voice`                | provider default      | voice id                              | yes            | VOICE-09     |
| `tts.onFailure`            | `fallback_then_chat`  | `fallback_then_chat`, `chat`, `drop`  | no             | VOICE-08     |
| `vad.threshold`            | 0.5                   | 0.1 to 0.9                            | no             | VOICE-11     |
| `vad.minSpeechMs`          | 200                   | 50 to 1000                            | no             | VOICE-11     |
| `vad.hangoverMs`           | 150                   | 50 to 1000                            | no             | VOICE-11     |
| `turn.silenceGapMs`        | 1400                  | 300 to 5000                           | yes            | VOICE-12     |
| `turn.namedSilenceGapMs`   | 1000                  | 200 to 5000, not above `silenceGapMs` | yes            | VOICE-12     |
| `turn.interruptThreshold`  | 0.5                   | 0 to 1 (1 means never)                | yes            | VOICE-13     |
| `turn.maxInterruptsPerMin` | 2                     | 0 to 10                               | no             | VOICE-13     |
| `turn.staleAfterMs`        | 30000                 | 2000 to 300000                        | yes            | VOICE-15     |
| `bargeIn.graceMs`          | 400                   | 0 to 3000                             | yes            | VOICE-14     |
| `bargeIn.backchannelMaxMs` | 600                   | 0 to 2000                             | yes            | VOICE-14     |
| `captions.stallWarnMs`     | 5000                  | 1000 to 30000                         | no             | VOICE-01     |
| `replay.windowMs` (v1)     | 45000                 | 0 to 300000 (0 = off)                 | yes            | VOICE-16     |
| `acks.mode` (v1)           | `short`               | `off`, `short`, `full`                | yes            | VOICE-17     |
| `listen.includeDrafts`     | `false`               | boolean                               | yes            | VOICE-04     |

Defaults for `silenceGapMs`, `namedSilenceGapMs`, `interruptThreshold` and `replay.windowMs` match Vibeconferencing ([inventory §2.3, §2.4](../research/vibe-conferencing-feature-inventory.md#23-voice-pipeline-stt-tts-vad-turn-taking)). `bargeIn.graceMs` is deliberately shorter than Vibeconferencing's 900 to 2400 ms, with `backchannelMaxMs` filtering short noises instead.

## 6. Requirements: MVP

### VA-VOICE-01 Hear through platform captions (MVP)

The agent MAY use the platform's live captions as its transcript source instead of an STT provider.

- **AC1** `hearing.source = captions` is accepted only on platforms whose adapter declares caption support; otherwise the setting is rejected with a reason naming the platform.
- **AC2** With captions as the source and no STT running, caption text becomes `TranscriptSegment`s with `source: 'captions'`, rewrites of the caption line update the same segment (`revision` increments) and the segment becomes `final` when the platform stops revising it or 2 s after its speaker's VAD `speech_end`, whichever is first.
- **AC3** If VAD detects participant speech for longer than `captions.stallWarnMs` with no new caption text, a `hearing_warning` with code `captions_stalled` is emitted and shown in the UI within 1 s of the threshold.
- **AC4** When AC3 fires and `hearing.fallback = stt` with a usable STT provider, the session switches to STT within 2 s, emits `fallback_active`, and the switch is visible in the data-flow view (`VA-PRIV-03`).
- **AC5** No audio is sent to any STT provider while captions are the source and no fallback is active.

### VA-VOICE-02 Hear from captured audio (MVP)

- **AC1** With `hearing.source = stt`, remote participant audio is captured from the meeting and streamed to the configured STT provider as `AudioFrame`s of 20 ms, on every MVP platform (Google Meet, `VA-JOIN-01`).
- **AC2** The pipeline is verified with at least one provider of each kind (machine, local, remote) in the provider conformance suite (§10).
- **AC3** The agent's own speech never appears in what the listen loop returns: segments overlapping the agent's playout that match the spoken text are stored with `origin: 'self'`. Test: the agent speaks a known sentence in a call with no other speech; zero `participant` segments result.
- **AC4** Overlapping speakers produce separate segments when the platform exposes separate speaker signals; otherwise one segment with `speaker.status: 'unknown'`.

### VA-VOICE-03 Pluggable STT providers (MVP)

- **AC1** Every STT provider implements `SttProvider` (§4.2) and passes the conformance suite (§10).
- **AC2** Changing `stt.provider` takes effect for the next session without a restart of the service or a rebuild; changing it during a session takes effect within 2 s, with no segment lost (the old stream is closed after the new one starts).
- **AC3** At session start, if the provider fails to open: with `stt.onUnavailable = fail` the session does not join and reports the failure reason `stt_unavailable` (meeting join spec); with `fallback` the next provider in `stt.fallbackProviders` is tried, then captions if supported, and a `hearing_warning` is emitted.
- **AC4** A provider `error` event mid-session is shown as a session warning within 1 s. Retryable errors are retried with backoff (0.5, 1, 2, 4 s, then fallback); `auth` errors are not retried.
- **AC5** Provider secrets are stored as secrets (`VA-AGENT-18`) and never appear in logs, events or errors.

### VA-VOICE-04 Streaming transcripts (MVP)

- **AC1** With a streaming provider, a `draft` segment is visible in the UI and through the API while the speaker is still talking, at most 1.0 s (p50) after the speech it covers.
- **AC2** Each segment becomes `final` at most 0.5 s (p50, local provider on reference hardware, §8) after its `speech_end`.
- **AC3** By default (`listen.includeDrafts = false`) the listen loop returns only `final` segments. With `true` it also returns drafts, each marked `status: 'draft'`.
- **AC4** A `final` segment never changes. A draft may change text, speaker and timing; its `id` stays the same.
- **AC5** The MCP tool documentation states that drafts may change and that irreversible actions must wait for final text (agent harness spec).

### VA-VOICE-05 Speaker attribution (MVP)

- **AC1** Every segment carries a `Speaker`. `displayName` is set only when the platform's speaker signal for the segment's time span identifies exactly one participant; otherwise `status: 'unknown'`.
- **AC2** No attribution is ever inferred from voice similarity, prior turns or text content in MVP. Test: two participants with crosstalk; any segment where both speaker signals are active is `unknown`.
- **AC3** Duplicate display names keep distinct `participantId`s where the platform exposes them.
- **AC4** The share of `unknown` segments per session is recorded as a metric (`VA-OBS-06`), with no names in the metric.
- **AC5** Display names never appear in analytics events (`VA-OBS-04`).

### VA-VOICE-08 Pluggable TTS providers (MVP)

- **AC1** Every TTS provider implements `TtsProvider` (§4.2) and passes the conformance suite (§10).
- **AC2** A fresh install on macOS and Linux speaks with no API key and no download, using a `machine` provider (§7.2).
- **AC3** Changing `tts.provider` is a setting, applied from the next utterance.
- **AC4** If synthesis fails mid-utterance with `tts.onFailure = fallback_then_chat`, the remaining text is synthesised by the machine provider; if that also fails, the remaining text is posted to meeting chat when the agent has the chat scope (`VA-AGENT-15`), else the result is `failed`. `spokenText` and `error` in `SpeakResult` say what happened.
- **AC5** Requests longer than 4000 characters are rejected with `too_long` before anything is played. Text is synthesised sentence by sentence, so length does not delay the first audio.

### VA-VOICE-09 List and switch voices (MVP)

- **AC1** `listVoices` returns the voices of every configured TTS provider, with provider id and languages.
- **AC2** Setting `tts.voice` (by the operator, or by the agent through its voice tool) applies from the next utterance; an utterance in progress is not affected.
- **AC3** An unknown voice id is rejected with `voice_unavailable` and the current voice is kept.
- **AC4** Two agents in one call can use different voices.

### VA-VOICE-11 Voice activity detection (MVP)

- **AC1** VAD runs locally on the captured participant audio for every session, whatever `hearing.source` is, and never sends audio anywhere.
- **AC2** `speech_start` is emitted at most 250 ms (p95) after speech onset in the reference test set (§10), and `speech_end` at most `vad.hangoverMs` + 100 ms after offset.
- **AC3** `vad.threshold`, `vad.minSpeechMs` and `vad.hangoverMs` are settings with the defaults in §5, documented in the timing playbook (`VA-DOCS-10`).
- **AC4** Keyboard clicks and steady background noise in the test set produce no `speech_start` at the default threshold (false-start rate at most 1 per minute of noise).
- **AC5** The agent's own playout does not trigger `speech_start` (it is not in the remote audio, §3 rule 2).

### VA-VOICE-12 Silence-based turn-taking (MVP)

- **AC1** In active mode (`VA-PART-01`), a queued utterance with urgency below `turn.interruptThreshold` starts only after no participant speech for `turn.silenceGapMs`, or `turn.namedSilenceGapMs` when the last human segment has `addressedToAgent: true`.
- **AC2** Measured from `speech_end` to playout start, the wait equals the configured gap within ±100 ms plus TTS first-audio time.
- **AC3** A non-urgent utterance never starts while a `speech_start` without a matching `speech_end` is open. Test: 1000 scripted turns, zero overlaps caused by a non-urgent utterance.
- **AC4** `addressedToAgent` is set when the segment text contains the agent's name or a configured alias (case- and punctuation-insensitive, whole words). When two agents in the call share a name, neither is treated as named.
- **AC5** Passive and silent modes change only what the agent is woken for and whether it may speak (participation spec); the gaps above still apply when it speaks.

### VA-VOICE-13 Urgency-aware speaking (MVP)

- **AC1** `SpeakRequest.urgency` defaults to 0.2. Values outside 0 to 1 are rejected.
- **AC2** Urgency at or above `turn.interruptThreshold` starts playout without waiting for a gap, unless the agent lacks the `interrupt` scope (`VA-AGENT-15`), in which case it is treated as non-urgent and the result records that the scope was missing.
- **AC3** At most `turn.maxInterruptsPerMin` interrupting utterances per agent per rolling minute; further urgent requests are downgraded to non-urgent and the downgrade is logged.
- **AC4** Queue order: higher urgency first, then request time.

### VA-VOICE-14 Barge-in (MVP)

- **AC1** When participant `speech_start` occurs during the agent's playout and the speech lasts longer than `bargeIn.backchannelMaxMs`, playout stops at most `bargeIn.graceMs` + 150 ms after the speech start (p95). The stop is driven by VAD only.
- **AC2** Speech shorter than `bargeIn.backchannelMaxMs` that ends within the grace does not stop the agent.
- **AC3** An interrupted utterance returns `outcome: 'interrupted'`, the text actually played in `spokenText` (to the nearest sentence or word boundary the provider reports) and the rest in `stashedText`.
- **AC4** The time from human speech start to agent silence is recorded per event (`VA-OBS-06`).
- **AC5** Another agent's speech counts as participant speech for barge-in; floor control between agents is in the participation spec (`VA-PART-17`, v1).

### VA-VOICE-15 Yielding state (MVP)

- **AC1** While an utterance is queued and cannot start because a participant holds the floor, `AgentVoiceState` is `yielding`; the UI shows it within 200 ms.
- **AC2** While the agent is `yielding`, a final segment that names the agent or says "go ahead" or "go on" starts the held utterance after `turn.namedSilenceGapMs` instead of `turn.silenceGapMs`.
- **AC3** An utterance not started within its `staleAfterMs` returns `dropped_stale`; the agent may re-request it.
- **AC4** The agent can withdraw a queued utterance (result `withdrawn`).

### VA-VOICE-22 Published latency budget (MVP)

- **AC1** Each stage in §8 is measured per turn and exposed as a metric (`VA-OBS-06`), with labels for provider id, provider kind and platform, and no content.
- **AC2** The release checklist runs the latency benchmark (§10) on the reference hardware and publishes p50 and p95 per stage and per provider kind in the docs.
- **AC3** Harness think time is measured and reported separately and is excluded from VoxAgent's own budget.
- **AC4** A release whose VoxAgent-owned p50 exceeds the §8 budget by more than 20 % is flagged in the release notes.

## 7. Defaults that need a choice

### 7.1 Hearing source on a fresh install

A fresh install has no STT model downloaded (Q-20: explicit opt-in) and Linux has no OS speech recogniser. So:

| Situation                                                   | `hearing.source`                                                                             | `stt.provider`         |
| :---------------------------------------------------------- | :------------------------------------------------------------------------------------------- | :--------------------- |
| macOS with an on-device machine STT that has `egress: none` | `stt`                                                                                        | that machine provider  |
| A local model has been downloaded                           | `stt`                                                                                        | that local provider    |
| Otherwise, on a platform with captions                      | `captions`                                                                                   | none (fallback `none`) |
| Otherwise                                                   | session refuses to join with `stt_unavailable` and points to the setup wizard (`VA-DOCS-01`) |                        |

A machine provider whose OS engine may use the network (for example Apple's older recogniser, see [decision 0007](../decisions/0007-local-speech.md)) is declared `egress: remote` and is never chosen by default.

### 7.2 Voice on a fresh install

The default TTS provider is the OS voice: `machine` on macOS (system voices) and on Linux (the system speech synthesiser). Remote providers are never defaults.

## 8. Latency budget

Response latency is measured from the human's `speech_end` to the first audio frame of the agent's reply reaching the virtual microphone. It has three parts: the deliberate silence gap (a setting), harness think time (not VoxAgent's), and VoxAgent's own stages, which are budgeted:

| Stage                                                          | Metric (seconds histogram)           | MVP budget p50 / p95 (local providers) |
| :------------------------------------------------------------- | :----------------------------------- | :------------------------------------- |
| VAD detects speech end                                         | `voxagent_vad_end_seconds`           | 0.25 / 0.35                            |
| STT final after speech end                                     | `voxagent_stt_final_seconds`         | 0.50 / 0.90                            |
| Listen loop delivers to the harness                            | `voxagent_listen_deliver_seconds`    | 0.05 / 0.10                            |
| Harness think (reported, not budgeted)                         | `voxagent_harness_think_seconds`     | n/a                                    |
| TTS first audio after `speak`                                  | `voxagent_tts_first_audio_seconds`   | 0.40 / 0.80                            |
| Playout to the meeting                                         | `voxagent_playout_seconds`           | 0.15 / 0.25                            |
| **VoxAgent-owned total** (excludes gap and think)              | `voxagent_response_overhead_seconds` | **1.35 / 2.40**                        |
| Barge-in: human speech start to agent silence (excludes grace) | `voxagent_bargein_stop_seconds`      | 0.10 / 0.15                            |

Remote provider budgets are published from measurements, not promised. Reference hardware: an Apple Silicon laptop (M1 or later, 16 GB) and a Linux x64 machine with 8 cores and no GPU; the benchmark runs on both. Metric names are binding for the analytics/metrics spec.

## 9. Assumptions on open questions

| Q    | Assumption in this spec                                                                                                                                                                                                                     |
| :--- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Q-17 | Answered 2026-11-28: only meeting audio is captured; the laptop's own microphone is not a hearing source in MVP or v1. Platform-hosted direct conversations (meeting join spec `VA-JOIN-23`, v1) are heard the same way, from the platform. |
| Q-20 | Local models are downloaded only after explicit opt-in, so the fresh-install defaults in §7 use no model.                                                                                                                                   |
| Q-21 | Windows is out of scope; "machine provider" means macOS and Linux only.                                                                                                                                                                     |

## 10. Verification

- **Provider conformance suite:** for each STT provider, a fixed set of recorded clips (clean speech, crosstalk, noise only, a non-default language) checks event order (drafts before final, finals immutable), error codes, and `close()` semantics; for each TTS provider, voice listing, abort mid-synthesis, and first-chunk timing. Remote providers run against recorded fixtures in CI and live only with credentials (skipped with a `::warning::` when absent).
- **Turn-taking simulator:** a deterministic clock drives scripted VAD events and speak requests through the turn manager; it covers every transition in §11 and the ACs of `VA-VOICE-12` to `15`.
- **Latency benchmark:** a scripted call on the reference hardware, 100 turns, reporting each §8 metric.
- Requirement-to-test traceability: each test names the AC it covers (`VA-VOICE-14.AC2`).

## 11. Turn state machine

```mermaid
stateDiagram-v2
  [*] --> Idle
  Idle --> HumanSpeaking: VAD speech start
  HumanSpeaking --> Idle: VAD speech end and gap elapsed
  Idle --> Speaking: queued utterance and floor free
  HumanSpeaking --> Yielding: utterance queued, urgency below threshold
  Yielding --> Speaking: gap elapsed, or invited by name or "go ahead"
  Yielding --> Idle: utterance stale or withdrawn
  HumanSpeaking --> Speaking: urgency at or above threshold and interrupt allowed
  Speaking --> BargeIn: human speech longer than back-channel minimum
  BargeIn --> Speaking: human stops within grace
  BargeIn --> Interrupted: grace elapsed
  Interrupted --> HumanSpeaking: playout stopped, rest stashed
  Speaking --> Idle: utterance finished
```

`Idle` and `HumanSpeaking` map to `AgentVoiceState` `idle` and `listening`; the others map one to one.

## 12. Requirements: v1

### VA-VOICE-06 Language selection and auto-detect (v1)

- **AC1** `language` accepts a BCP-47 tag or `auto`; a tag the STT provider does not support is rejected with `unsupported_language`.
- **AC2** With `auto`, the detected language is recorded on each final segment and shown in the UI.
- **AC3** When the TTS voice lacks the session language, the UI warns and the agent keeps its voice.

### VA-VOICE-10 Streaming speech (v1)

- **AC1** The agent harness surface accepts a reply as a stream of text chunks; playout of the first complete sentence starts before the stream ends.
- **AC2** First-audio time and full-reply time are separate metrics.
- **AC3** Barge-in during a streamed reply stops playout and cancels the rest of the stream; the unspoken text is stashed.

### VA-VOICE-16 Stash and replay interrupted speech (v1)

- **AC1** `stashedText` from an interrupted utterance is kept for `replay.windowMs`.
- **AC2** Within the window, "go on" or the agent's own replay request plays the stash; after it, the stash is deleted.
- **AC3** Stashes are session data and are deleted with the session (`VA-PRIV-04`).

### VA-VOICE-17 Short acknowledgements (v1)

- **AC1** `acks.mode`: `off` plays nothing; `short` plays a non-verbal or one-word acknowledgement when the agent has been addressed and has not spoken within 1.5 s; `full` also allows a short phrase ("Let me check").
- **AC2** Acknowledgements are played only for segments with `addressedToAgent: true`.

### VA-VOICE-18 Two-phase reply (v1)

- **AC1** The harness setup (`VA-AGENT-07`) and the MCP prompts (`VA-AGENT-14`) include guidance to speak a short line first, then the answer.
- **AC2** The scripted harness call (agent harness spec) checks that a first utterance of at most 12 words precedes the substantive answer.

### VA-VOICE-23 Agent tunes its own timing (v1)

- **AC1** Only settings marked agent-settable in §5 can be changed through the agent's preference tool; any other key is rejected with `not_agent_settable`.
- **AC2** Changes are logged with the requesting participant (if the request came from meeting speech) and are subject to the `settings` scope (`VA-AGENT-15`).
- **AC3** Values are clamped to the ranges in §5.

## 13. Later (not specified)

| ID          | Feature                                  | Prerequisite before specifying                              |
| :---------- | :--------------------------------------- | :---------------------------------------------------------- |
| VA-VOICE-07 | Live translation                         | `VA-VOICE-06` shipped.                                      |
| VA-VOICE-19 | Fast tier for timing and addressing      | Latency benchmark data from `VA-VOICE-22`.                  |
| VA-VOICE-20 | Realtime speech-to-speech provider mode  | Privacy review: all participant audio goes to one provider. |
| VA-VOICE-21 | Addressee detection in multi-human calls | Attribution data from `VA-VOICE-05`.                        |

## 14. Traceability

| ID          | Tier  | Sections           |
| :---------- | :---- | :----------------- |
| VA-VOICE-01 | MVP   | §3, §4.3, §6, §7.1 |
| VA-VOICE-02 | MVP   | §3, §4.1, §6       |
| VA-VOICE-03 | MVP   | §4.2, §6, §10      |
| VA-VOICE-04 | MVP   | §4.3, §6           |
| VA-VOICE-05 | MVP   | §4.3, §6           |
| VA-VOICE-06 | v1    | §12                |
| VA-VOICE-07 | later | §13                |
| VA-VOICE-08 | MVP   | §4.2, §6, §7.2     |
| VA-VOICE-09 | MVP   | §4.2, §6           |
| VA-VOICE-10 | v1    | §12                |
| VA-VOICE-11 | MVP   | §3, §6             |
| VA-VOICE-12 | MVP   | §5, §6, §11        |
| VA-VOICE-13 | MVP   | §4.4, §6           |
| VA-VOICE-14 | MVP   | §4.4, §6, §11      |
| VA-VOICE-15 | MVP   | §4.5, §6, §11      |
| VA-VOICE-16 | v1    | §12                |
| VA-VOICE-17 | v1    | §12                |
| VA-VOICE-18 | v1    | §12                |
| VA-VOICE-19 | later | §13                |
| VA-VOICE-20 | later | §13                |
| VA-VOICE-21 | later | §13                |
| VA-VOICE-22 | MVP   | §8, §10            |
| VA-VOICE-23 | v1    | §5, §12            |
