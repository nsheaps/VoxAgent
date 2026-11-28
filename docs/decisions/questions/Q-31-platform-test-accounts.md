# Q-31: Dedicated platform test accounts

- **Status:** open
- **Needed by:** meeting join spec

## Question

Can the project have dedicated platform test accounts (a Google account for Meet first; Zoom and Teams in v1) stored as CI secrets for the nightly real-platform runs? Automated accounts may conflict with platform terms (`VA-DOCS-09`).

## Default we proceed with

CI uses the local test platform only; nightly real-platform jobs skip with a warning.

## Context and links

- Cited by [meeting join and platforms](../../specs/meeting-join-and-platforms.md).

Index: [OPEN-QUESTIONS.md](../OPEN-QUESTIONS.md)
