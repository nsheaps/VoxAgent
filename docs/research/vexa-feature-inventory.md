# Vexa Feature Inventory (implemented and planned)

Researched 2026-11-28 by Road Runner (deep researcher). Subject: Vexa (vexa.ai), repo https://github.com/Vexa-ai/vexa.

Method and limits: all evidence comes from public web pages (README, docs.vexa.ai, GitHub pages, newreleases.io, pricing page). The GitHub API and `gh` were not reachable from this session, so I could not read source code, individual issues (except #1089), or the full Releases list. Everything below is as stated by Vexa's own docs unless marked. "Unverified" means I found the claim but no corroboration or running evidence. The docs describe version 0.12 (latest tagged release v0.12.28, 2026-10-09); vexa.ai's homepage already shows v0.13.4, and docs pages disagree with each other in places (see "Contradictions").

## 1. Summary table

Status legend: shipped = documented as production/available in 0.12; beta = built/proven live but caveated; planned = roadmap/unshipped; unclear = sources conflict or unverified.

| Feature | Category | Status | How it works (1 line) | Licence / tier | Source |
|---|---|---|---|---|---|
| Google Meet bot | Platforms | shipped | Headless browser container joins as a participant | OSS + all paid tiers | [README](https://raw.githubusercontent.com/Vexa-ai/vexa/main/README.md) |
| Microsoft Teams bot (passcode, gov/DoD hosts) | Platforms | shipped | Browser bot; `passcode`, `teams_base_host` (teams.live.com, gov, dod) | same | [Meetings API](https://docs.vexa.ai/api/meetings.md) |
| Zoom bot (web client only) | Platforms | shipped (caveat) | Joins via Zoom web client; some accounts refused with `zoom_requires_rtms` | same | [Roadmap status](https://docs.vexa.ai/roadmap/status.md), [v0.12.26](https://github.com/Vexa-ai/vexa/releases) |
| Jitsi Meet bot | Platforms | beta | Transcripts seen on hosted with synthetic speakers; real-participant validation open (#570) | same | [Roadmap status](https://docs.vexa.ai/roadmap/status.md) |
| Zoom native SDK / OBF-ZAK authorized join | Platforms | planned/dropped | Existed in 0.9 (C++ audio bridge); "not carried" to 0.12 | n/a | [v0.9 notes](https://newreleases.io/project/github/Vexa-ai/vexa/release/v0.9), [Roadmap status](https://docs.vexa.ai/roadmap/status.md) |
| Discord ingest | Platforms | planned | Post-seal, "next revision" (#463) | n/a | [Roadmap status](https://docs.vexa.ai/roadmap/status.md) |
| Real-time transcription (Whisper) | STT | shipped | Bot streams audio to OpenAI-compatible STT; draft then confirmed segments | OSS: free; hosted +$0.20/hr | [Architecture](https://docs.vexa.ai/architecture/modules.md), [Config](https://docs.vexa.ai/configuration.md) |
| Bundled GPU/CPU STT unit (faster-whisper, large-v3-turbo default) | STT | shipped | `deploy/transcription` compose, nginx LB, one GPU per worker | OSS | [Deployment](https://docs.vexa.ai/deployment.md), [Custom STT](https://docs.vexa.ai/how-to/custom-stt) |
| Bring-your-own STT (Groq, OpenAI, vLLM, LiteLLM, FunASR) | STT | shipped | Any `/v1/audio/transcriptions` endpoint via env or per-user override | OSS | [Deployment](https://docs.vexa.ai/deployment.md), [Settings API](https://docs.vexa.ai/api/settings.md) |
| Capture-only mode | STT | shipped | `transcribe_enabled:false` or `TRANSCRIBE_ENABLED=false` | OSS | [Meetings API](https://docs.vexa.ai/api/meetings.md) |
| Auto language detect / forced language | STT | shipped | Per-window detection; `language` forces; low-confidence windows dropped on Zoom/Teams | all | [Meetings API](https://docs.vexa.ai/api/meetings.md) |
| `task: translate` parameter | Translation | unclear | Accepted by `POST /bots`; output behaviour undocumented | all | [Meetings API](https://docs.vexa.ai/api/meetings.md) |
| Multi-language allow-list (`allowed_languages`) | STT | planned | "not in 0.12" | n/a | [Meetings API](https://docs.vexa.ai/api/meetings.md) |
| Speaker attribution (Meet) | Diarization | shipped | Per-speaker audio streams; empty speaker published when unsure | all | [README](https://raw.githubusercontent.com/Vexa-ai/vexa/main/README.md) |
| Speaker attribution (Teams) | Diarization | shipped | DOM names + RTP contributing-source (CSRC) list, per word (v0.12.22/23) | all | [v0.12.22/23](https://github.com/Vexa-ai/vexa/releases) |
| Speaker attribution (Zoom) | Diarization | shipped | Per-participant attribution (v0.12.26), shared audio clock (v0.12.28) | all | [v0.12.26/28](https://github.com/Vexa-ai/vexa/releases) |
| REST transcript fetch/poll | Delivery | shipped | `GET /transcripts/{platform}/{id}`; word timestamps + probability | all | [Meetings API](https://docs.vexa.ai/api/meetings.md) |
| WebSocket live transcripts (`/ws`) | Delivery | shipped (docs) / contradicted | Subscribe per meeting; `completed:false` drafts then `true` | all | [WebSocket](https://docs.vexa.ai/websocket.md) vs [README](https://raw.githubusercontent.com/Vexa-ai/vexa/main/README.md) |
| WebSocket multiplex coverage | Delivery | planned | `/ws` multiplex "planned (polling today)" in README and tracker | n/a | [README](https://raw.githubusercontent.com/Vexa-ai/vexa/main/README.md), [Roadmap status](https://docs.vexa.ai/roadmap/status.md) |
| Redis (Valkey) transcript streams | Delivery | shipped | `transcript.v1` XADD to streams; collector consumer groups | OSS | [Architecture](https://docs.vexa.ai/architecture/modules.md), [K8s](https://docs.vexa.ai/deployment-kubernetes.md) |
| Webhooks (HMAC-signed) | Delivery | shipped | `meeting.status_change`, `meeting.started`, `meeting.completed`, `bot.failed`; delivery ledger | all (Build tier lists webhooks) | [Webhooks](https://docs.vexa.ai/webhooks.md) |
| Webhook delivery history | Delivery | beta | Endpoint exists but reads store deliveries are not written to (#841) | all | [Webhooks](https://docs.vexa.ai/webhooks.md) |
| Recordings (audio only) to S3 | Storage | shipped | Chunked upload, Range streaming; no video | 12-mo storage on paid | [Meetings API](https://docs.vexa.ai/api/meetings.md), [Pricing](https://vexa.ai/pricing) |
| Recording playback UI | UI | planned | API-only, "no player" | n/a | [Roadmap status](https://docs.vexa.ai/roadmap/status.md) |
| Delete meeting artifacts (transcripts + recordings) | Privacy | shipped | `DELETE /meetings/...` on terminal meetings; 409 while live | all | [Meetings API](https://docs.vexa.ai/api/meetings.md), v0.12.24 |
| Planned meetings + auto-join | Scheduling | shipped | `POST /meetings` with `scheduled_at`; bot dispatched ahead of start | all | [Meetings API](https://docs.vexa.ai/api/meetings.md) |
| Calendar sync via secret ICS (up to 10 feeds) | Scheduling | shipped | Poll ICS every 5 min (60 s hosted); one meeting per event | all | [Calendar API](https://docs.vexa.ai/api/calendar.md) |
| Calendar OAuth (Google/Microsoft, two-way) | Scheduling | planned (deferred) | Existed as `calendar-service` in 0.10; deferred in 0.12 | n/a | [Roadmap status](https://docs.vexa.ai/roadmap/status.md), [v0.10](https://newreleases.io/project/github/Vexa-ai/vexa/release/v0.10) |
| Voice agent / TTS `speak` | TTS | planned / unclear | Worked in 0.9/0.10; route 404 in 0.12 open core; hosted MCP lists `speak_in_meeting` | n/a | [Roadmap status](https://docs.vexa.ai/roadmap/status.md), [MCP](https://docs.vexa.ai/vexa-mcp.md) |
| Mid-call bot config (`PUT .../config`) | Bot control | planned | Sealed, not wired (404), #516 | n/a | [Meetings API](https://docs.vexa.ai/api/meetings.md) |
| In-meeting chat read/write | Bot control | planned | Read returns empty list; write 405/not implemented | n/a | [Meetings API](https://docs.vexa.ai/api/meetings.md) |
| Screen share / avatar / virtual camera | Bot control | planned (retiring) | 0.9 feature; "sealed, never served; retiring" (#1089) | n/a | [Roadmap status](https://docs.vexa.ai/roadmap/status.md), [v0.9](https://newreleases.io/project/github/Vexa-ai/vexa/release/v0.9) |
| Unified acts endpoint `POST /bots/.../acts` | Bot control | planned | ADR-0035: speak/chat/screen as `acts.v1` members | n/a | [#1089](https://github.com/Vexa-ai/vexa/issues/1089) |
| MCP server (`/mcp`, streamable HTTP) | Agents | shipped | 17 tools self-host, 21 hosted, 4 prompts | all | [MCP docs](https://docs.vexa.ai/vexa-mcp.md) |
| Agent API (`/agent/*`: chat, invocations, routines, events) | Agents | shipped (self-host only) | Dispatches Claude Code/Codex in isolated containers | OSS self-host only | [Agent API](https://docs.vexa.ai/api/agent.md) |
| Live meeting copilot (proactive cards) | Agents | beta / contradicted | SSE merge of transcript and cards; approve to commit | self-host | [Live copilot](https://docs.vexa.ai/how-to/live-copilot.md) vs README |
| Flows (`POST /flows`, 0.12.27) | Agents | shipped | Trigger-chained steps on stack Postgres | all | [v0.12.27](https://github.com/Vexa-ai/vexa/releases) |
| Markdown / OKF git workspace | Knowledge | beta | `kg/` OKF v0.1 bundle in git; bucket-backed store in progress | OSS | [Concepts](https://docs.vexa.ai/concepts.md) |
| Shared workspaces/meetings | Knowledge | beta | Members share live feed/transcript | self-host | [README](https://raw.githubusercontent.com/Vexa-ai/vexa/main/README.md) |
| Terminal web UI (Next.js, :13000) | UI | shipped | Meetings list, live transcript, chat, settings | OSS | [README](https://raw.githubusercontent.com/Vexa-ai/vexa/main/README.md) |
| Legacy dashboard (0.10 Next.js) | UI | shipped (deprecated) | Optional compose profile :13001 | OSS | [Changelog](https://docs.vexa.ai/changelog.md) |
| API keys with scopes (`bot`,`tx`,`browser`), expiry | Auth | shipped | `X-API-Key` / Bearer; gateway fail-closed | all | [Authentication](https://docs.vexa.ai/authentication.md) |
| Per-user concurrent-bot cap | Auth | shipped | `max_concurrent_bots`; 429 (reports 403 today) | all | [Authentication](https://docs.vexa.ai/authentication.md) |
| Gateway rate limit + per-IP guard/auto-ban | Security | shipped | 40 rps/120 burst per user; 600 rpm per IP | OSS | [Configuration](https://docs.vexa.ai/configuration.md) |
| Docker Compose / `make all` | Deployment | shipped | 11 services; health-gated | OSS | [Deployment](https://docs.vexa.ai/deployment.md) |
| Vexa Lite (single container) | Deployment | shipped (limits) | supervisord, process backend, shared Xvfb; no MCP | OSS | [Lite](https://docs.vexa.ai/deployment-lite.md) |
| Helm / Kubernetes (Pod per bot) | Deployment | beta | Chart in `deploy/helm`; Compose has more production use | OSS | [K8s](https://docs.vexa.ai/deployment-kubernetes.md) |
| At-rest encryption (workspace, transcripts, tokens) | Security | planned | Bucket envelope encryption; token hashing | n/a | [Roadmap status](https://docs.vexa.ai/roadmap/status.md) |
| SSO (Okta/Entra), SCIM, Keycloak, Envoy MCP gateway | Enterprise | planned | Roadmap Stage 2/5 | Enterprise | [Stages](https://docs.vexa.ai/roadmap/stages.md) |
| Python client (`vexa-client` on PyPI) | SDK | unclear | Referenced by search; page did not load | n/a | [PyPI](https://pypi.org/project/vexa-client/) (unverified) |
| Local desktop recorder (Tauri, no bot) | Client | beta (MVP) | Mic + system audio to Vexa STT; no diarization yet | MIT/Apache | [vexa-desktop](https://github.com/Vexa-ai/vexa-desktop) |
| Hosted cloud | Commercial | shipped | api.cloud.vexa.ai, pay-per-hour | see section 7 | [Pricing](https://vexa.ai/pricing) |

## 2. Meeting platforms and bot join mechanics

- Production: Google Meet, Microsoft Teams, Zoom; Jitsi "built, offline-proven" ([README](https://raw.githubusercontent.com/Vexa-ai/vexa/main/README.md)). Confidence: High (vendor docs agree).
- Mechanics: the bot is a browser container spawned by the runtime; it joins as an ordinary participant with no host config or plugin ([Meetings concept](https://docs.vexa.ai/core/meetings.md)). The bot image is TypeScript, amd64-only; build locally with `make bot` ([Deployment](https://docs.vexa.ai/deployment.md)). The old Docker Hub image is 0.10-line and incompatible.
- `POST /bots` parameters: `platform` (`google_meet|teams|zoom|jitsi`), `native_meeting_id`, `bot_name` (default "Vexa"), `language`, `task`, `transcribe_enabled`, `recording_enabled`, `passcode` (Teams/Jitsi), `meeting_url` (Zoom/Jitsi full URL). Returns 409 if a bot is already active on the link, 503 if STT is required but missing, 502 if the bot never starts, 422 for malformed IDs ([Meetings API](https://docs.vexa.ai/api/meetings.md), [v0.12.18](https://github.com/Vexa-ai/vexa/releases)).
- Lifecycle: `requested -> joining -> awaiting_admission -> needs_help -> active -> stopping -> completed|failed`; planned states `idle`, `scheduled`. Typed failure reasons recorded (e.g. host denial non-retryable, `zoom_requires_rtms`, `left_alone`).
- Lobby: bot waits up to 900 s (`VEXA_LOBBY_BUDGET_S`); leaves when alone after 600 s of no remote speech (`BOT_ALONE_SILENCE_WINDOW_MS`) ([Configuration](https://docs.vexa.ai/configuration.md)). Known limit: `left_alone` does not fire on Zoom/Teams/Jitsi if the bot starts alone ([v0.12.16](https://github.com/Vexa-ai/vexa/releases)).
- Auto-join: configuration page defaults lead 120 s, grace 600 s, retry back-off 300 s; the meetings concept page says ~60 s lead. Conflict between docs; unverified which is current. One bot per meeting enforced by unique index (v0.12.23). Calendar bots wait up to 15 minutes in the lobby.
- Zoom: web client only; native SDK and OBF/ZAK authorized join exist in 0.9 but were "not carried" (#515, #518, #538, #539).
- Teams passcode joins fixed in v0.12.24/25; gov and DoD hosts allowed.

## 3. STT, diarization, languages, translation

- Engine: faster-whisper on CTranslate2 behind an OpenAI-compatible `/v1/audio/transcriptions`; default model `large-v3-turbo` (`MODEL_SIZE`); GPU or CPU compose variants ([Deployment](https://docs.vexa.ai/deployment.md), [Custom STT](https://docs.vexa.ai/how-to/custom-stt)). Lite sidecar uses `tiny.en` (English only, trial use) ([Lite](https://docs.vexa.ai/deployment-lite.md)).
- BYO: any OpenAI-compatible endpoint; docs list Groq `whisper-large-v3-turbo`, OpenAI `whisper-1`/`gpt-4o-transcribe`, vLLM/LiteLLM; FunASR/SenseVoice validated only by FunASR maintainers, not by Vexa (#863) ([Custom STT](https://docs.vexa.ai/how-to/custom-stt)). Per-user override via `PUT /user/transcription`.
- Pipeline tunables (Meet): min audio 2 s, submit interval 2 s, confirm threshold 2 matching results, max buffer 30 s, idle flush 15 s ([Configuration](https://docs.vexa.ai/configuration.md)). Segments are draft (`completed:false`) then confirmed.
- Segment schema: `segment_id`, `speaker`, `text`, `start/end`, `absolute_start_time/absolute_end_time`, `language`, `completed`, `confidence`, `words[]` with `word,start,end,probability`; Jitsi chat marked `source:"chat"` ([Meetings API](https://docs.vexa.ai/api/meetings.md)).
- Diarization approach is per platform (not a single model): Meet per-speaker streams; Teams DOM attributes + RTP CSRC contributing sources, only `mainAudio` mix transcribed; Zoom per-participant plus shared clock. Honest-failure policy: empty speaker rather than a guess; about 4 to 7 percent of rows unnamed under heavy crosstalk ([README](https://raw.githubusercontent.com/Vexa-ai/vexa/main/README.md), [v0.12.22](https://github.com/Vexa-ai/vexa/releases)).
- Languages: comparison page claims "99+ languages, auto-detect or forced" ([Comparison](https://docs.vexa.ai/comparison)). No official language list or count in the API docs; the vexa.ai homepage states no count. Older third-party listings say 99/100+ (unverified).
- Translation: `task=translate` is accepted but the output format is undocumented; the changelog says no translation feature appears for 0.12 ([Changelog](https://docs.vexa.ai/changelog.md)). A third-party fork claims "instant translations across 99 languages" (unverified). Treat translation as unclear.
- Latency: no official number. Docs call transcripts "draft-then-confirmed" with a ~2 s submit interval. Marketing blogs claim "sub-second" (unverified). A search summary mentioned "about 2 concurrent meetings per large-v3-turbo GPU" which I could not locate on a fetched page (unverified).

## 4. Delivery APIs

- REST polling, WebSocket, Redis streams, webhooks, MCP. WebSocket: `ws://host:18056/ws`, `X-API-Key` header or `?api_key=`; actions `subscribe`/`unsubscribe`/`ping`; error codes `missing_api_key`, `invalid_api_key` (close 4401), `invalid_json`, `invalid_subscribe_payload`, `unknown_action`; `health` frames report engine faults ([WebSocket](https://docs.vexa.ai/websocket.md)). Contradiction: README and status table say WebSocket multiplex is "planned (polling today)" and "WebSocket streaming" returns 404 in 0.12; docs and homepage describe it as live. Unverified which is accurate for the open-core build.
- Webhooks: HMAC-SHA256 over `"<timestamp>." + body` in `X-Webhook-Signature`, plus `X-Webhook-Timestamp`; legacy Bearer secret; configurable event map; retry semantics and payload schema undocumented; ledger keeps last 100 attempts per account ([Webhooks](https://docs.vexa.ai/webhooks.md)). `meeting.completed` carries `service_provenance` (bot admitted/departed, transcription provider vexa|customer|none).
- Internal bus: Redis/Valkey pub/sub `acts.v1` to bot; streams for `transcript.v1`; collector reclaim after 60 s idle (`XAUTOCLAIM`, Valkey 7.2+) ([K8s](https://docs.vexa.ai/deployment-kubernetes.md)).

## 5. Bot speaking, TTS, interactive acts, translation output

- History: v0.9 added `speak` via a `tts-service` with OpenAI-compatible speech endpoint, chat read/send, screen share, virtual camera/avatar, mic control ([v0.9](https://newreleases.io/project/github/Vexa-ai/vexa/release/v0.9)). v0.10.6.1 fixed multilingual TTS voice selection (Portuguese) and was hand-verified audible on Teams and Meet ([v0.10.6.1](https://newreleases.io/project/github/Vexa-ai/vexa/release/v0.10.6.1)).
- 0.12 open core: speak, mid-call config, screen, avatar, chat write are sealed contracts but unwired (404/405); voice agent "proven on a hand-built invocation only"; public API drops `voice_agent_enabled` (#514, #516, #1089) ([Roadmap status](https://docs.vexa.ai/roadmap/status.md)).
- Plan: ADR-0035 (settled 2026-08-17) routes all in-meeting acts through `POST /bots/{platform}/{id}/acts` with `acts.v1` enum members; `/speak` and `/chat` become aliases; `/screen` and `/avatar` retired; as of Sep 17 nothing shipped; issue open ([#1089](https://github.com/Vexa-ai/vexa/issues/1089)).
- Hosted MCP lists `speak_in_meeting` and `get_meeting_chat` as hosted-only ([MCP](https://docs.vexa.ai/vexa-mcp.md)); whether they work end to end on hosted is unverified.

## 6. MCP and agent integrations

- MCP: streamable HTTP at `/mcp` (hosted `https://api.cloud.vexa.ai/mcp`, self-host `:18056/mcp` since 0.12.18). Auth via `X-API-Key` or Bearer. Self-host v0.12.27: 17 tools (meetings, recordings, `report_issue`, flows tools `whats_waiting`, `timeline`, `flows_list`, `reactions_list`, `reaction_signal`, `report_friction`, `friction_so_far`); hosted 21 (adds `search_transcripts`, `annotate_meeting`, `get_meeting_chat`, `speak_in_meeting`). Prompts: `vexa.meeting_prep`, `vexa.during_meeting`, `vexa.post_meeting`, `vexa.teams_link_help`. Clients: Claude Code, Codex CLI, Cursor, Gemini CLI, Windsurf natively; Claude Desktop via `mcp-remote`. Hosted `initialize` reports protocol `2024-11-05`. Not in Lite and not in the Helm chart ([MCP](https://docs.vexa.ai/vexa-mcp.md), [Changelog](https://docs.vexa.ai/changelog.md)). Planned tools awaiting routes: `delete_recording`, `delete_meeting`, `create_transcript_share_link`, `get_meeting_bundle`, recording config.
- Agent plane (self-host only): `POST /agent/chat` (SSE: `message-delta`, `tool-call`, `tool-result`, `commit`, `rejected`, `done`), `/agent/invocations`, `/agent/routines` (cron), `/agent/events`, workspace tree/file/git/upload/init/swap; uploads 25 MB; runners: `claude-code` documented (Codex named in README/concepts only); trusted triggers (message, scheduled) get rw, others ro; untrusted input is propose-only ([Agent API](https://docs.vexa.ai/api/agent.md), [README](https://raw.githubusercontent.com/Vexa-ai/vexa/main/README.md)).
- Integrations seen: n8n, OpenClaw, Obsidian bridge (third-party), Twenty CRM and HubSpot repos, Grok plugin ([homepage](https://vexa.ai), [org repos](https://github.com/orgs/Vexa-ai/repositories)).
- Licensing note: personal Claude Pro/Max credentials allowed only for single-user; multi-user needs API key; Settings, Models enforces ([Model credentials](https://docs.vexa.ai/model-credentials-licensing)).

## 7. Auth, tiers, pricing, hosted vs self-host

- Auth: `X-API-Key` (prefix by scope, e.g. `vxa_bot_`, `vxa_tx_`), scopes `bot`/`tx`/`browser`; admin `X-Admin-API-Key` (default port 18057); `expires_in`; token shown once; users created by admin with `max_concurrent_bots`; terminal sign-in via OAuth or emailed link. Key hashing at rest undocumented, and "user-token encryption" is a planned item ([Authentication](https://docs.vexa.ai/authentication.md), [Roadmap status](https://docs.vexa.ai/roadmap/status.md)).
- Pricing ([Pricing](https://vexa.ai/pricing), fetched 2026-11-28): Open Source $0 (Apache 2.0, community support); Individual $12/seat/month (one concurrent bot, unlimited meetings, 12-month audio storage); Build on Vexa $0.30/bot-hour plus $0.20/hr transcription ($0.50 all-in), unlimited bots, webhooks; Enterprise custom (own cloud, security and data-residency review); $2 free credit, $10 minimum top-up. Inconsistency: README says $2 is about 6 hours at $0.30/hr; pricing page says about 4 hours at $0.50/hr.
- Hosted does not include the agent plane; Agent API routes return 502 on hosted and Kubernetes (vexa-platform#324, verified 2026-08-18 per status page).
- Licence: Apache-2.0 for the repo; no feature gating found in open source apart from hosted-only MCP tools. Homepage and pricing claim "open core approved by FINOS" (unverified independently).

## 8. Deployment

- Compose (`make all`): gateway 18056, terminal 13000, admin-api 18057, meeting-api 18080, runtime 18090, agent-api 18100, Valkey, Postgres, versitygw storage 18900, storage-init; 11 services; loopback only; Docker >= 26; Ubuntu 24.04 production target; Apple Silicon arm64 best-effort ([Deployment](https://docs.vexa.ai/deployment.md), [Comparison](https://docs.vexa.ai/comparison)).
- Lite: one image (`vexaai/vexa-lite`), 13 supervised programs plus Postgres and storage sidecars; shared Xvfb so effectively one browser session at a time; Valkey ephemeral; no MCP, no gateway-fronted agent API ([Lite](https://docs.vexa.ai/deployment-lite.md)).
- Helm: 7 Deployments + 2 StatefulSets, 1.55 vCPU / 4 GiB requested total; bare Pod per bot with `restart: Never`; RBAC limited to Pod create/watch/delete; meetingApi replicas default 2; optional pgbouncer; you supply S3; no NetworkPolicy; PodDisruptionBudgets; `TRANSCRIPTION_MODEL` not plumbed ([K8s](https://docs.vexa.ai/deployment-kubernetes.md)). Runtime backends: `docker`, `process`, `k8s`.
- Not shipped (per Vexa): backup/DR procedure, automated upgrade path, published hardware minimum for Lite/K8s; no tested fully air-gapped install ([Comparison](https://docs.vexa.ai/comparison), [Security](https://docs.vexa.ai/security-compliance)). Contrast: README claims regulated banks run Vexa air-gapped today (unverified).

## 9. UI, SDKs, analytics

- Terminal workbench (Next.js, dockview): meetings (upcoming/live/review), live transcript, per-meeting prep and post-process agent, workspace chat, Settings, Models, sharing.
- Legacy dashboard (0.10): magic-link login, meeting CRUD, bot control, live updates, webhook config, recording playback, transcript search; now optional/deprecated ([v0.10](https://newreleases.io/project/github/Vexa-ai/vexa/release/v0.10)). Telegram bot service existed in 0.10 (status in 0.12 unknown).
- SDKs: `vexa-slim` Python SDK against the gateway (architecture page); PyPI `vexa-client` (could not verify content); TypeScript example client repo; no official TS SDK found. API: OpenAPI 3.1 (Swagger has 61 secured operations referencing a missing auth scheme, #531).
- Analytics: no product analytics API. Observability: `make probe` nine-stage journey; `/health` with STT probe and pipeline depth (503 above 100 pending); post-meeting hooks (`POST_MEETING_HOOKS`) existed in 0.9 for billing/analytics.

## 10. Security and privacy

- Gateway derives identity server-side; internal services trust gateway-asserted identity; fail-closed. v0.12.27 stripped authority headers by prefix, stopped returning webhook secret, refuse placeholder secrets at boot.
- SSRF-pinned ICS fetch, webhook private-destination blocking (`VEXA_SYSTEM_WEBHOOK_ALLOW_PRIVATE_HTTP`).
- Agents treated as untrusted and prompt-injectable: isolated ephemeral containers, granted workspaces only. But agent egress is unrestricted, no NetworkPolicy in Helm, default toolset includes Bash/WebSearch/WebFetch ([Security](https://docs.vexa.ai/security-compliance)).
- No certifications claimed (no SOC 2, ISO, HIPAA); no at-rest encryption; no retention policy; SBOM and vuln scanning not described. Compliance artifacts: FINOS CALM architecture file, OpenSSF security-insights, license gating, SECURITY.md.
- Deletion: terminal meetings' transcripts and recordings erasable; backups follow operator retention.

## 11. Roadmap and planned work (consolidated)

- Open milestones: v0.12.24 (frozen 2026-08-26, 8 open/8 closed), v0.12.20 and v0.12.19 (parked), v0.13 "features" (58 open/2 closed), backlog (102 open/79 closed); none dated ([milestones](https://github.com/Vexa-ai/vexa/milestones)). Repo shows 532 open issues, 3.0k stars (3,017 on homepage), 559 forks, 2,641 commits, Apache-2.0 ([repo page](https://github.com/Vexa-ai/vexa)).
- Delivery tracker (all "Planned"): auth spine, owner-check adoption, real meetings list, routines for scheduled meetings, docs-to-meetings binding, WebSocket coverage, bucket and transcript encryption, token hashing; calendar OAuth deferred ([Roadmap status](https://docs.vexa.ai/roadmap/status.md)).
- 0.13 "minutes" line: v0.13.1 alpha (2026-09-07): agent chat over transcripts/documents/calendar, emailed-link sign-in, flows, MCP delegated tokens, workspaces; not production; lacks deletion/retention controls ([releases](https://github.com/Vexa-ai/vexa/releases)). vexa.ai shows v0.13.4; docs branch `codex/v0.13.4` unreleased as of 2026-10-26.
- Long-range stages: sealed contracts, execution core, trust (SPIRE, Keycloak token exchange, Envoy MCP gateway), triggers, capabilities, enterprise (Okta/Entra SSO, SCIM, air-gapped zero egress) ([Stages](https://docs.vexa.ai/roadmap/stages.md)).

## 12. Architecture notes worth learning from

- Domains: Meetings (bot TypeScript; meeting-api Python) and Agents (agent-api Python) over one gateway (FastAPI, hexagonal, scope enforcement, `/ws` multiplex) and one runtime kernel (`runtime.v1`) that spawns bots and agents as isolated workloads on process/Docker/K8s backends ([Architecture](https://docs.vexa.ai/architecture/modules.md)).
- Sealed versioned contracts (16 `*.v1` with sha256 seals checked in CI), L1 to L4 eval levels including live real-meeting scoring for completeness, leakage, and attribution. Worth copying: contract seals, `make probe`, honest failure reasons.
- Data: Postgres (metadata, transcripts), Valkey (bus, streams, scheduler; replaced Redis in 0.12.23), versitygw S3 (replaced MinIO in 0.12.28), git for knowledge.
- Evolution: 0.9 had WhisperLive-based transcription and Zoom native SDK; 0.10 (723 commits, Apr 2026) removed bot-manager, collector, WhisperLive, moved buffering into the bot, added runtime-api and Helm; 0.12 carved a new control plane and dropped features (speak, config, chat, screen, Zoom SDK, share links) not yet re-wired.
- Teams speaker attribution via RTP contributing sources is a notable technique.

## 13. Gaps and weaknesses VoxAgent could beat

1. Bot cannot speak or chat in the open-core 0.12 despite TTS having existed in 0.9/0.10; no mid-call control. This is the largest gap for an in-meeting agent product.
2. Real-time delivery is contradictory (WebSocket live vs "planned, polling today"); no documented latency numbers or benchmarks.
3. Translation is undocumented; language list absent.
4. Agent plane absent from hosted and incomplete on K8s; Lite lacks MCP.
5. Security posture: no at-rest encryption, unrestricted agent egress, no NetworkPolicy, no certifications, no tested air-gap despite marketing claims.
6. Zoom: web client only, some accounts refused; ~4 to 7 percent unattributed rows under crosstalk; concurrency in Lite is effectively one bot.
7. Docs drift: inconsistent lead times, free-credit hours, agent endpoints, 17 vs 21 tools; API returns 403 instead of 429 at the cap; webhook history reads wrong store; Swagger auth scheme missing.
8. No official SDKs; no recording playback; recordings audio-only; no calendar OAuth; no billing or retention controls in OSS.
9. Operational gaps: no backup/DR, no upgrade automation, bot image amd64-only and must be built locally.

## 14. Contradictions and unverified items

- README: `POST /agent/meeting/{start,process}` removed and 404; docs Agent API and live-copilot pages still document `/api/meeting/*`. The status page still lists the live copilot as built and proven.
- README tracker: WebSocket multiplex planned; WebSocket docs and vexa.ai homepage present it as live.
- Hosted MCP exposes `speak_in_meeting`; README says speak 404s in open core.
- Docs say `left_alone` window 10 minutes; auto-join lead 60 s vs 120 s.
- Unverified: PyPI client contents; GPU concurrency figure; sub-second latency; 99/109/100+ language counts; "FINOS-approved open core"; customer claims; releases beyond the 10 most recent; individual issue threads except #1089.

## 15. Sources

- Repo and README: https://github.com/Vexa-ai/vexa , https://raw.githubusercontent.com/Vexa-ai/vexa/main/README.md
- Org repos: https://github.com/orgs/Vexa-ai/repositories ; https://github.com/Vexa-ai/vexa-desktop ; https://github.com/Vexa-ai/vexa-core
- Milestones: https://github.com/Vexa-ai/vexa/milestones ; ADR issue: https://github.com/Vexa-ai/vexa/issues/1089 ; releases: https://github.com/Vexa-ai/vexa/releases
- Older releases: https://newreleases.io/project/github/Vexa-ai/vexa/release/v0.9 , .../v0.10 , .../v0.10.6.1
- Docs: https://docs.vexa.ai , /roadmap/status.md , /roadmap/stages.md , /changelog.md , /api/meetings.md , /api/calendar.md , /api/agent.md , /api/settings.md , /websocket.md , /webhooks.md , /authentication.md , /configuration.md , /vexa-mcp.md , /deployment.md , /deployment-lite.md , /deployment-kubernetes.md , /architecture/modules.md , /concepts.md , /core/meetings.md , /comparison , /security-compliance , /how-to/custom-stt , /how-to/live-copilot.md , /model-credentials-licensing , /transcription-quality
- Commercial: https://vexa.ai , https://vexa.ai/pricing
- Unverified third-party: https://pypi.org/project/vexa-client/ , https://www.blog.brightcoding.dev/2026/02/28/vexa-the-self-hosted-meeting-bot-api-revolution
