# Spec: legal documents (privacy policy and terms of use)

- Status: draft
- Area: `VA-PRIV` ([feature doc](../product/features/analytics-metrics-privacy.md), matrix: [PRIV](../product/feature-matrix.md#priv-privacy-and-consent))
- Related spec: [analytics, metrics and privacy](analytics-metrics-privacy.md) (the behaviour the documents describe; it stays the source of truth for settings and events)
- Related decisions: [0008 observability and analytics](../decisions/0008-observability-and-analytics.md), [0017 configurable AI disclosure](../decisions/0017-configurable-ai-disclosure.md)
- Owner questions this spec depends on: [Q-63](../decisions/questions/Q-63-legal-entity-and-policy-review.md) (legal entity, contact, jurisdiction, review, hosted scope), [Q-35](../decisions/questions/Q-35-legal-review.md), [Q-60](../decisions/questions/Q-60-analytics-intake-service.md), [Q-62](../decisions/questions/Q-62-messaging-platform-terms.md) (see [Assumptions](#6-assumptions-on-open-questions))

What the VoxAgent project publishes as its Privacy Policy and Terms of Use, where the product links to them, how they are versioned, and what self-hosting operators get to write their own. The documents themselves live in `docs/legal/` and are drafts: they are not legal advice, have not been reviewed by a lawyer and are not in effect until the owner says so ([Q-63](../decisions/questions/Q-63-legal-entity-and-policy-review.md)).

## 1. Scope

In scope: where the documents live, the banner and placeholder rules, how the setup wizard and the in-app privacy page link and word the analytics choice, versioning and the changelog, and the operator template.

Out of scope: the analytics behaviour itself (settings, events, intake contract: [analytics spec](analytics-metrics-privacy.md)), the AI disclosure and recording behaviour ([§5.1 of the same spec](analytics-metrics-privacy.md#51-ai-disclosure-setting-va-priv-01-q-9), `VA-PRIV-02`), and the per-configuration privacy guide page (`VA-DOCS-08`). The documents describe those behaviours and never define them: when they differ, the analytics spec wins and the document is wrong.

## 2. Who operates what

The documents separate two parties, because VoxAgent is software people run themselves.

| Party                      | What it operates                                                                                                                                                                         | What the documents say about it                                                                                     |
| :------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------ |
| The VoxAgent project       | The VoxAgent-operated analytics intake (none exists until [Q-60](../decisions/questions/Q-60-analytics-intake-service.md) is answered), the docs site, any hosted endpoint it later adds | Fully covered: what is collected, why, how long, how to opt out and delete.                                         |
| The operator (self-hoster) | Their deployment: meeting audio, transcripts, chat, recordings, memory, logs, the providers they pick, their own analytics intake                                                        | Not covered by the project's documents. The operator is responsible for their own notices, consent and policy (§5). |

## 3. Requirements

### VA-PRIV-09 Privacy policy and terms of use published (MVP)

- **AC1** `docs/legal/privacy-policy.md` and `docs/legal/terms-of-use.md` exist and are published on the docs site (they appear in the sidebar under "Legal", no config change needed).
- **AC2** Each document starts with the banner "DRAFT: not legal advice, not reviewed by a lawyer, not in effect" before any other content. A repository check fails when a document under `docs/legal/` lacks it. The banner is removed only in a PR that cites the owner's answer to Q-63 on review and effect.
- **AC3** Anything unknown is a bracketed placeholder: `[LEGAL ENTITY]`, `[CONTACT EMAIL]`, `[JURISDICTION]`, `[POSTAL ADDRESS]` where needed. No document invents an entity, address, email or jurisdiction. A repository check lists placeholders still present and fails the release job while any remains in a document without the banner.
- **AC4** Documents state no legal conclusion or compliance claim (no "GDPR compliant"). A regime may be named only with a link to its primary source; a claim the project could not check against the source is labelled "unverified".
- **AC5** The privacy policy states exactly what analytics events contain and never contain, using the catalogue ([analytics spec §3.2](analytics-metrics-privacy.md#32-events-mvp)); a test fails when the policy's list of events differs from the generated catalogue (as for `VA-DOCS-06`).
- **AC6** While no intake URL is compiled into builds (`Q-60` open), both documents say that nothing is sent anywhere by default, and the sections about the VoxAgent-operated intake say they apply only once it exists.
- **AC7** The terms state that the software is licensed under GPL-3.0 and that licence, not the terms, governs the code; the terms cover only project-operated services.

### VA-PRIV-10 Documents linked where the choice is made (MVP)

- **AC1** The analytics step of the setup wizard ([docs spec `VA-DOCS-01`](docs-and-onboarding.md)) and the in-app privacy page link the privacy policy and the terms of use, using `docs.baseUrl`.
- **AC2** The analytics step states in plain words, before the choice, what is sent (the event kinds of the catalogue and the destination: VoxAgent's intake or the operator's), what is never sent (transcripts, audio, secrets, names, meeting links, user identifiers), and that one random install id per deployment is the only identifier. The wording is the same text the privacy policy uses for that purpose (one source file), not a paraphrase.
- **AC3** The step offers two choices, "turn on" (preselected, per the owner's decision) and "keep it off", with equal visual weight, and the user can continue with either. The step is skippable only by choosing one; closing the wizard leaves the default.
- **AC4** Hypothesis, not a finding: a preselected consent control may not count as valid consent in some jurisdictions (see [Recital 32 of Regulation (EU) 2016/679](https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX:32016R0679), which says silence, pre-ticked boxes or inactivity should not constitute consent; text checked only on an unofficial mirror, so unverified against the primary source; whether it applies to this data or to VoxAgent is unknown). The wizard copy therefore never calls the preselection "consent" and never says the user agreed; it says what will be sent and how to turn it off. [Q-63](../decisions/questions/Q-63-legal-entity-and-policy-review.md) asks the owner whether to have this reviewed.
- **AC5** For unattended installs (container, Compose, Kubernetes, configuration file only) there is no wizard; the default is on unless the variable defined in [analytics spec §2](analytics-metrics-privacy.md#2-analytics-settings) turns it off. The first start logs one line that names the setting, the destination, and links the privacy policy; the policy and the deployment guides state the same.
- **AC6** The in-app privacy page shows the current effective value and its source (default, operator, `DO_NOT_TRACK`, zero egress, intake `off`), the intake host (or "VoxAgent analytics intake"), and the version of the policy it links (`VA-PRIV-11.AC3`).
- **AC7** `DO_NOT_TRACK` and zero-egress mode disable analytics whatever the setting says, and the policy says so. "Enterprise" is never mentioned as affecting the setting (owner answer to [Q-11](../decisions/questions/Q-11-enterprise-definition.md)).

### VA-PRIV-11 Versioned documents with a changelog (MVP)

- **AC1** Each document has a front-matter-free header line "Version: N.N, last updated: YYYY-MM-DD" and a "Changelog" section listing every version with its date and a one-line summary of what changed. Versions follow `MAJOR.MINOR`: MAJOR for a change in what is collected, why, where it goes or who is responsible; MINOR for wording.
- **AC2** A change to a legal document is its own PR, changes the version line and adds a changelog entry; a repository check fails when the text changes without a version bump.
- **AC3** The service exposes the version of each document the build links (`GET /v1/version` field `legalDocuments`), and the privacy page shows it.
- **AC4** A MAJOR change in the privacy policy is shown in the release notes and, for a build that has already shown the analytics step, as a one-time notice in the UI that links the changelog. The notice does not turn analytics on or off.
- **AC5** Old versions stay readable in git history; the changelog links the commit of each MAJOR version once the documents are in effect.

### VA-PRIV-12 Operator template for self-hosters (MVP)

- **AC1** `docs/legal/operator-privacy-notice-template.md` is a starting point an operator can copy for their own users and meeting participants. It carries the same draft banner, uses placeholders for everything the operator must fill in, and is clearly marked as a template, not the project's policy.
- **AC2** The template has sections the operator must complete: who they are, what the deployment records (audio, transcripts, chat, recordings, boards, memory, logs), retention (the configured values of `VA-PRIV-05` in v1), the providers and platforms they use, the agent harness's own model provider, how participants exercise their rights, the AI disclosure setting and what they chose, recording announcements, and contact details.
- **AC3** The template says plainly that the operator, not the VoxAgent project, decides and is responsible for consent, recording and AI-disclosure obligations in the jurisdictions of their meetings, including when they turn the disclosure off.
- **AC4** The privacy policy and the terms link the template; the wizard's last step and the privacy page link it for operators.

## 4. Document set

| File                                             | Purpose                                                                        | Requirement                |
| :----------------------------------------------- | :----------------------------------------------------------------------------- | :------------------------- |
| `docs/legal/privacy-policy.md`                   | What the project collects and how; what operators control                      | `VA-PRIV-09`, `VA-PRIV-11` |
| `docs/legal/terms-of-use.md`                     | Terms for project-operated services; operator responsibilities; acceptable use | `VA-PRIV-09`, `VA-PRIV-11` |
| `docs/legal/operator-privacy-notice-template.md` | Template for self-hosters                                                      | `VA-PRIV-12`               |

## 5. Rules for writing the documents

1. Describe behaviour only as the analytics spec defines it. Cite its sections instead of restating settings that may change.
2. State what is true of builds today. Behaviour that needs an unanswered question ([Q-60](../decisions/questions/Q-60-analytics-intake-service.md)) is marked "applies once".
3. Never assert that a practice satisfies a law. Name a regime only to say what the project does not decide for the operator, with a primary-source link.
4. Platform terms are cited from the platform's own page and the project's [platform terms guide](docs-and-onboarding.md) (`VA-DOCS-09`, [Q-62](../decisions/questions/Q-62-messaging-platform-terms.md)); the documents add no reading of them.

## 6. Assumptions on open questions

| Q    | Assumption in this spec                                                                                                                                                                                       |
| :--- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Q-63 | Documents stay drafts with placeholders and the banner until the owner names the legal entity, contact and jurisdiction and decides on lawyer review. Hosted-service text applies only once an intake exists. |
| Q-35 | Applies to the consent and platform pages; this spec extends the same "no review, not legal advice" default to the legal documents until Q-63 is answered.                                                    |
| Q-60 | The privacy policy names the processor and region only after the question is answered; until then it says no VoxAgent-operated intake exists in builds.                                                       |
| Q-62 | The terms point at the platform terms page and carry the account-risk caveat; they do not interpret platform terms.                                                                                           |

## 7. Traceability

| Requirement | Tier | Sections       |
| :---------- | :--- | :------------- |
| VA-PRIV-09  | MVP  | §2, §3, §4, §5 |
| VA-PRIV-10  | MVP  | §3             |
| VA-PRIV-11  | MVP  | §3             |
| VA-PRIV-12  | MVP  | §3, §4         |

## 8. Verification notes

- Docs checks (extend `apps/docs/scripts/check-links.ts` or a sibling script): banner present, placeholder inventory, version line present, text change without version bump (compare with the base branch in PRs), event list equals the catalogue.
- Wizard component test: the analytics step renders both choices with equal weight, "turn on" preselected, the plain-words text from the shared source, and both links.
- Unattended start test: with no wizard, default on, the one log line, and off when the variable of the analytics spec is set; `DO_NOT_TRACK=1` and zero egress still disable it.
