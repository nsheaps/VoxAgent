# Q-23: Apply a require-checks ruleset on main

- **Status:** answered
- **Needed by:** settings PR
- **Date answered:** 2026-11-28
- **Answer:** Not applied for now; the owner will add rulesets later (owner, 2026-11-28). `scripts/ci/check-required-checks.ts` stays unwired until then.

## Question

Should `.github/settings.yml` apply a `require-checks` ruleset on `main` (squash-only merges, required checks from `ci.yml`)? Extends Q-3. `scripts/ci/check-required-checks.ts` is ready and unwired.

## Default we proceed with

Not applied; CI is the gate by convention only.

## Context and links

- Extends [Q-03](Q-03-merge-own-prs.md).
- Related: [Q-22](Q-22-automation-app-secrets.md).
- `scripts/ci/check-required-checks.ts` stays unwired until rulesets are added.

Index: [OPEN-QUESTIONS.md](../OPEN-QUESTIONS.md)
