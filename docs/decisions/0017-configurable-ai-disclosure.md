# 0017 — Configurable AI disclosure

- Status: accepted
- Type: decision
- Date: 2026-11-28
- Owner review requested: no (implements the owner's answer to Q-9)

## Context

`VA-PRIV-01` makes the agent announce on admission that it is an AI, add " (AI)" to its display name and repeat the notice for late joiners. Owner question Q-9 asked whether a user may turn this off. The owner answered on 2026-11-28: "Q9 can turn off ai warning". We read that as: on by default, and an operator setting turns it off. The answer leaves open at which level the setting lives, who may change it, and what remains when it is off.

## Options considered

1. **One deployment-wide switch.** Simplest, but an operator who runs one agent in internal meetings and another with customers must choose one value for both.
2. **Per agent only** (the spec's earlier assumption). Covers most cases, but a one-off call (for example a test call with colleagues) needs the agent's setting changed and changed back, which is easy to forget.
3. **Three levels, most specific wins: deployment, agent, session (chosen).** The deployment sets the default, an agent may differ, and a single join may override both. The value is fixed when the session starts joining.
4. **Per platform level.** Not needed: platform-applied labels are outside VoxAgent's control anyway, and the legal risk depends on the meeting's participants, not the platform. Can be added later as another level if asked for.

## Decision

Option 3, specified in the [analytics/privacy spec §5.1](../specs/analytics-metrics-privacy.md#51-ai-disclosure-setting-va-priv-01-q-9):

- Default on. Only operator credentials can change it; no agent surface can.
- Turning it off through the UI, API or CLI requires acknowledging the legal and platform-terms risk; config-file and environment values are accepted but announced (warning, banner, audit entry).
- Off removes the spoken and chat announcement, late-joiner repeats, the display-name suffix and the avatar's "AI" label. It never removes platform-applied labels, the recording announcement (`VA-PRIV-02`), the audit entries, the operator-side badge, or the harness instruction to answer truthfully when asked whether it is an AI.

## Consequences

- A new operator-only audit log (`GET /v1/audit`) holds disclosure changes and sessions that ran without disclosure; session data deletion does not remove those entries.
- The `test` platform gains a configurable platform-applied label so the "never hidden" rule is testable.
- The legal exposure of turning disclosure off is documented, not decided by VoxAgent; whether the explaining pages need legal review is Q-35.
