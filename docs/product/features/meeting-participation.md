# Meeting participation

What the agent does once it is in the call: how present it is, how it uses chat, the whiteboard, screen share and its camera, what it remembers, and how several agents share a room. IDs `VA-PART-*` from the [feature matrix](../feature-matrix.md#part-meeting-participation).

Vibeconferencing's headline is "Don't meet about the work. Do the work in the meet": the agent builds visible artefacts during the call through a shared whiteboard and a browser in the screen share ([VC §3][vc-gaps]). Vexa's open core is a transcription service; chat, screen share and avatar are planned or retiring there ([VX §5][vx-speak]). VoxAgent targets Vibeconferencing's participation features, without its dependence on a vendor-hosted backend.

## MVP

### VA-PART-01 Modes: active, passive, silent

- **What:** Active: the agent may speak at any pause. Passive: it speaks only when named (or messaged). Silent: it never speaks aloud but can still listen, chat (if allowed) and work.
- **Why:** Parity: 🙂 active, 🤐 passive, 😶 silent ([VC §1][vc-sum], [VC §2.11][vc-ui]).
- **User story:** As a participant, I can say "go quiet unless I ask you" and the agent switches to passive.
- **Acceptance sketch:** Mode is visible to everyone in the call (state, avatar or chat), can be changed by voice, chat, UI or tool, and the change is logged.
- **Edge cases:** Name mentioned in passing ("I told Claude yesterday"). Silent mode and urgent information (may it chat? per permissions).
- **Privacy:** Silent mode still listens; the disclosure (VA-PRIV-01) says so.

### VA-PART-02 Read and send in-call chat

- **What:** The agent reads the meeting chat and can post to it; a chat message can wake the agent like speech.
- **Why:** Parity: `read_chat` and `send_chat` ([VC §2.7][vc-tools]); Vexa's chat is planned ([VX §5][vx-speak]). Chat carries links, code and replies that should not be spoken.
- **User story:** As a participant, I ask for the PR link and the agent pastes it in chat instead of reading it out.
- **Acceptance sketch:** Works on every MVP platform; messages carry sender and time; sending is a permission scope (VA-AGENT-15).
- **Edge cases:** Long messages (split). Platform chat limits. Private messages to the agent.
- **Privacy:** Chat is part of the meeting record and treated like transcript text.

### VA-PART-03 Transcript of the call

- **What:** A running transcript (speech and chat, with speakers) that the agent can read from any point, and the operator can view and export.
- **Why:** Parity: `read_transcripts(since)` and Vexa's transcript API ([VC §2.8][vc-mem], [VX §4][vx-deliv]). Basis for memory and notes.
- **User story:** As an agent, after thinking for a while I catch up on what was said meanwhile; as an operator, I review the transcript after the call.
- **Acceptance sketch:** Readable by time or segment; kept per the retention setting (VA-PRIV-05); deletable (VA-PRIV-04).
- **Edge cases:** Corrections to draft segments (VA-VOICE-04). Very long meetings.
- **Privacy:** The transcript is the most sensitive data VoxAgent holds: stored only on the operator's deployment, never in analytics (VA-OBS-04).

## v1

### VA-PART-04 Private note to the agent

- **What:** The operator sends the agent a private message during the call that participants do not see.
- **Why:** Parity: "Whisper to Bot" ([VC §1][vc-sum]).
- **User story:** As an operator, I tell my agent "don't mention the reorg" without saying it aloud.
- **Acceptance sketch:** Sent from the UI or tray; reaches the agent marked as from the operator, distinct from meeting input (VA-AGENT-16).
- **Privacy:** Never posted to the meeting.

### VA-PART-05 Shared whiteboard

- **What:** A board the agent writes (Markdown, Mermaid diagrams, images) and shows in the call; participants can open it by link.
- **Why:** Parity with Vibeconferencing's persistent whiteboard ([VC §2.6][vc-screen]). Theirs is stored on their hosted service; ours on the operator's deployment (VA-DEPLOY-16).
- **User story:** As a participant, I watch the agent draw the architecture we are discussing.
- **Acceptance sketch:** Board link works for participants the operator allows; boards outlive the call and are deletable.
- **Edge cases:** Participants without access to the operator's network (link sharing needs a reachable backend; documented).
- **Privacy:** Boards may contain meeting content; access control and retention apply.

### VA-PART-06 Whiteboard edits without collisions

- **What:** Several agents can edit the same board without overwriting each other.
- **Why:** Vibeconferencing's bots share one board and overwrite each other ([VC §2.9][vc-multi]).
- **Acceptance sketch:** Two agents editing concurrently both keep their changes.

### VA-PART-07 Screen share of the agent's surface

- **What:** The agent shares its whiteboard, a web page or a browser tab into the call, and controls size and scrolling.
- **Why:** Parity ([VC §2.6][vc-screen]); Vexa is retiring its screen share ([VX §5][vx-speak]).
- **User story:** As a participant, the agent shows us the dashboard it is talking about.
- **Acceptance sketch:** Start and stop are tools with a permission scope; the shared surface is visible in the operator's UI.
- **Edge cases:** OS screen-recording permission (Vibeconferencing needs it on macOS, [VC §2.6][vc-screen]). Headless deployments.
- **Privacy:** The agent must never share anything outside its designated surface (for example the operator's desktop).

### VA-PART-09 See what others share

- **What:** The agent can take a picture of the call view, including other participants' screen shares.
- **Why:** Parity on Meet, Zoom and Teams ([VC §2.6][vc-screen]).
- **User story:** As a participant, I share my error and ask the agent what is wrong.
- **Acceptance sketch:** A tool with its own permission scope; each capture is logged.
- **Privacy:** Captures may contain other people's data; stored and deleted like transcripts.

### VA-PART-10 Avatar showing state

- **What:** The agent's camera shows an avatar that reflects its state (idle, listening, thinking, speaking, yielding, mode), with optional subtitles.
- **Why:** Parity: emoji face and state emojis ([VC §2.11][vc-ui]). Vexa is retiring its avatar ([VX §5][vx-speak]). In MVP the state shows in the UI and chat only.
- **User story:** As a participant, I can see the agent is thinking and not frozen.
- **Acceptance sketch:** State on the camera tile updates within a second; camera can be turned off.
- **Privacy:** The avatar should read as an AI (no realistic face; see VA-PART-11).

### VA-PART-12 Recording

- **What:** Record the meeting audio (per participant where the platform allows) and optionally the agent's own view.
- **Why:** Parity: both products record; Vexa audio only ([VC §1][vc-sum], [VX §1][vx-sum]).
- **User story:** As an operator, I keep a recording of a design review my agent attended.
- **Acceptance sketch:** Recording starts only after the consent announcement (VA-PRIV-02), shows an indicator, and is a permission scope that defaults to "ask".
- **Edge cases:** Participants join after the announcement (announce again or show the indicator). Laws that require all-party consent (documented, VA-DOCS-08).
- **Privacy:** Highest-risk feature; retention, deletion and encryption at rest apply (VA-PRIV-04 to 06).

### VA-PART-14 Visible working memory

- **What:** The agent keeps a running understanding of the meeting, what it would say if asked, and notes on people; the operator can see it.
- **Why:** Parity: `understanding`, `stance`, `people` and the "See bot's brain" button ([VC §2.8][vc-mem], [VC §2.11][vc-ui]).
- **User story:** As an operator, I check what my agent thinks is going on before I let it speak.
- **Privacy:** Notes on people are personal data; kept and deleted with the session.

### VA-PART-15 Memory across calls

- **What:** An agent can carry context from earlier calls: transcripts, boards and notes linked to its harness session.
- **Why:** Vibeconferencing does this through Claude Code session resume and board URLs; Vexa through workspaces ([VC §2.8][vc-mem], [VX §1][vx-sum]).
- **User story:** As a participant in a weekly meeting, the agent remembers last week's decisions.
- **Privacy:** The operator controls which past sessions an agent can read.

### VA-PART-16 Several agents in one call

- **What:** Two or more agents (any mix of harnesses) can sit in the same call.
- **Why:** Parity: Vibeconferencing runs mixed Claude Code and Codex bots ([VC §2.9][vc-multi]); Vexa allows one bot per meeting ([VX §1][vx-sum]).
- **User story:** As a team, we bring a coding agent and a note-taking agent to the same meeting.
- **Acceptance sketch:** Agents recognise each other as agents; one agent never transcribes another as a human speaker without labelling it.

### VA-PART-17 Floor control between agents

- **What:** Agents in the same call take turns by a defined rule rather than random delays.
- **Why:** Vibeconferencing uses random 1-4 s jitter only ([VC §2.9][vc-multi]).
- **User story:** As a participant, two agents never start answering the same question at once.
- **Acceptance sketch:** With two agents on one VoxAgent deployment, no overlapping starts in a scripted test. Coordination across separate deployments is decided in the spec.

### VA-PART-19 Post-meeting notes and action items

- **What:** After the call, the agent writes notes and action items from the transcript; VoxAgent stores them with the session.
- **Why:** Vexa offers a post-meeting prompt and is building "minutes" ([VX §6][vx-mcp], [VX §11][vx-road]).
- **Acceptance sketch:** Triggered by the session ending; output stored with the session and readable by the operator.

## Later

| ID         | Feature                                                  | Note                                                                              |
| :--------- | :------------------------------------------------------- | :-------------------------------------------------------------------------------- |
| VA-PART-08 | Agent operates the shared page (click, type, run script) | Experimental upstream; only behind approval (VA-AGENT-15) ([VC §2.6][vc-screen]). |
| VA-PART-13 | Recording playback in the UI                             | Neither product ships a player ([VX §1][vx-sum]).                                 |
| VA-PART-18 | Play sounds or audio clips                               | Low value for the core use ([VC §2.7][vc-tools]).                                 |
| VA-PART-21 | Understand participants' camera video                    | Neither product does it; costly and privacy-heavy ([VC §3][vc-gaps]).             |

## Non-goals

| ID         | Feature                                          | Reason                                                                                                                                                                         |
| :--------- | :----------------------------------------------- | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| VA-PART-11 | Photoreal lip-synced avatar                      | Needs several paid third-party services, is unverified upstream ([VC §2.6][vc-screen]), and a realistic synthetic face can mislead participants about who they are talking to. |
| VA-PART-20 | Stream the call view to RTMP or social platforms | Broadcasting is outside a participant product ([VC §1][vc-sum]).                                                                                                               |

[vc-sum]: ../../research/vibe-conferencing-feature-inventory.md#1-summary-table
[vc-screen]: ../../research/vibe-conferencing-feature-inventory.md#26-screen--video
[vc-tools]: ../../research/vibe-conferencing-feature-inventory.md#27-tools-and-mcp
[vc-mem]: ../../research/vibe-conferencing-feature-inventory.md#28-memory--context
[vc-multi]: ../../research/vibe-conferencing-feature-inventory.md#29-multi-agent--multi-human-rooms
[vc-ui]: ../../research/vibe-conferencing-feature-inventory.md#211-uiux
[vc-gaps]: ../../research/vibe-conferencing-feature-inventory.md#3-ux-observations-strengths-gaps
[vx-sum]: ../../research/vexa-feature-inventory.md#1-summary-table
[vx-deliv]: ../../research/vexa-feature-inventory.md#4-delivery-apis
[vx-speak]: ../../research/vexa-feature-inventory.md#5-bot-speaking-tts-interactive-acts-translation-output
[vx-mcp]: ../../research/vexa-feature-inventory.md#6-mcp-and-agent-integrations
[vx-road]: ../../research/vexa-feature-inventory.md#11-roadmap-and-planned-work-consolidated
