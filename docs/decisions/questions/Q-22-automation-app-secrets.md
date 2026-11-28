# Q-22: Is the org automation GitHub App installed

- **Status:** answered
- **Needed by:** settings / release PR
- **Date answered:** 2026-11-28
- **Answer:** Owner's words: "Q12 add nsheaps/.github repo and set it to sync the secrets that way" (answering [Q-12](Q-12-automation-app-installed.md), the same question). Reading: add VoxAgent to the org's secret sync in nsheaps/.github so the `AUTOMATION_GITHUB_APP_*` secrets reach it. Action in progress as a separate change in nsheaps/.github (owner, 2026-11-28). The settings, release and screenshot work stays deferred until the secrets exist in VoxAgent.

## Question

Is the org automation GitHub App (`AUTOMATION_GITHUB_APP_ID` / `_PRIVATE_KEY` secrets, synced by the org) installed on nsheaps/VoxAgent?

## Default we proceed with

No. `.github/settings.yml`, `apply-repo-settings.yaml`, `_tag-release` and screenshot auto-commit stay out until it is.

## Context and links

- Related: [Q-12](Q-12-automation-app-installed.md), [Q-23](Q-23-require-checks-ruleset.md).

Index: [OPEN-QUESTIONS.md](../OPEN-QUESTIONS.md)
