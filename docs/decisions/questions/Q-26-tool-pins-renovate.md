# Q-26: Let Renovate bump unverified tool pins

- **Status:** open
- **Needed by:** none

## Question

Tool pins not verifiable from the agent sandbox (jq 1.8.2, actionlint 1.7.12, shellcheck 0.11.0, gitleaks 8.30.1, osv-scanner 2.7.0, copied from time-tracker; bun and node were checked against npm and nodejs.org). OK to let Renovate bump them?

## Default we proceed with

Yes; CI installs and runs all of them, so a broken pin fails.

## Context and links

- [Tool pins](../../../mise.toml).

Index: [OPEN-QUESTIONS.md](../OPEN-QUESTIONS.md)
