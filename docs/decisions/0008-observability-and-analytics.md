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

Default-on for non-enterprise needs an endpoint operator (Q-10). Events never contain transcripts, audio or secrets (.claude/rules/privacy-analytics.md).
