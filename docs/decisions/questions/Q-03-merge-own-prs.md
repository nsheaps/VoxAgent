# Q-03: May agents merge their own PRs

- **Status:** answered
- **Needed by:** first merge
- **Date answered:** 2026-11-28
- **Answer:** Yes. No rulesets on `main` for now; agents squash-merge their own PRs as they see fit, with no review needed. Work is captured in atomic PRs and CI is the verification before merge. The owner will add rulesets later.

## Question

Branch protection / rulesets on `main`: may agents merge their own PRs (squash) when CI is green?

## Default we proceed with

Yes, as instructed ("no human review").

## Context and links

- Extended by [Q-23](Q-23-require-checks-ruleset.md).

Index: [OPEN-QUESTIONS.md](../OPEN-QUESTIONS.md)
