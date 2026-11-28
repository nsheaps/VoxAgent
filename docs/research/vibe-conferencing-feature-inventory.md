# Vibe Conferencing ("Vibeconferencing") Feature Inventory

Researched 2026-11-28. Reference product for VoxAgent (target: minimum feature parity).

## 0. Identity and confidence (read first)

- **Best match: "Vibeconferencing"** (one word), by Seth Goldstein and Stan James. Tagline: "Your Claude Code session, in your Meet, Zoom or Teams call" / "your bot, in your Google Meet". Open source (MIT), Electron desktop app plus a calling API plus an MCP server. Launched on Product Hunt 2026-11-02.
  - Repo: https://github.com/wanderingstan/vibeconf-app (MIT, (c) 2026 Stan James; ~41 stars, 4 forks, ~1,775 commits on main, ~364 open issues, 19 PRs at fetch time)
  - Site: https://vibeconferencing.com (JS-rendered; only the title/tagline was retrievable. No pricing page: /pricing returned 404.)
  - Product Hunt: https://www.producthunt.com/products/vibeconferencing (66 upvotes, #27 day rank, 38 followers; built with Codex, Electron, Claude Code)
  - X: x.com/vibeconf (not fetched)
- **Rejected candidates:** Vibe Bot by vibe.us (conference-room hardware, unrelated: https://vibe.us/lp/vibe-bot-vs-conference-camera/), AgentCall (https://tessl.io/registry/skills/github/pattern-ai-labs/agentcall/join-meeting), Recall.ai (infrastructure API), "VibeCon" (a conference). None match the name or the agent-in-call product.
- **Evidence quality:** The most reliable evidence is the repo README and `docs/` (read via raw.githubusercontent.com). Third-party listings (aitoolly, productcool, huntscreens) are secondary and partly inconsistent. Screenshots/video were NOT viewed; the UX section is inferred from docs and is marked as such.
- **Known contradictions (flagged):**
  1. Platform support. README and Product Hunt say macOS, Linux and Windows builds exist. `docs/install.md` says macOS Apple Silicon only. I treat Linux/Windows as unverified and the install doc as possibly stale.
  2. "No hosted backend / runs locally". The README says sign-in, shared whiteboard and room sync use the hosted vibeconferencing.com by default, and the backend source is NOT in the repo. `websiteUrl` can point to a self-hosted backend. Listings overstate local-only.
  3. Licence. The repo says MIT. ProductCool says "MIT/community licence". aitoolly names none. I use MIT.
  4. Huntscreens says it is a Google Meet add-on. The repo shows a multi-platform desktop app.
  5. Listings claim ElevenLabs/OpenAI Realtime/avatar pipeline as core, while the README says the default voice is the OS voice, ElevenLabs is optional and OpenAI realtime is experimental.
  6. Listings (productcool) list "Cursor agents via MCP" and "Ollama/llama.cpp local models" as supported backends. The README says "any MCP/HTTP agent" and does not name Ollama. Treat as inferred.

## 1. Summary table

Status key: shipped / beta (marked experimental in docs) / planned / unclear. Tier/licence: everything below is in the free MIT desktop app unless noted. Hosted-backend features depend on vibeconferencing.com; no paid tier was found. README = https://github.com/wanderingstan/vibeconf-app ; docs = https://github.com/wanderingstan/vibeconf-app/tree/main/docs

| Feature | Category | Status | How it works (1 line) | Tier / licence | Source |
|---|---|---|---|---|---|
| Agent as full call participant (hears, speaks, chat, screen share) | Core | shipped (README: "early and experimental") | Electron app drives each platform's web client; agent is the "brain", app the "body" | Free, MIT | [README](https://github.com/wanderingstan/vibeconf-app) |
| Google Meet join (by code/URL) | Meeting platform | shipped (most mature) | App joins Meet web client as guest/profile account; host admits | Free, MIT | [platforms.md](https://raw.githubusercontent.com/wanderingstan/vibeconf-app/main/docs/api/platforms.md) |
| Create a new Meet and join (`start_call`, "Call Jimmy now") | Join | shipped | Needs sign-in to vibeconferencing.com / Google | Free | [README](https://github.com/wanderingstan/vibeconf-app), [mcp-tools](https://raw.githubusercontent.com/wanderingstan/vibeconf-app/main/docs/mcp-tools.md) |
| Zoom join | Meeting platform | beta (experimental, since v0.8.57) | `join-zoom` with passcode; captions as STT | Free | platforms.md |
| Microsoft Teams join | Meeting platform | beta (since v0.8.57) | `join-teams`; organizer admits from lobby | Free | platforms.md |
| Slack huddle join | Meeting platform | shipped/beta (unclear) | App signed in to workspace; huddle thread chat | Free | platforms.md |
| WhatsApp call-link join | Meeting platform | beta | Bot signed in to WhatsApp; on-device transcription | Free | platforms.md |
| Answer inbound Telegram calls | Inbound calls | shipped (v0.8.65) | Allowlist by Telegram user id; 1:1; on-device STT | Free | platforms.md, [releases](https://github.com/wanderingstan/vibeconf-app/releases) |
| Answer inbound WhatsApp calls (voice+video) | Inbound calls | shipped (v0.8.65) | Allowlist by phone number; camera and board share supported | Free | platforms.md |
| Phone number via Twilio with keypad passcode | Inbound calls | shipped (v0.8.65) | Twilio number, allowlist then passcode checked on Twilio; voice only | Free app; Twilio billed separately (inferred) | platforms.md |
| FaceTime join | Meeting platform | planned (spike #884) | Join FaceTime links from browser | n/a | platforms.md, [issues](https://github.com/wanderingstan/vibeconf-app/issues) |
| Discord voice | Inbound calls | planned (spike #883) | Official bot API | n/a | platforms.md |
| Claude Code harness (`/join-call` skill, auto-configured) | Harness | shipped | App writes MCP config and a `/join-call` command; skill runs `wait_for_speech` loop | Free | [quickstart](https://raw.githubusercontent.com/wanderingstan/vibeconf-app/main/docs/quickstart.md) |
| Codex harness | Harness | shipped (one-time MCP setup; "first-class" improvements #238 planned) | MCP config via docs/codex.md | Free | [multi-bot.md](https://raw.githubusercontent.com/wanderingstan/vibeconf-app/main/docs/multi-bot.md) |
| Grok, Meta Muse, any MCP/HTTP agent | Harness | claimed (README); only Claude Code and Codex documented in detail | Any agent calls MCP tools or the HTTP API | Free | README |
| `agentBackend` preference (agent-agnostic default) | Harness | planned (#231) | Declare which agent drives the machine | n/a | [issues](https://github.com/wanderingstan/vibeconf-app/issues?q=is%3Aissue+is%3Aopen+label%3Aenhancement&page=2) |
| STT via platform live captions | Voice | shipped | Scrapes Meet/Zoom/Teams/Slack caption DOM; auto-enables captions | Free | quickstart |
| On-device transcription (no-caption platforms) | Voice | shipped (v0.8.65) | Used for WhatsApp, Telegram, phone | Free | platforms.md, releases |
| Other STT engines (SpeechAnalyzer, Whisper WASM, OpenAI realtime-as-STT, tapped audio) | Voice | planned (spikes #835-838, #845, #850) | Hear calls with no captions, decouple from provider | n/a | issues |
| TTS: OS voice default | Voice | shipped | macOS voices; espeak-ng on Linux box | Free | README, cloud-box.md |
| TTS: ElevenLabs | Voice | shipped (optional, user key) | `ttsApiKey` + `ttsVoiceId` | Free app; ElevenLabs billed to user | [preferences](https://raw.githubusercontent.com/wanderingstan/vibeconf-app/main/docs/preferences.md) |
| TTS: Kokoro/Voicebox local engines, premium OS voices | Voice | shipped | Local voices listed by `list_voices` | Free | README, mcp-tools |
| Managed voices (ElevenLabs proxied via their server) | Voice | planned (#69, post-launch) | Server-side proxy | possibly paid (unverified) | issues p2 |
| Realtime speech-to-speech (OpenAI gpt-realtime) | Voice | beta/experimental (`realtimeVoice`) | Mixed participant audio into OpenAI session; ephemeral ~60 s client secret; per-minute cost | User's OpenAI key | [realtime doc](https://raw.githubusercontent.com/wanderingstan/vibeconf-app/main/docs/realtime-voice-in-app.md) |
| Silence-based turn-taking | Turn-taking | shipped | Default gap 1.4 s (1.0 s when bot named) before responding | Free | [timing-playbook](https://raw.githubusercontent.com/wanderingstan/vibeconf-app/main/docs/timing-playbook.md) |
| Barge-in / interruption with urgency-scaled grace | Interruption | shipped | Bot keeps talking 0.9-2.4 s (default 1.5 s) after being interrupted, scaled by urgency | Free | preferences |
| Stash and replay of interrupted speech | Interruption | shipped | Stashed speech auto-replays within 45 s after a gap | Free | preferences |
| "Yielding" state (hold back while human talks) | Turn-taking | shipped | 🙋 state when it has something to say but a human is speaking | Free | [modes-and-states](https://raw.githubusercontent.com/wanderingstan/vibeconf-app/main/docs/modes-and-states.md) |
| Bot-vs-bot speak jitter | Multi-agent | shipped (#230) | Random 1-4 s (playbook says up to 2 s) pre-speak delay so bots don't answer in unison | Free | preferences, timing-playbook, two-tier-journey |
| Active / Passive / Silent modes | Behaviour | shipped | Respond every pause / only when named / never speak aloud | Free | modes-and-states |
| Name-mention detection | Behaviour | shipped | Shorter silence gap when named; passive mode wakes on name | Free | timing-playbook |
| Audio acks ("Mm-hmm", "Let me think about that") | Latency masking | shipped (configurable), partly disabled as redundant | Word-count thresholds 20/50 pick short vs long filler | Free | preferences, two-tier-journey |
| Two-phase response (short spoken line, then deeper work) | Latency | shipped | Enforced by skill prompt; substantive replies ~3-5 s | Free | [two-tier-journey](https://raw.githubusercontent.com/wanderingstan/vibeconf-app/main/docs/two-tier-journey.md) |
| Two-tier fast/slow model (local/Apple on-device fast tier) | Voice/latency | experimental, opt-in; Phase 1 planned | Fast model decides timing/addressing; slow Claude owns content | Free | [two-tier-design](https://raw.githubusercontent.com/wanderingstan/vibeconf-app/main/docs/two-tier-design.md), [architecture-triggers](https://raw.githubusercontent.com/wanderingstan/vibeconf-app/main/docs/architecture-triggers.md) |
| Active listening: banked probes (`bank_probe`) | Behaviour | experimental, gated off by default | Slow model banks 2-6 word interjections; fast gate fires them on silence | Free | architecture-triggers, mcp-tools |
| Working memory (`understanding`, `stance`, `people`) | Memory | shipped (state/read/write); background refresh opt-in | Private per-call blackboard, size-triggered refresh (500 chars) | Free | two-tier-design |
| Agent session memory via Claude Code session resume | Memory | shipped (v0.8.63) | Claude Code sessions listed in sidebar; any can become a bot that resumes | Free | releases |
| Persistent shared whiteboard (markdown/Mermaid) | Screen/visual | shipped | Rendered, shared into call, stored at a permanent URL (hosted) | Free; hosted by vibeconferencing.com | README, productcool |
| Whiteboard styling, images, URL loading | Screen | shipped | `set_whiteboard_style`, `update_whiteboard(image_path)`, `load_url` | Free | mcp-tools |
| Screen share control (start/stop/size/title bar/audio mute/scroll/reload) | Screen | shipped | Whiteboard window shared into Meet (needs macOS Screen Recording permission) | Free | mcp-tools, install.md |
| Share a Chrome/Brave tab | Screen | shipped (macOS only) | `share_tab` | Free | mcp-tools |
| Drive the shared surface (click/type/find element/eval JS/DOM inspect/console/network) | Tools | shipped (experimental) | Real mouse/key events into the share window | Free | mcp-tools, api README |
| See others' screen shares | Screen | shipped (Meet/Zoom/Teams), not Slack/WhatsApp | per platform matrix | Free | platforms.md |
| Avatar: emoji face with state emojis, SVG backgrounds | Video | shipped | Virtual camera; 😔 idle, 🤔 thinking, 😄 speaking, 🙋 yielding | Free | modes-and-states, preferences |
| Photoreal Runway avatar (lip-synced via LiveKit) | Video | draft/unverified | Runway session ~8 s after join; renewed ~4 min | Runway/LiveKit/ElevenLabs accounts needed | [runway-setup](https://raw.githubusercontent.com/wanderingstan/vibeconf-app/main/docs/runway-setup.md) |
| Orchestrated room (floor conductor, generative canvas; Tier 2) | Multi-agent | draft | Needs spirit-avatar-proto repo, FAL key | n/a | runway-setup |
| Camera on/off, take call screenshot | Video | shipped | `set_camera`, `get_call_screenshot` | Free | mcp-tools |
| Live Encounter Canvas (presence layer, gaze/deixis, block-structured docs, CRDT memory) | Visual | planned (design doc) | Two-layer canvas | n/a | [live-encounter-canvas](https://raw.githubusercontent.com/wanderingstan/vibeconf-app/main/docs/live-encounter-canvas.md) |
| In-call text chat read/send | Chat | shipped | `read_chat`, `send_chat`; chat can wake the loop | Free | mcp-tools, api README |
| Recording (per-participant audio tracks + bot view to mp4) | Recording | shipped | `start_recording` / `stop_recording`; "one track per participant" on Meet | Free | mcp-tools, platforms.md |
| Sound effects / play audio into call | Audio | shipped | `play_sound`, `play_audio` | Free | mcp-tools |
| Whisper to Bot (private text into bot pipeline) | UX | shipped | Synthetic caption turns labelled "Computer User" | Free | [troubleshooting](https://raw.githubusercontent.com/wanderingstan/vibeconf-app/main/docs/troubleshooting.md) |
| Private whisper assistant (call audio visible only to user) | UX | planned (#944) | n/a | n/a | issues |
| Caption language setting (BCP-47) | i18n | shipped on Meet, flaky (v0.8.70 fix); not wired for Zoom/Teams | `set_caption_language` | Free | mcp-tools, platforms.md, releases |
| Local HTTP API (127.0.0.1:7865, bearer token, OpenAPI) | Integration | shipped | `GET/POST /api/sync/{room}` long-poll; OpenAPI + explorer | Free | [api README](https://raw.githubusercontent.com/wanderingstan/vibeconf-app/main/docs/api/README.md) |
| Bundled MCP server (55 tools) | Tools/MCP | shipped | Thin stdio client of local API | Free | mcp-tools |
| Multi-bot on one machine (profiles, ports, per-bot Google identity) | Multi-agent | shipped | Separate Electron instance per bot; mixed Claude+Codex | Free | multi-bot.md |
| `/call-new-bot` | Multi-agent | shipped | New profile resumes a Claude Code session and joins call | Free | multi-bot.md |
| Fleet supervisor / persona launcher (`--as`) | Multi-agent | planned (#371, #207) | Supervisor process, control panel | n/a | [multi-bot-architecture](https://raw.githubusercontent.com/wanderingstan/vibeconf-app/main/docs/multi-bot-architecture.md), multi-bot.md |
| Cloud Box (always-on AWS Ubuntu VM with bot + agent) | Deploy | shipped (partial; calendar wake #301 not done) | tmux agent, VNC tunnel via IAM, ~$0.08/h t3.large (~$60/mo) | User pays AWS | [cloud-box](https://raw.githubusercontent.com/wanderingstan/vibeconf-app/main/docs/cloud-box.md) |
| Calendar-invite joining (invite bot to event or `#vibeconf:<bot>` tag) | Scheduling | shipped on cloud box; local calendar watching limited | Google Calendar access via vibeconferencing.com sign-in | Free | cloud-box, multi-bot-architecture |
| Allowlists and passcode for inbound calls | Safety | shipped | Settings-only, not changeable via API | Free | api README |
| Local API bearer token | Safety | shipped | Per-bot random token in `~/.vibeconferencing/local-tokens/` | Free | api README |
| Secrets hidden from agents (`ttsApiKey`, `realtimeApiKey`) | Safety | shipped | Excluded from `list_preferences` | Free | preferences |
| `dangerousMode` | Safety | unclear | Exists in prefs; cannot be set from file; meaning not documented | n/a | preferences |
| Self-hosted backend (`websiteUrl`) | Self-host | shipped as config only; server code NOT published | Point app at own backend | Free | README |
| Setup wizard, `/vibeconf-doctor`, onboarding revamp | UX | wizard shipped (v0.8.70); doctor/onboarding planned (#213, #583, #538) | n/a | Free | releases, issues p2 |
| Auto-update | Deploy | shipped (v0.8.67 "app window now handles updates") | n/a | Free | releases |
| Stream bot call view to YouTube/X/RTMP | Integration | planned (#865) | As a skill | n/a | issues |
| Participant-tile pin/manipulation in Meet | Meet control | planned (#294) | n/a | n/a | issues p2 |
| Speaker attribution / speakers-vs-headphones classification | Voice | planned (#839, #246) | n/a | n/a | issues |
| Context-pressure monitoring, auto-compact | Memory | planned (#762) | n/a | n/a | issues |
| Selector packs for platform UI changes without release | Reliability | planned (#947) | n/a | n/a | issues |
| Respond-only-when-named UI toggle | UX | planned (#774) | n/a | n/a | issues |
| Desktop notification on scheduled-call join | UX | planned (#773) | n/a | n/a | issues |
| Whiteboard roadmap ("boards as repos", live app canvas, board link as remote) | Screen | planned (#927, #803) | n/a | n/a | issues |
| Pricing/plans | Pricing | none found; free | n/a | n/a | PH/productcool |
| Analytics/usage dashboards | Analytics | not found | n/a | n/a | n/a |

## 2. Detail by category

### 2.1 How agents join/connect
- Entry points ([README](https://github.com/wanderingstan/vibeconf-app)): "Call [bot] now" button (creates a Meet, joins, starts an agent session); paste a call link; `/join-call` in the agent (finds the Meet URL from the active Chrome/Brave tab; Safari also scanned, Firefox not, per [install.md](https://raw.githubusercontent.com/wanderingstan/vibeconf-app/main/docs/install.md)); calendar invite or `#vibeconf:<botname>` tag (cloud box); inbound Telegram/WhatsApp/Twilio calls from allowlisted callers.
- Join uses the platform web client, so the bot looks like a normal participant (guest or signed-in per-profile Google account). Admission is by the host (Meet), lobby (Teams), waiting room (Zoom). Known rough edge: in Meet, "Admit" may be in the ⋮ menu of a "review potential risks" prompt ([README](https://github.com/wanderingstan/vibeconf-app)).
- Leave: say "we're done"; `leave_call`/`end_session`; `autoLeaveGraceMs` default 10 s alone in an empty call ([timing-playbook](https://raw.githubusercontent.com/wanderingstan/vibeconf-app/main/docs/timing-playbook.md)).
- Room ids: `Meet code`, `zoom-<id>`, `teams-<id>`, `slack-<team>-<channel>`, `whatsapp-link-<token>`, `telegram-<uid>`, `phone-<number>` ([platforms.md](https://raw.githubusercontent.com/wanderingstan/vibeconf-app/main/docs/api/platforms.md)).

### 2.2 Supported harnesses
Claude Code (automatic setup, `/join-call` and `/call-new-bot` commands; sessions sidebar), Codex CLI (manual one-time MCP setup, docs/codex.md), Grok / Meta Muse / any MCP or HTTP agent (README claim; no per-agent docs seen). No mention of OpenCode or Hermes. Cursor is only mentioned via a third-party listing ([productcool](https://www.productcool.com/product/vibeconferencing)) and a Cursor forum thread surfaced in search (not verified as this product). Agent loop: `wait_for_speech` long-poll -> agent reasons -> `speak()`; the agent never touches the meeting UI directly ([quickstart](https://raw.githubusercontent.com/wanderingstan/vibeconf-app/main/docs/quickstart.md)). Only one waiter per bot; a second displaces the first ([api README](https://raw.githubusercontent.com/wanderingstan/vibeconf-app/main/docs/api/README.md)).

### 2.3 Voice pipeline (STT, TTS, VAD, turn-taking)
- **STT:** NOT its own engine for meetings. It scrapes the platform's live captions (Meet/Zoom/Teams/Slack) and auto-enables captions ([quickstart](https://raw.githubusercontent.com/wanderingstan/vibeconf-app/main/docs/quickstart.md), [platforms.md](https://raw.githubusercontent.com/wanderingstan/vibeconf-app/main/docs/api/platforms.md)). On-device transcription for WhatsApp/Telegram/phone (engine not named). Planned: macOS SpeechAnalyzer, Whisper WASM, OpenAI realtime as transcription-only, tapped-audio hearing ([issues #835-838, #845](https://github.com/wanderingstan/vibeconf-app/issues?q=is%3Aissue+is%3Aopen+label%3Aenhancement)). Languages: caption language is settable (BCP-47) but only reliably on Meet; no language list published.
- **VAD / speaking detection:** DOM-based speaker detection (`speakingDetectionMode`: mutation | meter | either). The raw voice-activity layer is hardcoded and not tunable ([timing-playbook](https://raw.githubusercontent.com/wanderingstan/vibeconf-app/main/docs/timing-playbook.md)). Issue #236 says "3 mutations in 1200 ms is a latency floor", i.e. detection is slow-ish by design.
- **TTS:** OS voice default; ElevenLabs optional; Kokoro/Voicebox local; premium OS voices; OpenAI realtime experimental; `list_voices`/`set_voice` ([README](https://github.com/wanderingstan/vibeconf-app), [mcp-tools](https://raw.githubusercontent.com/wanderingstan/vibeconf-app/main/docs/mcp-tools.md)). Audio is played into a virtual microphone.
- **Turn-taking:** silence-gap based. Defaults: `defaultSilenceSeconds` 1.4 s, `nameMentionSilenceSeconds` 1.0 s, `defaultMaxWaitForSpeechSec` 55, about 70 timing constants total ([timing-playbook](https://raw.githubusercontent.com/wanderingstan/vibeconf-app/main/docs/timing-playbook.md), [preferences](https://raw.githubusercontent.com/wanderingstan/vibeconf-app/main/docs/preferences.md)). `speak(urgency 0-1)`: below 0.5 waits for a gap, 0.5 or more may interrupt.
- **Latency (measured by authors, [two-tier-journey](https://raw.githubusercontent.com/wanderingstan/vibeconf-app/main/docs/two-tier-journey.md), [two-tier-design](https://raw.githubusercontent.com/wanderingstan/vibeconf-app/main/docs/two-tier-design.md)):** substantive replies about 3-5 s through the slow Claude session; ~2.4-3.2 s to first streamed sentence; ~2.5 s Claude time-to-first-token floor; local 7B ~1.15 s cold / ~1.9 s warm; Apple on-device ~0.34 s trivial, 0.6-0.95 s classification; Apple addressivity accuracy 79% vs 7B 100% (small synthetic sets). No end-to-end figure is published for the shipped product beyond "3-5 s".

### 2.4 Interruptions
Barge-in does not cut instantly: grace is `bargeInGraceMs` (1.5 s default in preferences.md; 2.5 s "starting value" in the playbook, a doc inconsistency), or urgency-scaled between 900 and 2400 ms when `bargeInUrgencyScaling` is true (default). Bot-vs-bot random delay 1000-4000 ms. Stashed interrupted speech replays if within 45 s. `captionDropoutGraceMs` is reserved/unused. Dropped caption turns cause spurious interruptions (troubleshooting.md). Back-off detection ("another participant started, so yield") is the "next shippable piece" per two-tier-journey.

### 2.5 Meeting platforms
See the table in section 1 and [platforms.md](https://raw.githubusercontent.com/wanderingstan/vibeconf-app/main/docs/api/platforms.md). Capability matrix highlights: all joinable platforms support speak, chat, camera, share, record. Studio sound is Meet-only. Seeing others' shares is not supported on Slack or WhatsApp. "No platform has a reactions endpoint." Zoom and Teams are marked experimental. Terms-of-service/account-risk for calling-app bots is an open issue (#842).

### 2.6 Screen / video
Virtual camera renders the avatar (emoji, optional SVG backgrounds, `list_visual_assets`, `list_fonts`) and whiteboard. Screen share of the whiteboard window requires macOS Screen and System Audio Recording permission (optional; the bot can otherwise join, speak, listen and update the board). Bot can click/type/eval JS in its shared page (a browser-in-the-share that others see), take screenshots of its own view, and read console/network of the shared page. It cannot "see" video from other participants in any documented way, other than seeing shared screens on Meet/Zoom/Teams (documented as a capability, mechanism not described). Photoreal Runway avatar is draft/unverified.

### 2.7 Tools and MCP
55 MCP tools ([mcp-tools.md](https://raw.githubusercontent.com/wanderingstan/vibeconf-app/main/docs/mcp-tools.md)), groups: join/leave/room info (`join_call`, `leave_call`, `end_session`, `get_room_info`, `start_call`, `list_call_instances`); listen (`wait_for_speech`, `read_transcripts`); speak/voice (`speak`, `list_voices`, `set_voice`, `hold_voice`, `brief`, `play_audio`, `play_sound`); chat; whiteboard and sharing (about 12 tools); share interaction (`click_share`, `type_share`, `inspect_dom`, `find_share_element`, `eval_share`, `get_shared_screenshot`, console/network readers); recording; avatar/camera/mode/caption language; preferences (`list_preferences`, `set_preference`); working memory (`get_working_memory`, `post_understanding`, `bank_probe`); logs/diagnostics. The agent can change its own preferences by voice ("ask the bot in plain language", timing-playbook).

### 2.8 Memory / context
`workingMemory` = `understanding` (slow model's running read), `stance` (what it would say if the floor opened), `people` (participant notes, accumulates). Background refresh is size-based (500 new caption chars), single-writer (the slow session's `post_understanding` was removed to stop thrashing). Cross-call memory is via the agent's own session (Claude Code session resume) and the persistent whiteboard URL; "memory accretion across calls" with CRDT co-editing is only a design proposal ([live-encounter-canvas](https://raw.githubusercontent.com/wanderingstan/vibeconf-app/main/docs/live-encounter-canvas.md)). Transcripts readable via `read_transcripts(since)`.

### 2.9 Multi-agent / multi-human rooms
- Multi-bot: several bots (each its own Electron process, port, profile, and optionally Google account) can sit in one call; mixed Claude+Codex. No direct bot-to-bot protocol; coordination via the shared call (chat, whiteboard) ([multi-bot.md](https://raw.githubusercontent.com/wanderingstan/vibeconf-app/main/docs/multi-bot.md)). All bots in a room share one whiteboard and can overwrite each other ([README](https://github.com/wanderingstan/vibeconf-app)).
- Floor control among bots: random speak jitter only. A "floor conductor" exists only in the draft Tier-2 orchestrated room.
- Multi-human: addressee detection is experimental (fast-tier "engagement" computes speaker->addressee); speaker attribution in groups and several people on one laptop are open research (#839).
- Use cases cited: roadside dev via voice, teaching-assistant bot, nonprofit live website edits, daily check-in, English-tutor suggestion in a Product Hunt reply ([README](https://github.com/wanderingstan/vibeconf-app), [PH](https://www.producthunt.com/products/vibeconferencing)).

### 2.10 Permissions and safety
- Local API bound to 127.0.0.1 with a per-bot bearer token (rationale: any web page can call localhost); `VIBECONF_REQUIRE_TOKEN=0` disables ([api README](https://raw.githubusercontent.com/wanderingstan/vibeconf-app/main/docs/api/README.md)).
- Inbound calls: allowlist and Twilio passcode, not changeable through the API. Secrets hidden from agent-visible preferences.
- Product Hunt listing labels it "experimental" and says it needs high trust among participants (via [productcool](https://www.productcool.com/product/vibeconferencing); secondary). No per-tool permission prompts, sandboxing, consent announcements, or recording-consent flow were found. The agent has the user's repo and tools, so risk sits in the agent harness. Session logs may contain transcript text; "Share this call's log" is an explicit user action, continuous remote logging is off by default ([README](https://github.com/wanderingstan/vibeconf-app)).
- The realtime voice option sends mixed participant audio to OpenAI ([realtime doc](https://raw.githubusercontent.com/wanderingstan/vibeconf-app/main/docs/realtime-voice-in-app.md)).

### 2.11 UI/UX
Desktop app: one window for all bots with sidebar of Claude Code sessions and bots, redesigned bot pane, "On air" view (v0.8.62), setup wizard (v0.8.70), panel with troubleshooting and People pane (voice picker), "See bot's brain" (working memory) button. Avatar shows state via emoji (idle/listening/thinking/speaking/yielding/not-joined/hearing). Mode switch emojis 🙂 active, 🤐 passive, 😶 silent. Subtitles appear on the avatar when bots are silenced. Backed by [modes-and-states.md](https://raw.githubusercontent.com/wanderingstan/vibeconf-app/main/docs/modes-and-states.md) and [releases](https://github.com/wanderingstan/vibeconf-app/releases).

### 2.12 Self-host / deploy
Signed and notarized macOS arm64 DMG (CI-signed since v0.8.69); source build with Node 18+ and pnpm; Linux/Windows builds claimed in README (unverified; install.md says macOS only). Cloud Box: AWS AMI, t3.large ~$0.08/h (~$60/mo continuous), `vibeconf-attach`, `--run`, `--screen` VNC over IAM-based tunnel, startup about 1 min ([cloud-box](https://raw.githubusercontent.com/wanderingstan/vibeconf-app/main/docs/cloud-box.md)). Calling layer split into the library `@vibeconferencing/calls` in v0.8.68. Hosted backend (sign-in, room sync, whiteboard) at vibeconferencing.com is closed-source; configurable base URL.

### 2.13 Pricing
Free and MIT; "no usage bill" and no hosted-backend fee claimed ([Product Hunt](https://www.producthunt.com/products/vibeconferencing), [aitoolly](https://aitoolly.com/ai-news/article/2026-11-06-vibeconferencing-launches-on-product-hunt-bringing-autonomous-ai-coding-agents-directly-into-video-c)). Users bring their own agent subscription (Claude etc.), optional ElevenLabs/OpenAI/Runway/Twilio/AWS keys. No paid tier was found; "managed voices" (#69) hints at a future paid service (inference, flagged).

### 2.14 Integrations
Telegram, WhatsApp, Twilio, Google Calendar (cloud box), Slack huddles, ElevenLabs, OpenAI Realtime, Runway, LiveKit, FAL (draft Tier 2), GitHub (`gh auth login` on cloud box).

### 2.15 Analytics
None found. Closest: session logs, per-call logs, call-feedback buttons, nightly e2e runs (`scripts/SCHEDULING.md`), 196 unit tests (README).

### 2.16 Release cadence and traction (quantitative)
Releases v0.8.61 (2026-10-17) through v0.8.70 (2026-11-16) in about 30 days; roughly 50-60 releases total (estimated from pagination, [releases](https://github.com/wanderingstan/vibeconf-app/releases)). 41 stars / 4 forks at fetch. Product Hunt: 66 upvotes, #27 of day, 38 followers; ProductCool 4.78 rating / 66 likes. 42 open enhancement issues.

## 3. UX observations, strengths, gaps

**Screenshot/UX caveat:** I did not view screenshots; huntscreens shows one unlabeled image. Observations below derive from docs.

**Strengths (relevant to VoxAgent)**
- Broad platform reach through the web client with no meeting-bot vendor (Meet, Zoom, Teams, Slack, WhatsApp, Telegram, phone).
- Harness-agnostic through an HTTP API plus 55-tool MCP server, with a simple long-poll listen/speak loop.
- Rich "presence" UX: avatar state emojis, modes (active/passive/silent), subtitles, yielding state, ack fillers, urgency-aware speak.
- Shared persistent whiteboard plus share-surface automation lets the agent build visible artifacts during the call (their headline: "Don't meet about the work. Do the work in the meet").
- Tunable timing (about 70 constants; agent can adjust them by voice).
- Honest docs: "known rough edges", draft labels, measured latency tables.

**Gaps and weaknesses (VoxAgent opportunities)**
- Latency: 3-5 s substantive replies; no streaming STT/TTS; STT is bound to platform captions (quality, language and availability vary; "bots going deaf" after a Meet captions pop-up, fixed in v0.8.64).
- No real VAD or tunable raw VAD; slow DOM-mutation speaker detection; no true speaker diarisation or multi-human attribution.
- Interruption is delayed-grace, not true duplex.
- Floor control among multiple bots is random jitter; shared whiteboard has write collisions.
- Safety/permissions model is thin (local token, allowlists); no consent/recording notice, no per-tool approval, no ToS/account-risk resolution (#842). Browser automation of consumer web clients is brittle (selector packs planned, #947).
- Hosted backend closed; "local only" marketing overstated.
- Desktop/Electron/macOS-centric; Linux/Windows unclear; headless needs the AWS cloud box.
- No analytics, no OpenCode/Hermes docs, no video understanding of participants, no reactions.

## 4. Open questions / unverified
- Contents of vibeconferencing.com (site JS-rendered; pricing/blog/docs pages not retrievable).
- Whether Linux/Windows builds actually work.
- Grok/Muse/other agent support depth; Ollama/llama.cpp support (third-party claim only).
- Meaning of `dangerousMode`.
- Zoom/Teams stability ("experimental"); exact engine used for on-device transcription.
- No launch blog post, X thread contents or demo video were located or reviewed.
- Final star/fork/issue counts shift quickly; figures are from the fetch on 2026-11-28 (via summarising fetcher, not raw API; the `gh` API was blocked for this repo).

## 5. Sources
- https://github.com/wanderingstan/vibeconf-app (README, releases, issues)
- https://raw.githubusercontent.com/wanderingstan/vibeconf-app/main/docs/{preferences,modes-and-states,mcp-tools,two-tier-design,two-tier-journey,timing-playbook,multi-bot,multi-bot-architecture,realtime-voice-in-app,quickstart,install,troubleshooting,cloud-box,live-encounter-canvas,runway-setup,architecture-triggers}.md
- https://raw.githubusercontent.com/wanderingstan/vibeconf-app/main/docs/api/{README,platforms}.md
- https://github.com/wanderingstan/vibeconf-app/issues?q=is%3Aissue+is%3Aopen+label%3Aenhancement (pages 1-2)
- https://www.producthunt.com/products/vibeconferencing
- https://aitoolly.com/ai-news/article/2026-11-06-vibeconferencing-launches-on-product-hunt-bringing-autonomous-ai-coding-agents-directly-into-video-c
- https://www.productcool.com/product/vibeconferencing
- https://huntscreens.com/products/vibeconferencing
- https://vibeconferencing.com/ (tagline only)
