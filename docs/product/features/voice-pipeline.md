# Voice pipeline

How the agent hears, decides when to talk, speaks and gets interrupted. IDs `VA-VOICE-*` from the [feature matrix](../feature-matrix.md#voice-voice-pipeline).

The two reference products take opposite approaches. Vibeconferencing hears through the platform's live captions and has a rich turn-taking model (about 70 timing settings, modes, yielding, urgency) but measures 3-5 s for a substantive reply ([VC §2.3][vc-voice]). Vexa runs its own Whisper STT with draft-then-confirmed segments and per-platform speaker attribution, but its open-core 0.12 cannot speak ([VX §3][vx-stt], [VX §5][vx-speak]). VoxAgent aims to combine both: its own hearing and Vibeconferencing's conversational behaviour, with lower latency.

The owner requires STT and TTS to be pluggable across three kinds of provider: **machine** (tools that come with the OS), **local** (models running on the operator's hardware) and **remote** (hosted APIs). Which engines ship by default is decided in decision records, not here.

## MVP

### VA-VOICE-01 Hear through platform captions

- **What:** Where the meeting platform offers live captions, the agent can use them as its transcript, with no STT engine running.
- **Why:** Vibeconferencing's primary method; it costs nothing and needs no model ([VC §2.3][vc-voice]).
- **User story:** As an operator on a low-power machine, my agent can follow a Meet call without running a speech model.
- **Acceptance sketch:** Selectable per agent where the platform supports it. If captions stop (for example a pop-up turns them off, which Vibeconferencing calls "bots going deaf", [VC §3][vc-gaps]), the session shows a warning within seconds and, if configured, falls back to VA-VOICE-02.
- **Edge cases:** Caption language differs from speech. Caption text arrives late or rewritten. Platforms with no captions.
- **Privacy:** Captions are produced by the meeting platform, so no extra party hears the audio.

### VA-VOICE-02 Hear from captured audio

- **What:** VoxAgent captures the meeting audio and transcribes it with the configured STT provider.
- **Why:** Captions vary by platform, language and availability; Vexa shows that own STT works across platforms ([VX §3][vx-stt]); Vibeconferencing only does this for WhatsApp, Telegram and phone ([VC §1][vc-sum]).
- **User story:** As an operator, my agent hears the call even when captions are off or unsupported.
- **Acceptance sketch:** Works on every MVP platform with at least one provider of each kind (machine, local, remote) available to configure.
- **Edge cases:** Several people speaking at once. Music or screen-share audio. The agent's own voice in the mix (must not transcribe itself as a participant).
- **Privacy:** With a remote provider, participant audio leaves the machine; the session shows this (VA-PRIV-03).

### VA-VOICE-03 Pluggable STT providers

- **What:** The operator chooses the STT provider per agent or per deployment: a machine tool, a local model or a remote service.
- **Why:** Owner constraint. Vexa accepts any OpenAI-compatible transcription endpoint ([VX §3][vx-stt]); Vibeconferencing plans several engines ([VC §2.3][vc-voice]).
- **User story:** As a privacy-conscious operator, I run STT locally; as an operator on a laptop, I use a remote service.
- **Acceptance sketch:** Switching provider is a setting, not a rebuild. Provider errors surface as session warnings. The provider contract is defined in the spec.
- **Edge cases:** Provider unavailable at join time (fail or fall back, per setting). Provider rate limits mid-call.
- **Privacy:** Provider keys are secrets, hidden from agents (VA-AGENT-18).

### VA-VOICE-04 Streaming transcripts

- **What:** Speech appears as draft text while someone is talking and is then confirmed; the agent can act on drafts or wait for confirmed text.
- **Why:** Vexa's draft-then-confirmed segments ([VX §3][vx-stt]); latency is Vibeconferencing's largest recorded gap ([VC §3][vc-gaps]).
- **User story:** As a participant, the agent answers soon after I stop talking, not seconds later.
- **Acceptance sketch:** Drafts are visible in the UI and to the agent while a person is still speaking. Target latencies are set in the spec and measured (VA-VOICE-22).
- **Edge cases:** A draft changes meaning when confirmed (the agent must not act irreversibly on a draft).
- **Privacy:** As VA-VOICE-02.

### VA-VOICE-05 Speaker attribution

- **What:** Each transcript segment says who spoke it, or says plainly that the speaker is unknown.
- **Why:** The agent needs to know who asked. Vexa attributes per platform and leaves the speaker empty rather than guessing (4-7 % unnamed under heavy crosstalk) ([VX §3][vx-stt]); Vibeconferencing's multi-human attribution is open research ([VC §2.9][vc-multi]).
- **User story:** As a participant, when I ask "what did Sam just say?", the agent knows which words were Sam's.
- **Acceptance sketch:** On Meet (MVP), segments carry the participant's display name when known and "unknown" otherwise; never a guessed name. The unknown rate is measured.
- **Edge cases:** Several people on one microphone. Participants with duplicate names. Phone dial-ins.
- **Privacy:** Participant names are personal data; they stay in the transcript store and never in analytics (VA-OBS-04).

### VA-VOICE-08 Pluggable TTS providers

- **What:** The operator chooses the voice provider: OS voices, a local engine or a remote service.
- **Why:** Owner constraint; Vibeconferencing ships OS voices by default with local and remote options ([VC §2.3][vc-voice]). Speaking is the largest gap in Vexa's open core ([VX §13][vx-gaps]).
- **User story:** As an operator, my agent speaks with an OS voice out of the box, and I can switch to a better local or hosted voice.
- **Acceptance sketch:** A fresh install speaks with no API key. Switching provider is a setting.
- **Edge cases:** Provider fails mid-sentence (fall back or post the text to chat, per setting). Very long replies.
- **Privacy:** With a remote provider, the agent's words (which may quote participants) leave the machine; shown per VA-PRIV-03.

### VA-VOICE-09 List and switch voices

- **What:** The agent and the operator can list available voices and change the agent's voice, including during a call.
- **Why:** Parity: `list_voices` and `set_voice` ([VC §2.3][vc-voice]). Distinct voices tell agents apart in multi-agent calls.
- **User story:** As a participant, I ask the agent to "use a slower voice" and it does.
- **Acceptance sketch:** Voice is a per-agent setting; a change applies from the next utterance.
- **Edge cases:** Requested voice not available on this machine.
- **Privacy:** None.

### VA-VOICE-11 Voice activity detection

- **What:** VoxAgent detects when people start and stop speaking from the audio, with tunable sensitivity.
- **Why:** Vibeconferencing detects speech from page changes, which its own issue calls a latency floor, and the raw layer is not tunable ([VC §2.3][vc-voice]).
- **User story:** As a participant, the agent notices I have started talking within a fraction of a second.
- **Acceptance sketch:** Speech start and end are detected from audio on every MVP platform; sensitivity is a setting with a documented default; detection latency is measured (VA-OBS-06).
- **Edge cases:** Background noise, keyboard sounds, the agent's own voice.
- **Privacy:** Local processing only.

### VA-VOICE-12 Silence-based turn-taking

- **What:** In active mode the agent replies after a pause of a configurable length, shorter when it was addressed by name.
- **Why:** Parity: defaults 1.4 s, 1.0 s when named ([VC §2.3][vc-voice]).
- **User story:** As a participant, the agent does not talk over me, and answers quickly when I address it.
- **Acceptance sketch:** Both gaps are settings with documented defaults; the agent never starts a non-urgent utterance while someone is speaking.
- **Edge cases:** Long thinking pauses mid-sentence. Names that sound like other words. Several agents with similar names.
- **Privacy:** None.

### VA-VOICE-13 Urgency-aware speaking

- **What:** When the agent asks to speak it gives an urgency; low urgency waits for a gap, high urgency may interrupt.
- **Why:** Parity: `speak(urgency 0-1)`, 0.5 or more may interrupt ([VC §2.3][vc-voice]).
- **User story:** As a participant, the agent interrupts only for something important ("the deploy is failing right now").
- **Acceptance sketch:** Urgency is part of the speak tool; the interrupt threshold is a setting; the permission model can forbid interrupting (VA-AGENT-15).
- **Edge cases:** An agent that marks everything urgent (rate limit or cap, decided in the spec).
- **Privacy:** None.

### VA-VOICE-14 Barge-in

- **What:** When a human starts talking while the agent speaks, the agent stops after a short configurable grace.
- **Why:** Parity; Vibeconferencing keeps talking 0.9-2.4 s scaled by urgency and documents this as not true duplex ([VC §2.4][vc-int]).
- **User story:** As a participant, I can cut the agent off just by talking.
- **Acceptance sketch:** Grace is a setting; time from human speech start to agent silence is measured and reported (VA-OBS-06). The stop must not depend on captions.
- **Edge cases:** Short back-channel noises ("mm-hmm") that should not stop the agent. Another agent talking.
- **Privacy:** None.

### VA-VOICE-15 Yielding state

- **What:** When the agent has something to say but a human is talking, it holds back and shows a visible "wants to speak" state.
- **Why:** Parity: the 🙋 yielding state ([VC §1][vc-sum]).
- **User story:** As a participant, I can see the agent has something to add and invite it in.
- **Acceptance sketch:** The state shows in the UI and, where available, on the avatar (VA-PART-10); saying the agent's name or "go ahead" lets it speak.
- **Edge cases:** The point becomes stale while waiting (the agent may drop it).
- **Privacy:** None.

### VA-VOICE-22 Published latency budget

- **What:** A documented end-to-end latency budget (speech ends to agent speech starts) broken into stages, measured on every release.
- **Why:** Neither product publishes a product-level number; Vibeconferencing has author measurements only ([VC §2.3][vc-voice], [VX §13][vx-gaps]).
- **User story:** As an operator choosing providers, I can see how each choice affects response time.
- **Acceptance sketch:** The spec sets the budget per stage; metrics expose each stage (VA-OBS-06); the docs publish measured numbers per provider kind.
- **Edge cases:** Agent "thinking" time depends on the harness and model; it is measured separately from VoxAgent's own stages.
- **Privacy:** Timings only; no content.

## v1

### VA-VOICE-06 Language selection and auto-detect

- **What:** Set the meeting language, or let VoxAgent detect it.
- **Why:** Vexa detects or forces language per window; Vibeconferencing sets caption language reliably on Meet only ([VX §3][vx-stt], [VC §2.3][vc-voice]).
- **User story:** As a team that meets in Spanish, the agent understands and answers in Spanish.
- **Acceptance sketch:** Language is a per-agent and per-session setting; detection results are visible.
- **Edge cases:** Code-switching mid-sentence. TTS voice lacks the language.
- **Privacy:** None.

### VA-VOICE-10 Streaming speech

- **What:** The agent starts speaking the first sentence while the rest of the reply is still being generated.
- **Why:** Vibeconferencing measures about 2.4-3.2 s to first streamed sentence ([VC §2.3][vc-voice]); streaming is the main lever on perceived latency.
- **User story:** As a participant, the agent starts answering within about a second of its turn.
- **Acceptance sketch:** First-audio time is measured separately from full-reply time.
- **Edge cases:** The agent revises its answer mid-stream. Barge-in during a streamed reply.
- **Privacy:** As VA-VOICE-08.

### VA-VOICE-16 Stash and replay interrupted speech

- **What:** When the agent is interrupted, the unspoken rest is kept; after a gap it may offer to finish.
- **Why:** Parity: replays within 45 s ([VC §2.4][vc-int]).
- **User story:** As a participant who interrupted, I can say "go on" and the agent finishes its point.
- **Acceptance sketch:** Replay window is a setting; stale stashes are dropped.
- **Edge cases:** The conversation has moved on.
- **Privacy:** Stashed text is session data, deleted with the session.

### VA-VOICE-17 Short acknowledgements

- **What:** Optional brief sounds or words ("Mm-hmm", "Let me check") while the agent works on a reply.
- **Why:** Parity; Vibeconferencing found some redundant and made them configurable ([VC §1][vc-sum]).
- **User story:** As a participant, I know the agent heard me during a long pause.
- **Acceptance sketch:** Off, short-only or full, per agent.
- **Edge cases:** Acknowledging speech that was not for the agent.
- **Privacy:** None.

### VA-VOICE-18 Two-phase reply

- **What:** The agent gives a short spoken line at once, then the substantive answer.
- **Why:** Parity: enforced by Vibeconferencing's skill prompt ([VC §1][vc-sum]).
- **User story:** As a participant, I hear "Let me look at the logs" immediately, then the finding.
- **Acceptance sketch:** Shipped as guidance in the harness setup (VA-AGENT-07) and the MCP prompts (VA-AGENT-14).
- **Edge cases:** Harnesses that ignore the guidance.
- **Privacy:** None.

### VA-VOICE-23 Agent tunes its own timing

- **What:** Participants can ask the agent to change its behaviour ("wait longer before answering") and it adjusts the matching setting.
- **Why:** Parity: preferences are tools the agent can call ([VC §2.7][vc-tools]).
- **User story:** As a participant, I fix an over-eager agent by asking it.
- **Acceptance sketch:** Only timing and behaviour settings are agent-changeable; secrets, permissions and allowlists never are (VA-AGENT-15, VA-PRIV-07).
- **Edge cases:** A participant who is not the operator asks for a change (allowed or not per the permission model).
- **Privacy:** None.

## Later

| ID          | Feature                                  | Note                                                                 |
| :---------- | :--------------------------------------- | :------------------------------------------------------------------- |
| VA-VOICE-07 | Live translation                         | Undocumented in Vexa ([VX §3][vx-stt]).                              |
| VA-VOICE-19 | Fast tier for timing and addressing      | Experimental upstream; measure first ([VC §2.3][vc-voice]).          |
| VA-VOICE-20 | Realtime speech-to-speech provider mode  | Sends all participant audio to one provider ([VC §2.10][vc-safety]). |
| VA-VOICE-21 | Addressee detection in multi-human calls | Open research upstream ([VC §2.9][vc-multi]).                        |

[vc-sum]: ../../research/vibe-conferencing-feature-inventory.md#1-summary-table
[vc-voice]: ../../research/vibe-conferencing-feature-inventory.md#23-voice-pipeline-stt-tts-vad-turn-taking
[vc-int]: ../../research/vibe-conferencing-feature-inventory.md#24-interruptions
[vc-tools]: ../../research/vibe-conferencing-feature-inventory.md#27-tools-and-mcp
[vc-multi]: ../../research/vibe-conferencing-feature-inventory.md#29-multi-agent--multi-human-rooms
[vc-safety]: ../../research/vibe-conferencing-feature-inventory.md#210-permissions-and-safety
[vc-gaps]: ../../research/vibe-conferencing-feature-inventory.md#3-ux-observations-strengths-gaps
[vx-stt]: ../../research/vexa-feature-inventory.md#3-stt-diarization-languages-translation
[vx-speak]: ../../research/vexa-feature-inventory.md#5-bot-speaking-tts-interactive-acts-translation-output
[vx-gaps]: ../../research/vexa-feature-inventory.md#13-gaps-and-weaknesses-voxagent-could-beat
