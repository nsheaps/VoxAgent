# Spec: analytics, metrics and privacy

- Status: draft
- Area: `VA-OBS`, `VA-PRIV` ([feature doc](../product/features/analytics-metrics-privacy.md), matrix: [OBS](../product/feature-matrix.md#obs-analytics-and-metrics), [PRIV](../product/feature-matrix.md#priv-privacy-and-consent))
- Related decisions: [0008 observability and analytics](../decisions/0008-observability-and-analytics.md), [0012 encryption key management](../decisions/0012-encryption-key-management.md) (both `proposed`)
- Owner rule: [privacy-analytics.md](../../.claude/rules/privacy-analytics.md)
- Depends on: [voice pipeline](voice-pipeline.md), [agent harness and tools](agent-harness-and-tools.md), [meeting join](meeting-join-and-platforms.md), [participation](meeting-participation.md), [deployment](deployment-and-service.md) specs
- Owner questions this spec depends on: Q-10, Q-11, Q-28, Q-35 (see [Assumptions](#9-assumptions-on-open-questions)); answered: Q-9 (2026-11-28, [§5.1](#51-ai-disclosure-setting-va-priv-01-q-9))
- Related decision: [0017 configurable AI disclosure](../decisions/0017-configurable-ai-disclosure.md)

What VoxAgent measures, who sees it, and how it treats the people in the call: the analytics switch and destinations, the in-app usage page, the event catalogue, Prometheus metrics, per-call logs, AI disclosure, data-flow visibility, deletion, and (v1) recording consent, retention and encryption at rest.

## 1. Three kinds of data

```mermaid
flowchart LR
  subgraph Svc["voxagentd"]
    sess["Sessions"]
    content[("Meeting content: transcript, chat, boards, recordings, logs (encrypted at rest, v1)")]
    ev["Analytics recorder (catalogue-checked)"]
    store[("Local event store")]
    exp["Exporter"]
    met["Metrics registry"]
  end
  sess --> content
  sess --> ev
  ev --> store
  store --> usage["In-app usage page"]
  store --> exp
  exp -- "only if analytics on, destination set, not zero egress" --> coll["Operator's collector"]
  sess --> met
  met --> prom["GET /metrics (pull only)"]
  prom --> scraper["Operator's Prometheus"]
  content --> ui["Operator UI and API"]
  content -. "never" .-x exp
```

| Kind                | Contents                                                            | Leaves the deployment                                                                             |
| :------------------ | :------------------------------------------------------------------ | :------------------------------------------------------------------------------------------------ |
| Meeting content     | Audio, transcript, chat, boards, captures, recordings, memory, logs | Only to the meeting platform and the providers the operator chose. Never in analytics or metrics. |
| Product analytics   | Catalogue events (§3)                                               | Only when analytics is on, a destination is set, and egress mode is `normal`.                     |
| Operational metrics | Counters and histograms (§4)                                        | Never pushed; pulled by the operator's tools.                                                     |

## 2. Analytics settings

| Key                     | Default                                         | Notes                                                                                                |
| :---------------------- | :---------------------------------------------- | :--------------------------------------------------------------------------------------------------- |
| `deployment.edition`    | `standard`                                      | `standard` or `enterprise`; set at install time (Q-11).                                              |
| `analytics.enabled`     | `true` for `standard`, `false` for `enterprise` | The single switch (`VA-OBS-01`).                                                                     |
| `analytics.destination` | unset                                           | `{ kind: 'posthog' \| 'umami' \| 'http', url, key? }`; `key` is a secret. Unset = local only (Q-10). |
| `analytics.installId`   | random UUID v4 at first start                   | Resettable; the only identifier in events.                                                           |
| `analytics.queueMax`    | 10000 events                                    | Oldest events dropped first when the destination is unreachable.                                     |

`DO_NOT_TRACK=1` in the service's environment forces `analytics.enabled` to `false` and shows that in the UI; it can only turn analytics off. Egress mode `zero` (deployment spec) disables the exporter whatever the switch says.

## 3. Event catalogue (`VA-OBS-04`)

### 3.1 Envelope

```ts
interface AnalyticsEvent<N extends EventName, P> {
  event: N;
  schemaVersion: 1;
  installId: string; // UUID, resettable
  ts: string; // ISO 8601, truncated to the minute
  appVersion: string;
  target: 'macos' | 'linux' | 'container' | 'kubernetes';
  props: P;
}
```

### 3.2 Events (MVP)

Every property is an enum, a boolean, a bucketed number or a count. No free text, no ids other than `installId`, no names, URLs, meeting codes, transcript or chat text, audio, prompts, error messages or secrets.

| Event                | When                                                      | Properties                                                                                                                                                                                                                                                                         | Purpose                               |
| :------------------- | :-------------------------------------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :------------------------------------ |
| `app_started`        | Service start                                             | `osFamily: 'macos' \| 'linux'`, `arch: 'x64' \| 'arm64'`                                                                                                                                                                                                                           | Active installs, platforms to support |
| `setup_completed`    | Wizard or `voxagent setup` succeeds                       | `harness: HarnessId`                                                                                                                                                                                                                                                               | Which harnesses people use            |
| `session_started`    | Session reaches `active`                                  | `platform: PlatformId`, `harness: HarnessId`, `hearingSource: 'captions' \| 'stt'`, `sttKind: ProviderKind \| 'none'`, `ttsKind: ProviderKind`, `mode: Mode`, `agentsInMeeting: 1 \| 2 \| '3+'`                                                                                    | Feature and provider mix              |
| `session_ended`      | Session reaches `left` or `failed`                        | `platform`, `outcome: 'left' \| 'failed'`, `reasonCode: SessionReason['code']`, `durationBucket: '<5m' \| '5-15m' \| '15-60m' \| '1-3h' \| '>3h'`, `utterances: count`, `interruptions: count`, `approvalsAsked: count`, `unknownSpeakerBucket: '0' \| '<5%' \| '5-20%' \| '>20%'` | Reliability, typed failure reasons    |
| `latency_summary`    | With `session_ended`                                      | per stage of the voice spec §8: `p50Ms`, `p95Ms` (rounded to 50 ms); `sttKind`, `ttsKind`                                                                                                                                                                                          | Latency budget across real installs   |
| `provider_error`     | A provider error event, at most once per code per session | `role: 'stt' \| 'tts'`, `kind: ProviderKind`, `code: ProviderErrorCode`                                                                                                                                                                                                            | Provider reliability                  |
| `approval_decided`   | An `ask` approval ends                                    | `scope: Scope`, `decision: 'approved' \| 'denied' \| 'timed_out'`                                                                                                                                                                                                                  | Whether defaults are right            |
| `selftest_completed` | Self-test finishes                                        | `failedStages: StageName[]`                                                                                                                                                                                                                                                        | Setup problems                        |

The catalogue lives as one machine-readable schema in the repository; the docs table is generated from it (`VA-DOCS-06`). Adding an event or property is a spec change.

### 3.3 Enforcement

- The recorder accepts only catalogue events and validates every property against its type before storing; an invalid event is dropped and counted in `voxagent_analytics_rejected_total`.
- Error messages are never recorded; only codes.
- A CI test runs the scripted call with seeded names, URLs, transcript phrases and secrets, then scans the local event store and the exporter's output for any of them.

## 4. Metrics (`VA-OBS-05`, `VA-OBS-06`)

- `GET /metrics` in Prometheus text format on the service port. Without credentials it answers only requests from loopback; other clients need a `read_only` or operator API key. `metrics.listen` may set a separate address for a scraper network.
- No metric is pushed. OTLP export of traces and metrics is a separate operator setting, off by default ([decision 0008](../decisions/0008-observability-and-analytics.md)).
- Labels come only from closed sets: `platform`, `provider_kind`, `provider` (configured provider id), `role`, `stage`, `outcome`, `reason`, `scope`, `decision`, `code`, `kind`. Never a session id, agent name, participant, meeting or URL.

| Metric                                            | Type      | Labels                                        | Req.             |
| :------------------------------------------------ | :-------- | :-------------------------------------------- | :--------------- |
| The eight latency histograms of the voice spec §8 | histogram | `platform`, `provider_kind`, `provider`       | OBS-06, VOICE-22 |
| `voxagent_sessions_active`                        | gauge     | `platform`                                    | OBS-06           |
| `voxagent_session_end_total`                      | counter   | `platform`, `outcome`, `reason`               | OBS-06, JOIN-15  |
| `voxagent_join_seconds`                           | histogram | `platform`, `stage` (`to_lobby`, `to_active`) | OBS-06           |
| `voxagent_provider_errors_total`                  | counter   | `role`, `provider_kind`, `provider`, `code`   | OBS-06           |
| `voxagent_utterances_total`                       | counter   | `outcome`                                     | OBS-06           |
| `voxagent_speech_queue_depth`                     | gauge     | none (summed over sessions)                   | OBS-06           |
| `voxagent_unknown_speaker_ratio`                  | histogram | `platform`                                    | VOICE-05         |
| `voxagent_approvals_total`                        | counter   | `scope`, `decision`                           | AGENT-15         |
| `voxagent_analytics_rejected_total`               | counter   | none                                          | OBS-04           |
| `voxagent_analytics_queue_events`                 | gauge     | none                                          | OBS-02           |
| `voxagent_retention_deleted_total` (v1)           | counter   | `kind`                                        | PRIV-05          |

## 5. Contracts for privacy features

```ts
// VA-PRIV-03: GET /v1/sessions/{s}/data-flow, and GET /v1/agents/{a}/data-flow before joining
interface DataFlow {
  sessionId?: string;
  parties: {
    role:
      | 'meeting_platform'
      | 'stt'
      | 'tts'
      | 'harness_model'
      | 'analytics'
      | 'adapter_updates'
      | 'model_download';
    name: string; // e.g. "Google Meet", provider id, "Your harness's model provider"
    egress: 'none' | 'remote';
    receives: ('audio' | 'transcript_text' | 'agent_text' | 'events')[];
    known: boolean; // false when VoxAgent cannot know (the harness's model provider)
  }[];
  updatedAt: string;
}

// VA-PRIV-01: deployment level in settings (`privacy.disclosure`), agent level on the agent
interface DisclosureSettings {
  enabled: boolean; // default true; see §5.1 for levels and who may change it
  text: string; // template, default below
  displayNameSuffix: string; // default " (AI)"
  repeatForLateJoiners: boolean; // default true
}

// VA-PRIV-04: DELETE /v1/sessions/{s}/data?endSession=true|false
interface DeletionRecord {
  sessionId: string;
  deletedAt: string;
  kinds: (
    'transcript' | 'chat' | 'captures' | 'recordings' | 'boards' | 'memory' | 'notes' | 'logs'
  )[];
  requestedBy: 'operator' | 'retention';
}
```

Default disclosure template: `Hi, I'm {agentName}, an AI agent for {operatorName}. I'm transcribing this call{recording, ", and recording it"}. You can ask me to leave at any time.`

### 5.1 AI disclosure setting (`VA-PRIV-01`, Q-9)

The owner answered Q-9 ([Q-09](../decisions/questions/Q-09-ai-disclosure-on-join.md)) on 2026-11-28: the AI disclosure can be turned off. It stays **on by default**; turning it off is an explicit operator choice that is confirmed, logged and visible ([decision 0017](../decisions/0017-configurable-ai-disclosure.md)).

**The setting** is `disclosure.enabled` (boolean). It exists at three levels; the most specific level that is set wins:

| Level      | Where it is set                                                                                                                                                                            | Unset means                   |
| :--------- | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :---------------------------- |
| Session    | `POST /v1/sessions` body field `disclosure: 'on' \| 'off'` with operator credentials only; the join dialog in the UI (no CLI in the MVP)                                                   | use the agent level           |
| Agent      | `PATCH /v1/agents/{a}` field `disclosure.enabled`; the agent's Privacy section in the UI; `voxagent disclosure off --agent <a> --acknowledge-risk` (`on` to turn back on, `show` to print) | use the deployment level      |
| Deployment | `privacy.disclosure.enabled` in `config.yaml`, `VOXAGENT_PRIVACY_DISCLOSURE_ENABLED`, `PUT /v1/settings`, Settings → Privacy, `voxagent disclosure off --deployment --acknowledge-risk`    | `true` (the built-in default) |

```ts
// GET /v1/sessions/{s}/disclosure, and GET /v1/agents/{a}/disclosure before joining
interface EffectiveDisclosure {
  enabled: boolean;
  source: 'default' | 'deployment' | 'agent' | 'session'; // the level that decided
  fixedAt?: string; // ISO 8601; set once the session enters `joining`
}

// Entries in the privacy audit log: GET /v1/audit?kind=disclosure (operator only)
type DisclosureAuditEntry =
  | {
      kind: 'disclosure_setting_changed';
      at: string;
      level: 'deployment' | 'agent' | 'session';
      targetId?: string; // agent or session id
      from: boolean | 'unset';
      to: boolean | 'unset';
      actor: DisclosureActor;
      riskAcknowledged: boolean; // true for every change to `false` made through UI, API or CLI
    }
  | {
      kind: 'session_without_disclosure';
      at: string; // when the session entered `active`
      sessionId: string;
      agentId: string;
      platform: PlatformId;
      source: EffectiveDisclosure['source'];
    };

interface DisclosureActor {
  surface: 'ui' | 'api' | 'cli' | 'config_file' | 'environment';
  keyId?: string; // the API key id (agent harness spec §9.2); 'operator' for the operator token
}
```

Audit entries hold no meeting content. They are kept until the operator deletes them or the whole data directory; retention (`VA-PRIV-05`) does not expire them.

Rules:

1. **Only the operator decides.** No agent surface can change the setting: `join_call` has no `disclosure` parameter, `disclosure.*` is not an agent-settable preference (agent harness spec §5), and a `POST /v1/sessions` with `disclosure` from an agent credential fails with `forbidden_scope`.
2. **Fixed per session.** The effective value is computed once, when the session enters `joining` (the display name is chosen then), and does not change for that session. Changes made later apply to the next session.
3. **Turning it off needs an acknowledged risk.** The UI shows a confirmation that names the legal and platform-terms risk and links the privacy page (`VA-DOCS-08`). The API needs `acknowledgeRisk: true` in the same request; the CLI needs `--acknowledge-risk`, or asks interactively on a terminal. Without it the change is rejected with `invalid_argument`. Turning it on never needs a confirmation.
4. **Config and environment are trusted but announced.** A `false` from `config.yaml` or the environment cannot be confirmed interactively; the service accepts it, writes a `disclosure_setting_changed` entry with that surface when the value differs from the last one it saw, logs a warning at start, and the UI shows a persistent banner ("AI disclosure is off for this deployment" or "... for N agents").
5. **Always visible to the operator.** Wherever an agent or session is shown (agent list, agent page, join dialog, session view, `voxagent disclosure show`), the effective value and its `source` are shown; "Disclosure off" is a badge, never hidden behind a menu.

**What turns off** when the effective value is `false`:

| Item                                            | Requirement      |
| :---------------------------------------------- | :--------------- |
| Spoken disclosure on admission                  | `VA-PRIV-01.AC1` |
| Chat disclosure on admission and in silent mode | `VA-PRIV-01.AC2` |
| `displayNameSuffix` on the display name         | `VA-PRIV-01.AC3` |
| Repeats for late joiners                        | `VA-PRIV-01.AC4` |
| The "AI" label on the avatar (v1)               | `VA-PART-10.AC5` |

**What stays regardless:**

| Item                                                                                                                             | Why                                                                            |
| :------------------------------------------------------------------------------------------------------------------------------- | :----------------------------------------------------------------------------- |
| Labels the platform itself applies to the agent's participant (table below)                                                      | VoxAgent does not control them and MUST NOT hide, imitate or work around them. |
| The recording announcement and indicator (`VA-PRIV-02`, v1)                                                                      | Recording consent is a separate, legally driven notice; it has no off switch.  |
| The audit entries above, and the session log line stating the effective value and its source                                     | Who turned it off, and which sessions ran without it, stays answerable.        |
| The standing harness instruction to answer truthfully when a participant asks whether it is an AI (agent harness spec §8 rule 5) | Turning off the announcement is not permission to deny being an AI.            |
| The operator-side badge (rule 5)                                                                                                 | The operator always knows.                                                     |

**Platform-applied labels.** These are applied by the platform to participants (here: the agent's browser participant) and shown to others; VoxAgent cannot and does not turn them off. None found is AI-specific: no primary source was found that Meet, Zoom, Teams or Jitsi requires or applies an AI label (the other v1 platforms are not yet checked) to a participant joining through the web client. If a platform adds one, it stays on; the adapter MUST NOT suppress it.

| Platform                                        | Label others may see                                                                                                                | Source                                                                                                                                                                             | Status                                                                           |
| :---------------------------------------------- | :---------------------------------------------------------------------------------------------------------------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------- |
| Google Meet                                     | "External" badge for participants outside the host's organisation, on by default, configured by the host's Workspace admin          | [Workspace Updates, March 2023](https://workspaceupdates.googleblog.com/2023/03/external-label-for-google-meet.html), [Meet Help](https://support.google.com/meet/answer/12306717) | Label verified; whether it shows for guests without a Google account: unverified |
| Zoom (v1)                                       | "(Guest)" for participants not signed in or outside the host's account, when the host account enables "Identify guest participants" | Only a secondary source found ([U-M knowledge base](https://teamdynamix.umich.edu/TDClient/30/Portal/KB/ArticleDet?ID=3303)); Zoom's own article not found                         | Unverified                                                                       |
| Teams (v1)                                      | "Unverified" for anonymous participants Teams cannot verify; "External" for other organisations                                     | [Trust indicators](https://learn.microsoft.com/microsoftteams/trust-indicators), [anonymous participants](https://learn.microsoft.com/microsoftteams/anonymous-users-in-meetings)  | Verified                                                                         |
| Slack huddles, Discord, WhatsApp, Telegram (v1) | Not researched yet                                                                                                                  | None                                                                                                                                                                               | Unverified; checked when each adapter is specified in detail                     |
| Jitsi Meet (later)                              | None known                                                                                                                          | No source found                                                                                                                                                                    | Unverified                                                                       |
| `test`                                          | A configurable platform label (meeting join spec §8)                                                                                | Test fixture                                                                                                                                                                       | Used by `VA-PRIV-01.AC12`                                                        |

**Risk note.** Turning disclosure off can break the law or a platform's terms. Many jurisdictions require every party's consent before a call is recorded, and some treat transcription the same way; platforms may restrict automated or AI participants in their terms, and an undisclosed agent raises the risk of an account being flagged (`account_challenged`). VoxAgent does not decide whether a given call is lawful. The privacy page (`VA-DOCS-08.AC6`) and the platform terms page (`VA-DOCS-09`) explain the setting and link primary sources; whether those pages need a lawyer's review is owner question Q-35, and until it is answered they are marked "not legal advice".

## 6. Requirements: MVP

### VA-OBS-01 One analytics switch (MVP)

- **AC1** `analytics.enabled` is set in the setup wizard and in settings; the UI shows its current value and its source (default, operator, `DO_NOT_TRACK`, edition).
- **AC2** Defaults follow §2 by edition.
- **AC3** Turning it off stops the exporter within 1 s and deletes queued events that were not yet sent; the local usage page keeps working (`VA-OBS-03`).
- **AC4** With analytics off, the egress harness (deployment spec §8) records no connection to any analytics destination during a scripted call.
- **AC5** Changing the setting while offline takes effect locally at once.

### VA-OBS-02 Self-hosted or local analytics destination (MVP)

- **AC1** With no destination, events are stored locally only (Q-10).
- **AC2** With a destination, events are exported in batches (at most every 60 s) to PostHog, Umami or a generic HTTP endpoint (JSON array of `AnalyticsEvent`).
- **AC3** An unreachable destination keeps at most `analytics.queueMax` events, dropping the oldest, and shows the error state in settings.
- **AC4** The destination appears in the data-flow view (`VA-PRIV-03`) and the in-app privacy page.
- **AC5** Before the first export to a newly set destination, the UI shows what will be sent (the usage page view of pending events).

### VA-OBS-03 Usage analytics visible to the user (MVP)

- **AC1** An in-app usage page shows, per day and week: meetings joined, time in calls, agent speaking time, interruptions, provider kinds used, failures by reason, and latency p50/p95 trends, computed from the local event store.
- **AC2** It works with analytics off.
- **AC3** A "what is sent" tab lists the raw events stored locally, marked sent or not sent.
- **AC4** One deployment has one operator in the MVP (Q-28); the page shows that deployment's data.

### VA-OBS-04 Documented event catalogue (MVP)

- **AC1** Only catalogue events (§3.2) can be recorded; enforcement as §3.3.
- **AC2** The generated docs table matches the schema (CI check).
- **AC3** The seeded-content scan (§3.3) finds no seeded value in any event.

### VA-OBS-05 Prometheus metrics (MVP)

- **AC1** `/metrics` exists on every target with the access rules of §4.
- **AC2** Every metric name and label set is documented and generated from the registry; CI fails on an undocumented metric.
- **AC3** A label-cardinality test asserts every label value comes from a closed set.

### VA-OBS-06 Pipeline latency and health metrics (MVP)

- **AC1** The metrics in §4 exist and are updated by the scripted call; join failures are counted by `reason`.
- **AC2** Harness think time is a separate histogram from VoxAgent's own stages.

### VA-OBS-07 Per-call logs, shared only on request (MVP)

- **AC1** Each session has its own log (JSON lines) in the data directory; logs are meeting content (retention, deletion and encryption apply).
- **AC2** "Share this call's log" in the UI produces a file after showing a preview; the default export removes transcript and chat text and replaces names with `Participant 1`, `Participant 2`, and so on; including content needs an explicit choice.
- **AC3** VoxAgent never uploads logs; the user attaches the file wherever they choose.
- **AC4** Secrets never appear in logs (agent harness spec §9.3).

### VA-PRIV-01 AI disclosure on join (MVP)

AC1 to AC4 apply while the session's effective disclosure (§5.1) is on; AC5 and AC7 to AC15 define the off switch. Every AC is tested on the `test` platform (meeting join spec §8) unless it says otherwise.

- **AC1** On `admitted` (meeting join spec §5), before any other utterance, the agent speaks the disclosure and posts it to chat (where the platform has chat).
- **AC2** In silent mode, the disclosure is posted to chat only; if the platform has no chat, it is spoken once even in silent mode.
- **AC3** The agent's display name carries `displayNameSuffix`.
- **AC4** With `repeatForLateJoiners`, a participant who joins later gets the chat disclosure once (at most one repeat per 2 minutes when many join).
- **AC5** With no disclosure setting at any level, `GET /v1/agents/{a}/disclosure` returns `{ enabled: true, source: 'default' }` and a scripted call shows AC1 and AC3 (the announcement is in the captured audio before any other agent audio, in the chat log, and the display name ends with " (AI)").
- **AC6** The text says whether the call is transcribed and whether it is recorded; when recording starts later, `VA-PRIV-02` adds its own announcement.
- **AC7** With the agent level set to `false`, a scripted call has no disclosure in the captured audio or the chat log for the whole session (including after a scripted late joiner), the display name has no suffix, and the avatar (v1) has no "AI" label.
- **AC8** Level precedence follows §5.1: a table-driven test over every combination of deployment, agent and session values (each `true`, `false` or unset) checks the effective value and `source`.
- **AC9** Changing the agent's setting while one of its sessions is `active` leaves that session's effective value and `fixedAt` unchanged; the next session uses the new value.
- **AC10** A change to `false` through the UI, API or CLI without the risk acknowledgement of §5.1 rule 3 is rejected with `invalid_argument`, changes nothing and writes no audit entry; with it, the change is applied and one `disclosure_setting_changed` entry records level, target, old and new value, actor surface and key id, and `riskAcknowledged: true`. Turning it back on writes an entry too.
- **AC11** Each session that enters `active` with disclosure off writes one `session_without_disclosure` entry, and its session log states the effective value and source at `joining`. Deleting the session's data (`VA-PRIV-04`) does not delete these audit entries, which hold no meeting content.
- **AC12** The `test` platform's platform-applied label on the agent stays visible to the other test participants with disclosure on and off; the adapter makes no change to it.
- **AC13** With disclosure off and recording started (v1), the `VA-PRIV-02` announcement and indicator still happen exactly as with disclosure on.
- **AC14** An agent credential cannot change the setting at any level: `join_call` has no `disclosure` parameter, `PATCH /agents/{a}/preferences` with a `disclosure` key and `POST /v1/sessions` with `disclosure` both fail with `forbidden_scope`, and no audit entry is written.
- **AC15** `privacy.disclosure.enabled: false` in `config.yaml` (and separately `VOXAGENT_PRIVACY_DISCLOSURE_ENABLED=false`) is honoured at start, writes one `disclosure_setting_changed` entry with surface `config_file` (or `environment`), logs a warning, and the UI and `voxagent disclosure show` report the value with its source; a restart with the same value writes no second entry.
- **AC16** The harness standing instruction installed by `VA-AGENT-07` contains the sentence "If a participant asks whether you are an AI, say that you are." whatever the disclosure setting (a check on the setup output for each supported harness).

### VA-PRIV-03 Data-flow visibility (MVP)

- **AC1** `DataFlow` is shown before joining (from the agent's configuration) and live during a session; it updates within 2 s when a provider changes (including a hearing fallback, voice spec `VA-VOICE-01.AC4`).
- **AC2** Every party with `egress: 'remote'` is visually flagged.
- **AC3** The harness's model provider is listed as `known: false` unless the operator has declared it.

### VA-PRIV-04 Delete a meeting's data (MVP)

- **AC1** `DELETE /v1/sessions/{s}/data` removes every kind in `DeletionRecord.kinds` for that session from storage within 60 s and keeps only the `DeletionRecord`.
- **AC2** For a live session the call fails with `conflict` unless `endSession=true`, which leaves the meeting first, then deletes.
- **AC3** Boards shared with other sessions are deleted only if this session created them; otherwise they are listed for the operator to delete separately.
- **AC4** The UI states that data already sent to remote providers and data in existing backups is outside this deletion.
- **AC5** After deletion, no API returns any of the session's content, and a scan of the data directory finds none of its seeded content.

## 7. Requirements: v1

### VA-PRIV-02 Recording consent (v1)

- **AC1** Recording starts only after the announcement ("{agentName} is now recording this call.") has been spoken and posted to chat; the test checks no recorded audio precedes the announcement's end.
- **AC2** An indicator shows for the whole recording (avatar, UI, chat at start and for late joiners).
- **AC3** The operator can stop recording at any time; with `recording.stopOnObjection = true` (default), the agent stops when it calls `recording_stop` after a participant objects; VoxAgent does not detect objections itself.

### VA-PRIV-05 Configurable retention (v1)

| Kind                     | Default retention |
| :----------------------- | :---------------- |
| Transcripts and chat     | 90 days           |
| Recordings and captures  | 30 days           |
| Logs                     | 14 days           |
| Boards, memory and notes | 365 days          |
| Local analytics events   | 365 days          |

- **AC1** Each kind's retention is a setting in days (0 = keep forever).
- **AC2** A job runs at least hourly, deletes expired data, writes `DeletionRecord`s with `requestedBy: 'retention'`, and counts deletions in `voxagent_retention_deleted_total`.

### VA-PRIV-06 Encryption at rest (v1)

- **AC1** Meeting content and secrets are encrypted with envelope encryption as in [decision 0012](../decisions/0012-encryption-key-management.md).
- **AC2** A copied data directory, without the master key, contains none of the seeded content or secrets (byte scan).
- **AC3** The doctor reports where the master key comes from and warns when it is on the same disk as the data.

### VA-PRIV-07 Inbound-call allowlists (v1)

Needed by inbound calls and direct conversations (meeting join spec `VA-JOIN-07`, `VA-JOIN-23`), which Q-8 and Q-17 moved to v1. Keypad passcodes for phone calls stay later with `VA-JOIN-08`.

- **AC1** Each agent has one allowlist per platform (platform user ids or E.164 numbers), stored as secrets; it is set only by the operator through the UI or an operator API key, never by the agent: the agent's tools have no way to read or change it, and an attempt with the agent token is rejected (HTTP 403).
- **AC2** An empty allowlist answers nobody; inbound answering is also off until `join.inbound.enabled` is set for that agent and platform.
- **AC3** Declined callers are logged with a hashed id and the platform only; no audio is captured before a call is accepted.

## 8. Later (not specified)

| ID         | Feature                            | Prerequisite                       |
| :--------- | :--------------------------------- | :--------------------------------- |
| VA-OBS-08  | Example dashboards for the metrics | Metric names stable after the MVP. |
| VA-PRIV-08 | Enterprise SSO and SCIM            | Multi-user backends.               |

## 9. Assumptions on open questions

| Q    | Assumption in this spec                                                                                                            |
| :--- | :--------------------------------------------------------------------------------------------------------------------------------- |
| Q-9  | Answered 2026-11-28 ("can turn off ai warning"): on by default, off by an operator setting at three levels (§5.1).                 |
| Q-35 | The privacy and platform terms pages that explain turning disclosure off are not reviewed by a lawyer and say so (§5.1 risk note). |
| Q-10 | Default-on analytics records locally and sends nothing until the operator sets a destination; there is no project-run collector.   |
| Q-11 | "Enterprise" is an install-time setting, `deployment.edition`.                                                                     |
| Q-28 | One operator per deployment; multi-user backends (per-user usage pages, admin aggregates) are out of scope until answered.         |

## 10. Traceability

| ID         | Tier  | Sections     |
| :--------- | :---- | :----------- |
| VA-OBS-01  | MVP   | §2, §6       |
| VA-OBS-02  | MVP   | §1, §2, §6   |
| VA-OBS-03  | MVP   | §6           |
| VA-OBS-04  | MVP   | §3, §6       |
| VA-OBS-05  | MVP   | §4, §6       |
| VA-OBS-06  | MVP   | §4, §6       |
| VA-OBS-07  | MVP   | §6           |
| VA-OBS-08  | later | §8           |
| VA-PRIV-01 | MVP   | §5, §5.1, §6 |
| VA-PRIV-02 | v1    | §7           |
| VA-PRIV-03 | MVP   | §5, §6       |
| VA-PRIV-04 | MVP   | §5, §6       |
| VA-PRIV-05 | v1    | §7           |
| VA-PRIV-06 | v1    | §7           |
| VA-PRIV-07 | v1    | §7           |
| VA-PRIV-08 | later | §8           |
