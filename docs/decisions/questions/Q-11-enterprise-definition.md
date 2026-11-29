# Q-11: What makes a deployment enterprise

- **Status:** answered
- **Needed by:** analytics spec
- **Date answered:** 2026-11-28
- **Answer:** Owner's words: "Q11 enterprise has no bearing on/off turning software usage analytics. Enterprise just meaning usually deployed as a service for many users to use rather than just for one person". Reading: "enterprise" is only a descriptive term for a multi-user, service-style deployment; it does not change the analytics default (owner, 2026-11-28).
- **Refined 2026-11-29:** the owner refined the analytics default: the setup wizard shows the question explicitly with "turn on" preselected and "keep it off" available; unattended installs (container, Compose, Kubernetes, config-file-only, headless service start) default to on unless an environment variable turns it off, and that variable is called out in the docs and every unattended-install example. "Enterprise" still has no bearing on the setting. Applied in [decision 0018](../0018-analytics-default-and-opt-out.md) and the [analytics spec §2.1](../../specs/analytics-metrics-privacy.md#21-choosing-the-setting-va-obs-01).

## Question

What makes a deployment "enterprise" for the analytics default (install-time setting, edition, licence)?

## Default we proceed with

An install-time setting.

## Context and links

- Cited by [analytics, metrics and privacy](../../specs/analytics-metrics-privacy.md).
- Related: [Q-10](Q-10-analytics-destination.md).

Index: [OPEN-QUESTIONS.md](../OPEN-QUESTIONS.md)
