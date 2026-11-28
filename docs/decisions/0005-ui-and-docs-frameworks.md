# 0005 — UI and docs frameworks

- Status: proposed
- Type: decision
- Date: 2026-11-28
- Owner review requested: yes (non-blocking)

## Context

From the stack research (docs/research/stack-options.md §3). Spikes S1–S5 in that report should confirm the riskiest assumptions before this is accepted.

## Decision

One Vite + React web app served by the backend and loaded by the desktop window; docs on Astro Starlight with Playwright screenshots captured in CI. Runner-up: Svelte/Solid for the UI, Fumadocs for docs.

## Consequences

Shared UI for web and desktop. Final UI framework pending Q-19.
