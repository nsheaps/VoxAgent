# 0018 — Analytics default and opt-out

- Status: accepted
- Type: decision
- Date: 2026-11-29
- Owner review requested: yes, non-blocking, for assumptions A3 and A6 only (the rest implements the owner's decision)

## Context

`VA-OBS-01` had one rule for the analytics default: `true` for every deployment ([Q-11](questions/Q-11-enterprise-definition.md), answered 2026-11-28). It did not say how the setup wizard presents the choice or how an install without a wizard gets its value and turns it off.

On 2026-11-29 the product owner decided, refining the Q-11 answer:

- Software usage analytics: the setup wizard shows the question explicitly, with "turn on" preselected as the default choice and "keep it off" available.
- Unattended installs (no wizard: container, compose, k8s, config-file-only, headless service start) default to on unless turned off by an environment variable. That variable must be clearly called out in the docs and in the examples for every unattended install.
- "Enterprise" still has no bearing on the analytics setting (Q-11); it is descriptive only.
- Everything else about analytics is unchanged: `DO_NOT_TRACK`, zero-egress mode, `analytics.intakeUrl` semantics (no default intake until [Q-60](questions/Q-60-analytics-intake-service.md), so events queue locally and nothing is sent in MVP builds), and never transcripts, audio or secrets in events.

## Options considered

The owner decided the defaults. These are the choices that remained:

1. **Variable name.** `VOXAGENT_ANALYTICS_ENABLED` (chosen): the deployment spec maps every setting to `VOXAGENT_<SECTION>_<KEY>`, and `analytics.enabled` is the setting. A separate `VOXAGENT_NO_ANALYTICS` would be a second name for the same switch.
2. **How the wizard asks.** (a) An optional, skippable step, like the other steps. (b) A required step with no Skip (chosen, assumption A3). "Shows the question explicitly" reads as: the operator always sees and answers it.
3. **When an unattended install may export.** (a) Wait until an operator opens the UI (the earlier assumption A2). An unattended default of "on" would then send nothing until someone looks, which contradicts "default to on". (b) Export once the service has logged a start-up warning that states what is sent, where, and how to turn it off (chosen, assumption A6). The docs and examples carry the same statement. With no intake compiled in (all MVP builds until Q-60), nothing is sent either way.
4. **How examples show the variable.** (a) A commented-out `false`. (b) Set explicitly to `true`, with the opt-out one edit away (chosen, assumption A7). An uncommented line is harder to miss, and the lint check can tell it apart from a stale comment.
5. **Enforcement.** A review checklist, or a lint check (chosen). The owner asked for the variable in every example, so CI checks it (`docs:check:analytics-optout`, specified but not built).

## Decision

Specified in the [analytics spec §2.1](../specs/analytics-metrics-privacy.md#21-choosing-the-setting-va-obs-01) and `VA-OBS-01.AC1` to `AC10`:

- The wizard's analytics step is required. It offers "Turn on usage analytics" (preselected) and "Keep it off", states what is sent, what is never sent and where it goes, and links the event catalogue and the privacy policy.
- The stored choice has a source: `wizard`, `settings`, `env`, `config` or `default-unattended`. An attended install whose wizard step is not yet answered is `pending` and exports nothing.
- Order of precedence: `DO_NOT_TRACK=1` (can only turn analytics off), then `VOXAGENT_ANALYTICS_ENABLED`, then `analytics.enabled` in config, then the recorded choice, then the built-in default (`true`). Zero egress stops the exporter whatever the value.
- Each choice writes an audit entry with old and new value, source, time, surface, the version of the notice text shown, and whether the operator kept the preselection.
- Every unattended-install artefact and deployment guide shows the variable near the top with a plain statement of what is sent and where, and a docs lint check fails when one does not.

## Consequences

- `VA-DOCS-01.AC2` (every wizard step skippable) gets an exception for the analytics step.
- The [legal documents spec](../specs/legal-documents.md) (`VA-PRIV-10`) already covers the wizard's links and wording: equal visual weight, never calling the preselection consent, and the start-up log line. The analytics spec refers to it rather than repeating it. The privacy policy's `[VERIFY]` notes on the variable name and on first export for unattended installs can now be resolved against analytics spec §2.1.3 and §3.4.6.
- The deployment spec's `docker run` example and every unattended artefact gain the variable.
- **Consent hypothesis, not a legal conclusion.** A preselected control may not count as valid consent in some jurisdictions. For example, the EDPB's consent guidelines say pre-ticked boxes are not consent under the GDPR. Whether that applies to these analytics is not decided here; legal review is [Q-35](questions/Q-35-legal-review.md). The complete wizard text and the logged notice version and interaction are there so that what was shown and chosen can be demonstrated later.
- Upgrades: no installs exist yet (pre-code), so nothing migrates (assumption A5).
- `CLAUDE.md` and `.claude/rules/privacy-analytics.md` still say "default ON for non-enterprise, OFF for enterprise". They are corrected in a separate PR that changes only instruction files.
