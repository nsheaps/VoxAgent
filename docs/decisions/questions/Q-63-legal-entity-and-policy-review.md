# Q-63: Legal entity, contact, jurisdiction and review of the privacy policy and terms

- **Status:** open
- **Needed by:** the day the privacy policy and terms of use are put in effect, and before any VoxAgent-operated analytics intake receives data ([Q-60](Q-60-analytics-intake-service.md))

## Question

The draft privacy policy (`docs/legal/privacy-policy.md`) and terms of use (`docs/legal/terms-of-use.md`) need facts only the owner has. Please give or decide:

1. **Legal entity or owner name** that operates the project's services (the analytics intake once it exists, the docs site, any hosted endpoint). Placeholder: `[LEGAL ENTITY]`.
2. **Contact email** for privacy requests and terms questions (and a postal address if one is needed). Placeholders: `[CONTACT EMAIL]`, `[POSTAL ADDRESS]`.
3. **Governing law and venue** for the terms. Placeholder: `[JURISDICTION]`.
4. **Lawyer review before publishing?** Should a lawyer review both documents (and the wizard's analytics wording, which uses a preselected "turn on") before they go into effect? This extends [Q-35](Q-35-legal-review.md), which covers only the consent and platform terms pages.
5. **Scope now or later:** should the policy cover a hosted service now, or only describe the project's analytics intake from the day [Q-60](Q-60-analytics-intake-service.md) is answered?

## Default we proceed with

- Both documents stay drafts, start with the banner "DRAFT: not legal advice, not reviewed by a lawyer, not in effect", and use the placeholders above; no entity, address, email or jurisdiction is invented.
- No lawyer review (as in Q-35) until you decide otherwise; the documents state no legal conclusions and mark unverified claims.
- The policy covers only what exists: with no VoxAgent-operated intake in builds, it says nothing is sent by default. Sections about the intake and hosted endpoints say they apply once those exist.

## Context and links

- Owner decision (2026-11-29): software usage analytics is offered in the setup wizard with "turn on" preselected and "keep it off" available; unattended installs default to on unless an environment variable turns it off; "enterprise" has no bearing on it; `DO_NOT_TRACK` and zero-egress mode still disable it.
- Hypothesis recorded in [the legal documents spec](../../specs/legal-documents.md) (`VA-PRIV-10.AC4`): a preselected control may not count as valid consent in some jurisdictions; the wizard copy therefore states what is sent and does not call the preselection consent.
- Requirements: [`VA-PRIV-09` to `VA-PRIV-12`](../../specs/legal-documents.md).

Index: [OPEN-QUESTIONS.md](../OPEN-QUESTIONS.md)
