# 0004 — Backend runtime

- Status: proposed
- Type: decision
- Date: 2026-11-28
- Owner review requested: yes (non-blocking)

## Context

From the stack research (docs/research/stack-options.md §2). Spikes S1–S5 in that report should confirm the riskiest assumptions before this is accepted.

## Decision

TypeScript on Bun (Hono) for `voxagentd`. WebRTC/speech and browser meeting bots run as separate worker processes (Node for LiveKit Agents, Playwright for bots) until spike S1 shows the native packages work on Bun. Runner-up: Go.

## Consequences

Keeps one language with the UI. Bun compatibility of sherpa-onnx-node and @livekit/rtc-node is unverified.
