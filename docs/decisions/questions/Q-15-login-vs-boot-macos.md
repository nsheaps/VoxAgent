# Q-15: Login or boot start on macOS

- **Status:** answered
- **Needed by:** stack decisions
- **Date answered:** 2026-11-28
- **Answer:** Owner's words: "Q15 yes start at login is okay for now can be a brew service and/or a launchdaemon service(preferred)". Reading: starting at login is acceptable on macOS for now. Packaging may be a Homebrew service and/or a LaunchDaemon, and the owner prefers the LaunchDaemon (owner, 2026-11-28). The question text said boot needs a system daemon with no mic access; a spec PR is reconciling that.

## Question

Is starting at login (not boot) acceptable on macOS? Boot needs a system daemon with no mic access.

## Default we proceed with

Login on macOS; boot on Linux.

## Context and links

- Cited by [deployment and service](../../specs/deployment-and-service.md).

Index: [OPEN-QUESTIONS.md](../OPEN-QUESTIONS.md)
