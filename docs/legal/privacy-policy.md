# VoxAgent Privacy Policy

> **DRAFT: not legal advice, not reviewed by a lawyer, not in effect.**
> This document is a working draft written by the project from its own specifications. Nobody should rely on it as a legal document. Items in square brackets are placeholders for facts the project owner has not yet supplied ([Q-63](../decisions/questions/Q-63-legal-entity-and-policy-review.md)).

Version: 0.1, last updated: 2026-11-29

This policy says what the VoxAgent project collects, what it does not collect, and what is left to the people who run VoxAgent themselves. It describes behaviour defined in the [analytics, metrics and privacy spec](../specs/analytics-metrics-privacy.md); where this text and the spec differ, the spec is right and this text is a bug. The requirements for this document are in the [legal documents spec](../specs/legal-documents.md) (`VA-PRIV-09` to `VA-PRIV-12`).

## 1. Summary

- VoxAgent is software you run yourself. The project does not see your meetings, audio, transcripts, chat, recordings or settings.
- **Today no builds send anything to the project.** No VoxAgent-operated analytics intake exists yet ([Q-60](../decisions/questions/Q-60-analytics-intake-service.md)). A build sends usage analytics only to an intake the operator has configured themselves.
- Once an intake exists, software usage analytics is **on by default** and easy to turn off (section 4). It contains counts, categories and rounded timings, plus one random install id per deployment. It never contains transcripts, audio, secrets, names, meeting links or user identifiers.
- The project does not sell analytics data (section 6).
- The person or organisation that runs a VoxAgent deployment (the operator) is responsible for the meeting data it handles and for its own privacy notices (sections 2 and 8).

## 2. Who is responsible for what

| Party                      | What they run                                                                                                                                                                | Who this policy covers                                                              |
| :------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :---------------------------------------------------------------------------------- |
| The VoxAgent project       | The documentation site; the VoxAgent analytics intake, once one exists; any hosted endpoint the project adds later (none exists)                                             | This policy applies to these. The operating entity is [LEGAL ENTITY] ([Q-63][q63]). |
| The operator (self-hoster) | A VoxAgent deployment: the service, its database, meeting audio, transcripts, chat, recordings, boards, memory, logs, the speech providers and the agent harness they choose | **Not covered.** The operator decides and is responsible for them (section 8).      |

If you are a participant in a meeting that a VoxAgent agent joined, the operator of that agent, not the VoxAgent project, holds any recording or transcript of it. Ask the operator.

## 3. What the project collects

### 3.1 From the software: usage analytics

Only when analytics is on, the destination is an intake (section 4.4), and the deployment is not in zero-egress mode. Today no build has a project intake compiled in, so the project receives nothing.

Every event carries these fields: the event name, a schema version, the install id (section 3.3), a timestamp rounded to the minute, the app version, and the deployment target (`macos`, `linux`, `container` or `kubernetes`). Events are sent in batches over HTTPS with a `User-Agent` of `voxagent/<version>` and no cookies.

