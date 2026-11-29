# 0008 — Observability and analytics

- Status: proposed
- Type: decision
- Date: 2026-11-28
- Owner review requested: yes (non-blocking)

## Context

From the stack research (docs/research/stack-options.md §6). Spikes S1–S5 in that report should confirm the riskiest assumptions before this is accepted.

## Decision

OpenTelemetry JS SDK plus a local Prometheus `/metrics`; analytics events go to a local store that drives the in-app view, with an optional exporter to PostHog. `DO_NOT_TRACK` is honoured. A deny-all-network test proves off means zero egress. Runner-up export target: Umami.

## Consequences

Default-on analytics needs an endpoint operator (Q-10). Events never contain transcripts, audio or secrets (.claude/rules/privacy-analytics.md).

## Update 2026-11-28: owner answers to Q-10 and Q-11

- Software usage analytics go to a VoxAgent-operated intake. The service exports only through the vendor-neutral intake contract in the [analytics spec §3.4](../specs/analytics-metrics-privacy.md#34-intake-contract), so the "optional exporter to PostHog" above becomes "PostHog (or another service) may sit behind the intake"; no vendor SDK goes into `voxagentd`. Which service backs the intake is [Q-60](questions/Q-60-analytics-intake-service.md).
- The in-app usage history is Prometheus metrics plus SQLite, kept 30 days by default ([analytics spec §3.5](../specs/analytics-metrics-privacy.md#35-local-usage-store)).
- The analytics default is the same for every deployment; "enterprise" only describes a multi-user, service-style deployment (Q-11).

## Update 2026-11-29: owner refinement of the analytics default

The setup wizard asks with "on" preselected; unattended installs default to on unless `VOXAGENT_ANALYTICS_ENABLED=false`. See [decision 0018](0018-analytics-default-and-opt-out.md) and the [analytics spec §2.1](../specs/analytics-metrics-privacy.md#21-choosing-the-setting-va-obs-01).
