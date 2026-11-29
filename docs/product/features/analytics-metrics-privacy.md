# Analytics, metrics and privacy

What VoxAgent measures, who sees it, and how it treats the people in the call. IDs `VA-OBS-*` (analytics and metrics) and `VA-PRIV-*` (privacy and consent) from the [feature matrix](../feature-matrix.md#obs-analytics-and-metrics).

Owner rules ([.claude/rules/privacy-analytics.md](../../../.claude/rules/privacy-analytics.md)):

- One setting disables all product analytics. The setup wizard asks, with "turn on" preselected and "keep it off" available; unattended installs (container, Compose, Kubernetes, headless service) default to on unless `VOXAGENT_ANALYTICS_ENABLED=false` (owner, 2026-11-29). "Enterprise", meaning a deployment run as a service for many users, has no bearing on it (owner, Q-11). Off means no analytics egress.
- Zero egress (analytics off, every provider local): VoxAgent connects only to the meeting platform, plus any providers self-hosted on the operator's own hosts; the harness still reaches its own model provider, which VoxAgent does not control (VA-DEPLOY-15).
- Users see their own usage analytics in the app. Prometheus `/metrics` is separate, local, and never pushed anywhere by default.
- Transcripts, audio and secrets never go into analytics events. Every event is documented in the spec.

Neither reference product has product analytics or metrics ([VC §2.15][vc-analytics], [VX §9][vx-ui]), and neither has a consent or recording-notice flow ([VC §2.10][vc-safety]). Both are VoxAgent differentiators.

Three kinds of data are kept apart throughout:

| Kind                    | Example                                                 | Where it goes                                                                                                                                  |
| :---------------------- | :------------------------------------------------------ | :--------------------------------------------------------------------------------------------------------------------------------------------- |
| **Meeting content**     | audio, transcript, chat, boards, recordings             | Only the operator's deployment and the providers the operator chose. Never analytics.                                                          |
| **Product analytics**   | "a session started on Meet", "STT provider kind: local" | Shown to the user; sent to the analytics intake (VoxAgent-operated by default, or the operator's own) only when analytics is on (owner, Q-10). |
| **Operational metrics** | latency histograms, error counts                        | Local Prometheus endpoint; scraped by the operator's own tools.                                                                                |

## MVP

### VA-OBS-01 One analytics switch

- **What:** A single setting turns all product analytics on or off. The setup wizard asks explicitly, with "turn on" preselected; unattended installs default to on, and `VOXAGENT_ANALYTICS_ENABLED=false` turns it off. Every unattended-install example shows that variable.
- **Why:** Owner constraint (owner, 2026-11-29, refining Q-11). Whether a deployment is an enterprise one has no bearing on the setting (owner, Q-11).
- **User story:** As a user, I turn analytics off in one place and know nothing more is sent.
- **Acceptance sketch:** The switch is a required step of the setup wizard (VA-DOCS-01) and in settings; the choice is logged with its source and time; turning it off stops event sending immediately and discards queued events not yet sent; the state and its source are shown in the UI; a docs lint check fails when an unattended-install example omits the variable.
- **Edge cases:** Changing the setting while offline.
- **Privacy:** Off means zero analytics egress, verified by VA-DEPLOY-15.

### VA-OBS-02 Analytics intake

- **What:** Software usage analytics go to a VoxAgent-operated intake by default (owner, Q-10); an operator can point them at an intake they run, or turn export off and keep them local. The intake is a documented, vendor-neutral contract; which service backs VoxAgent's own intake is owner question Q-60.
- **Why:** Owner constraint: a fully self-hosted deployment sends no analytics off the operator's infrastructure.
- **User story:** As a self-hoster, I collect my team's usage on my own server, or send none at all.
- **Acceptance sketch:** The intake URL is a setting (`default`, own URL, or `off`); events are batched, queued offline and retried; the only identifier is a resettable install id.
- **Edge cases:** Intake unreachable or not yet available (bounded local queue; old events dropped, not grown without limit).
- **Privacy:** The intake is shown on the privacy page and in the data-flow view in the app.

### VA-OBS-03 Usage analytics visible to the user

- **What:** An in-app page showing the user's own usage: meetings joined, time in calls, speaking time, interruptions, provider kinds used, failures and latency trends.
- **Why:** Owner constraint; neither reference product offers it.
- **User story:** As a user, I see how much my agent talked this week and how fast it responded.
- **Acceptance sketch:** Works with analytics off (computed locally from SQLite usage history plus hourly rollups of the Prometheus metrics, kept 30 days by default (owner, Q-10)); shows exactly the events that would be (or were) sent when on; history can be exported and deleted on demand.
- **Edge cases:** Several users on one shared backend (each sees their own; admins see aggregates, per spec).
- **Privacy:** The page doubles as the transparency view: what you see is what is sent.

### VA-OBS-04 Documented event catalogue

- **What:** Every analytics event is listed in the spec with its fields, purpose and an example; the app cannot send an undocumented event.
- **Why:** Owner rule.
- **User story:** As a privacy reviewer, I can read the full list of what VoxAgent reports.
- **Acceptance sketch:** Events are checked against the catalogue in CI; fields never include transcript text, audio, chat, participant names, meeting links or secrets.
- **Edge cases:** Error messages that embed content (must be reduced to error codes).
- **Privacy:** Core control.

### VA-OBS-05 Prometheus metrics

- **What:** A local `/metrics` endpoint in Prometheus format for operators.
- **Why:** Owner constraint.
- **User story:** As an operator, I add VoxAgent to my existing Prometheus and alert on failed joins.
- **Acceptance sketch:** Available on every deployment target; not pushed anywhere by default; authentication and bind address configurable; metric names documented.
- **Edge cases:** High-cardinality labels (no per-meeting or per-person labels).
- **Privacy:** No content and no personal data in metric names or labels.

### VA-OBS-06 Pipeline latency and health metrics

- **What:** Metrics for each stage of hearing, deciding and speaking (VAD, STT, turn wait, agent think time, TTS, playback), plus join outcomes and errors.
- **Why:** Makes the latency budget (VA-VOICE-22) measurable; Vexa exposes pipeline depth in its health check ([VX §9][vx-ui]).
- **User story:** As an operator, I see that remote TTS adds a second and switch to a local voice.
- **Acceptance sketch:** Each stage has a histogram; join failures are counted by typed reason (VA-JOIN-15).
- **Privacy:** Timings and counts only.

### VA-OBS-07 Per-call logs, shared only on request

- **What:** Each session has a log for debugging; sharing it (for example in a bug report) is an explicit user action that shows what will be shared.
- **Why:** Parity: Vibeconferencing's "Share this call's log", with continuous remote logging off by default ([VC §2.10][vc-safety]).
- **User story:** As a user hitting a bug, I attach my call log to an issue after reviewing it.
- **Acceptance sketch:** Logs stay local; sharing offers to strip transcript text; logs follow retention (VA-PRIV-05).
- **Privacy:** Logs may contain transcript text, so they are treated as meeting content.

### VA-PRIV-01 AI disclosure on join

- **What:** When admitted, the agent tells the meeting it is an AI agent, who it acts for, and whether it transcribes or records; the text is configurable.
- **Why:** No consent or disclosure flow exists in either reference product ([VC §2.10][vc-safety]). On by default; the operator can turn it off (owner answer to Q-9, 2026-11-28), with a confirmation and an audit entry ([spec §5.1](../../specs/analytics-metrics-privacy.md#51-ai-disclosure-setting-va-priv-01-q-9)).
- **User story:** As a participant, I know an AI is listening and on whose behalf.
- **Acceptance sketch:** Spoken and posted to chat by default; also on the avatar when there is one; repeated for late joiners where the platform shows joins.
- **Edge cases:** Silent mode (chat only). Platforms without chat.
- **Privacy:** The core consent signal.

### VA-PRIV-03 Data-flow visibility

- **What:** For each session the UI shows which outside parties receive its data: the meeting platform, the STT and TTS providers, the harness's model provider (as far as VoxAgent knows), and analytics.
- **Why:** Remote providers, and realtime voice in particular, send participant audio off the machine ([VC §2.10][vc-safety]).
- **User story:** As an operator, I see at a glance that this session's audio goes only to my local model.
- **Acceptance sketch:** Shown before joining and during the session; changes when providers change.
- **Privacy:** Makes egress visible.

### VA-PRIV-04 Delete a meeting's data

- **What:** The operator can delete a session's transcript, chat, boards, recordings and logs.
- **Why:** Vexa ships deletion of meeting artefacts ([VX §1][vx-sum]).
- **User story:** As an operator, when a participant asks, I delete everything from that meeting.
- **Acceptance sketch:** Deletes from the deployment's storage; refused while the session is live (as Vexa does) or ends it first, per spec; logged without content.
- **Edge cases:** Data already sent to a remote provider (outside VoxAgent's control; the UI says so). Backups.
- **Privacy:** Core data control.

## v1

### VA-PRIV-02 Recording consent

- **What:** Recording starts only after an announcement, shows a visible indicator for its whole duration, and stops if the operator or (per policy) a participant objects.
- **Why:** Ships with recording (VA-PART-12); no consent flow upstream ([VC §3][vc-gaps]).
- **Acceptance sketch:** No recording file exists for audio before the announcement finished.

### VA-PRIV-05 Configurable retention

- **What:** Meeting content is deleted automatically after a configurable period, per kind (transcripts, recordings, logs).
- **Why:** Vexa has no retention policy ([VX §10][vx-sec]).
- **Acceptance sketch:** Defaults documented; expired data is removed by a scheduled job and the removal is counted in metrics.

### VA-PRIV-06 Encryption at rest

- **What:** Transcripts, recordings, boards and secrets are encrypted on disk.
- **Why:** Planned but not shipped in Vexa ([VX §13][vx-gaps]).
- **Acceptance sketch:** A copied data directory without the key reveals no content.

### VA-PRIV-07 Inbound-call allowlists, set only by the user

- **What:** Who may call the agent (or start a direct conversation with it) is an allowlist per agent and platform that only the operator sets, never the agent.
- **Why:** Inbound calls and direct conversations moved to v1 with the owner's answers to Q-8 and Q-17; upstream makes allowlists settings-only, never API-changeable ([VC §2.10][vc-safety]).
- **Acceptance sketch:** An empty allowlist answers nobody; the agent cannot read or change it; declined callers are logged with a hashed id only. Keypad passcodes for phone calls stay later with VA-JOIN-08.

## Later

| ID         | Feature                            | Note                                                             |
| :--------- | :--------------------------------- | :--------------------------------------------------------------- |
| VA-OBS-08  | Example dashboards for the metrics | Once metric names settle.                                        |
| VA-PRIV-08 | Enterprise SSO and SCIM            | Planned in Vexa ([VX §11][vx-road]); for shared remote backends. |

[vc-safety]: ../../research/vibe-conferencing-feature-inventory.md#210-permissions-and-safety
[vc-analytics]: ../../research/vibe-conferencing-feature-inventory.md#215-analytics
[vc-gaps]: ../../research/vibe-conferencing-feature-inventory.md#3-ux-observations-strengths-gaps
[vx-sum]: ../../research/vexa-feature-inventory.md#1-summary-table
[vx-ui]: ../../research/vexa-feature-inventory.md#9-ui-sdks-analytics
[vx-sec]: ../../research/vexa-feature-inventory.md#10-security-and-privacy
[vx-road]: ../../research/vexa-feature-inventory.md#11-roadmap-and-planned-work-consolidated
[vx-gaps]: ../../research/vexa-feature-inventory.md#13-gaps-and-weaknesses-voxagent-could-beat