The event catalogue of the first release is this (the [spec §3.2](../specs/analytics-metrics-privacy.md#32-events-mvp) is the source; adding an event or property is a spec change and a new version of this policy):

| Event                | When                               | What it contains                                                                                                                                                                                                                          |
| :------------------- | :--------------------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `app_started`        | The service starts                 | Operating system family (`macos` or `linux`), CPU architecture (`x64` or `arm64`)                                                                                                                                                         |
| `setup_completed`    | Setup finishes                     | Which agent harness was chosen                                                                                                                                                                                                            |
| `session_started`    | A meeting session becomes active   | Meeting platform, harness, whether the agent hears through captions or speech recognition, kind of speech-to-text and text-to-speech provider, conversation mode, number of agents in the meeting (1, 2 or 3+)                            |
| `session_ended`      | A session ends                     | Platform, whether it ended normally or failed, a failure reason code, duration in a range (for example 5 to 15 minutes), counts of utterances, interruptions and approvals asked, a range for how often a speaker could not be identified |
| `latency_summary`    | With `session_ended`               | Median and 95th-percentile timings per pipeline stage, rounded to 50 ms, and the speech provider kinds                                                                                                                                    |
| `provider_error`     | A speech provider reports an error | Which role (speech-to-text or text-to-speech), the provider kind and an error code, at most once per code per session                                                                                                                     |
| `approval_decided`   | An approval request ends           | The permission scope and whether it was approved, denied or timed out                                                                                                                                                                     |
| `selftest_completed` | The self-test finishes             | The names of the stages that failed                                                                                                                                                                                                       |

### 3.2 What analytics never contains

Every property is a category, a yes/no value, a range or a count. Analytics events never contain, and the software refuses to record:

- transcripts, chat text, audio, recordings, boards, memory, notes or prompts;
- secrets, API keys, tokens or passwords;
- names of people, agents or meetings, meeting links or codes, URLs, email addresses or phone numbers;
- error messages (only codes);
- any user identifier. There is one install id per deployment, never one per user or per agent, even in a deployment with many users.

The project checks this with an automated test that runs a scripted call seeded with names, URLs, transcript phrases and secrets and searches everything the software stores for export or sends ([spec §3.3](../specs/analytics-metrics-privacy.md#33-enforcement)).

### 3.3 The install id

At first start the software generates a random identifier (a version 4 UUID from a cryptographic random source). It is not derived from your hardware, hostname, network address, user or account. It lets the project count installs and tell apart one deployment's events from another's. The operator can reset it at any time in settings; resetting deletes the unsent queue and starts a new id, and offers to ask the intake to delete events already sent under the old id.

Because the id is random and the project holds no other data about you, the project generally cannot tell who runs a deployment. [Unverified: whether the intake's service provider, once chosen, adds any identifying data such as an IP address; the requirement is that it does not store client addresses or set cookies ([spec §3.4.5](../specs/analytics-metrics-privacy.md#345-install-id)).]

### 3.4 Documentation site and website

The documentation site is a static site published on GitHub Pages ([Q-01](../decisions/questions/Q-01-enable-github-pages.md)). The project's site source contains no analytics, advertising or tracking scripts (checked against the repository at the time of writing; [unverified for the published site until it is published]). GitHub, as host, receives your request and may log it under its own policy: see [GitHub's privacy statement](https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement).

### 3.5 Information you send us

If you email [CONTACT EMAIL], the project receives your email address and message and uses them to reply. The project has no other contact forms, accounts or hosted services at the time of writing.

## 4. Analytics: defaults and how to control it

### 4.1 The defaults

| How you run VoxAgent                                                                     | What you see                                                                                                                      | Default                                         |
| :--------------------------------------------------------------------------------------- | :-------------------------------------------------------------------------------------------------------------------------------- | :---------------------------------------------- |
| Interactive setup (desktop app, or the web UI's first-run wizard)                        | The wizard's analytics step says what is sent, with "turn on" **preselected** and "keep it off" next to it, and links this policy | On, unless you choose to keep it off            |
| Unattended install (container, Docker Compose, Kubernetes, or a configuration file only) | No wizard. The first start logs one line naming the setting and the destination and linking this policy                           | On, unless an environment variable turns it off |

"On" means events are recorded locally and, once an intake is available and every condition in section 4.4 holds, sent to it. "Enterprise" or "multi-user" deployments get the same default and the same controls; no edition, licence or user count changes it.

### 4.2 Turning it off

Any one of these turns it off:

- in the wizard, choose "keep it off"; later, Settings → Privacy;
- set `analytics.enabled: false` in `config.yaml`;
- set the environment variable `VOXAGENT_ANALYTICS_ENABLED=false` [VERIFY: name and values against [analytics spec §2](../specs/analytics-metrics-privacy.md#2-analytics-settings) before publishing; the variable follows the `VOXAGENT_<SECTION>_<KEY>` convention of the [deployment spec](../specs/deployment-and-service.md)];
- set `DO_NOT_TRACK=1` in the service's environment, which forces analytics off whatever any other setting says and shows that in the UI;
- run in zero-egress mode (`egress.mode = zero`, v1), which disables analytics export whatever the setting says;
- set `analytics.intakeUrl` to `off` (nothing is queued or sent; events are still kept locally for the usage page).

Turning analytics off stops sending within a second and deletes queued events that were not yet sent. The in-app usage page keeps working because it reads only local data.

### 4.3 A note about the preselected choice

The project's goal is that you can see plainly what is sent and refuse it with one click. The wizard and this policy therefore state what is sent and do not describe the preselected "turn on" as your consent or agreement. As a hypothesis only, not a finding: in some jurisdictions a preselected control may not count as valid consent (for example, [Recital 32 of Regulation (EU) 2016/679](https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX:32016R0679) says silence, pre-ticked boxes or inactivity should not constitute consent; unverified against the primary source, and whether it applies to this data is unknown). The project has not decided which legal basis, if any, it relies on. This is an open owner question ([Q-63][q63]).

### 4.4 Where analytics goes

Events are exported only when all of these hold: analytics is on (after `DO_NOT_TRACK`), `analytics.intakeUrl` is not `off`, the egress mode is `normal`, and the first-export notice has been satisfied (you saw the wizard or settings page showing what will be sent, or set the switch explicitly in configuration; [VERIFY: how this applies to unattended installs, which default to on, against [spec §3.4.6](../specs/analytics-metrics-privacy.md#346-first-export-notice) before publishing]).

| `analytics.intakeUrl` | Where events go                                                                                                                                  |
| :-------------------- | :----------------------------------------------------------------------------------------------------------------------------------------------- |
| `default`             | To the VoxAgent-operated intake compiled into the build. **No build has one today**, so events wait in a bounded local queue and are never sent. |
| An `https://` URL     | To an intake the operator chose. The project does not receive it and this policy does not cover it.                                              |
| `off`                 | Nowhere.                                                                                                                                         |

The in-app privacy page shows the effective setting, why it has that value, and the intake host (or "VoxAgent analytics intake").

### 4.5 Usage history and metrics stay on the deployment

Separately from analytics, the service keeps a local usage history (the same event kinds plus hourly aggregate metrics) in its own database for the in-app usage page, 30 days by default (`usage.retentionDays`, 1 to 365). A Prometheus metrics endpoint is served for the operator's own scraper and is never pushed anywhere. These never leave the deployment except in a file the user exports.

## 5. Once the VoxAgent intake exists

This section applies from the day a build ships with an intake URL. Before then nothing in it happens.

- **Processor and region:** [PROCESSOR AND REGION: to be named after Q-60].
- **Retention:** [INTAKE RETENTION PERIOD: not yet decided]. On request for an install id, the intake deletes every stored event for that id within 30 days ([spec §3.4.2](../specs/analytics-metrics-privacy.md#342-endpoints)). The operator can send that request from settings when resetting the install id.
- **Requirements on the intake:** it must not store client IP addresses, must set no cookies, must keep data in the region named here and must honour install deletion. Whether a chosen service meets them is [unverified until Q-60 is answered].
- **Use:** counting installs and platforms, understanding which providers and harnesses are used, finding reliability and latency problems, and deciding what to build. The project will not use events for advertising or profiling people.

## 6. Sharing, sale and processors

- The project does not sell analytics data and does not share it for advertising.
- Analytics data may be processed on the project's behalf by the service provider behind the intake ([PROCESSOR AND REGION: to be named after Q-60]).
- The project may disclose data if required by law [JURISDICTION], or aggregate figures (for example, "installs per platform") publicly. Aggregates contain no install id.

## 7. AI disclosure and recording announcements

Whether and how a VoxAgent agent tells meeting participants it is an AI is a setting the operator controls ([spec §5.1](../specs/analytics-metrics-privacy.md#51-ai-disclosure-setting-va-priv-01-q-9), [decision 0017](../decisions/0017-configurable-ai-disclosure.md)):

- **Default: on.** When the agent is admitted it says aloud and posts in chat that it is an AI (and says whether the call is transcribed or recorded), adds " (AI)" to its display name, and repeats the chat notice for late joiners.
- **The operator can turn it off**, at deployment, agent or session level. Turning it off in the UI, API or CLI requires acknowledging the legal and platform-terms risk; a value from a configuration file or environment variable is accepted but announced with a warning and a banner. Every change and every session that ran without the disclosure is written to an operator-only audit log.
- **What stays even when it is off:** labels the meeting platform itself applies to the agent's participant; the recording announcement and indicator (v1), which has no off switch; the operator-side badge and audit entries; and the instruction to the agent to say it is an AI if a participant asks.
- **Recording (v1):** recording starts only after the agent has announced it by voice and in chat, with an indicator for the whole recording. VoxAgent does not detect a participant's objection by itself; the agent can be told to stop and the operator can stop it at any time.

The project does not decide whether those measures satisfy any law for your meetings. That is the operator's responsibility (section 8; the Terms of Use, `docs/legal/terms-of-use.md`, repeat it).

## 8. What operators control and must tell their users

A VoxAgent deployment processes, on the operator's infrastructure, whatever the operator configures it to: meeting audio, transcripts, chat, boards, captures, recordings, memory and logs. These are stored encrypted at rest from v1 ([decision 0012](../decisions/0012-encryption-key-management.md)). The operator chooses retention (v1 defaults: transcripts and chat 90 days, recordings and captures 30, logs 14, boards, memory and notes 365; [Q-33](../decisions/questions/Q-33-retention-periods.md) is still open), can delete a meeting's data at any time, and is responsible for:

- their own privacy notice to the people whose data the deployment handles, including meeting participants;
- consent, recording-notice and AI-disclosure obligations in the jurisdictions of their meetings, including when they turn the disclosure off;
- choosing providers and a harness and accepting their terms;
- their own intake, if they point analytics at one.

A starting point for that notice is the [operator privacy notice template](operator-privacy-notice-template.md).

## 9. Third parties a deployment may talk to

The operator's configuration decides which of these a deployment connects to. The in-app data-flow view lists the ones in use for each agent and session and flags every remote one. The project is a party to none of them.

| Party                                                    | What it may receive                                                              | Notes                                                                                                                                                                                                                                                              |
| :------------------------------------------------------- | :------------------------------------------------------------------------------- | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Meeting platforms (for example Google Meet, Zoom, Teams) | The agent's participation: its audio, video, chat and name, as any participant's | Governed by that platform's terms and privacy policy. The project plans a platform terms guide (`VA-DOCS-09` in the [docs and onboarding spec](../specs/docs-and-onboarding.md); platform risks: [Q-62](../decisions/questions/Q-62-messaging-platform-terms.md)). |
| Speech-to-text and text-to-speech providers              | Meeting audio (to speech-to-text) and agent text (to text-to-speech), if remote  | Local providers send nothing out. Remote ones are chosen by the operator.                                                                                                                                                                                          |
| The agent harness's own model provider                   | Whatever the harness sends to its model, which can include transcript text       | **Outside VoxAgent's control.** VoxAgent cannot know where it ends up and lists it as unknown unless the operator declares it. Zero-egress mode does not and cannot stop it.                                                                                       |
| Model and update hosts                                   | Download requests (model files after an opt-in, and update checks from v1)       | Off in zero-egress mode. [Unverified: hosts, and whether the project runs any, are not final.]                                                                                                                                                                     |
| The operator's own analytics intake or Prometheus        | Analytics batches, or metrics pulled by the operator's scraper                   | Chosen and run by the operator.                                                                                                                                                                                                                                    |

## 10. Your rights and how to contact us

Depending on where you live, a law may give you rights over data about you, such as to know what is held, to correct or delete it, or to object to its use. This policy does not say whether any law applies to you or to the project, and makes no compliance claim.

- **For project-held data** (analytics under an install id, or emails to the project): write to [CONTACT EMAIL]. To delete analytics, the operator of the deployment can reset the install id in settings and ask the intake to delete the old one; if you are not the operator, you can ask the operator, or write to us with the install id shown on the privacy page. Because the install id is random and unlinked to a person, the project can act on a request only if given the id.
- **For meeting data** (recordings, transcripts, chat, audio): contact the operator of the deployment. The project does not hold it.
- **Complaints:** you may contact the data-protection or consumer authority that applies where you live [JURISDICTION].
- **Controller or equivalent:** [LEGAL ENTITY], [POSTAL ADDRESS], [CONTACT EMAIL].

## 11. Changes to this policy

Each version has a number and date. A change to what is collected, why, where it goes or who is responsible raises the major number and is announced in the release notes and, in the app, as a one-time notice that links the changelog; it never changes your analytics setting. Other edits raise the minor number. Every change is its own pull request in the [public repository](https://github.com/nsheaps/VoxAgent).

## Changelog

| Version | Date       | Change                                                                         |
| :------ | :--------- | :----------------------------------------------------------------------------- |
| 0.1     | 2026-11-29 | First draft. Not in effect; placeholders for entity, contact and jurisdiction. |

[q63]: ../decisions/questions/Q-63-legal-entity-and-policy-review.md
