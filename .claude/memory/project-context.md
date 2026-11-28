# Project context

- Repo: nsheaps/VoxAgent (GPL-3.0). Owner: nsheaps. Org patterns copied from cept, qontacts, time-tracker; shared workflows in nsheaps/github-actions; repo-agnostic AI plugins go in nsheaps/ai-mktpl.
- Owner wants: spec-driven, AI-first, many atomic PRs merged fast without human review, decision records for review/notification, open questions listed in every message, subagents with explicit model choice.
- Product: agents in voice conferences; parity target Vibe Conferencing (primary), Vexa as secondary reference. Native app = boot service + tray + thin UI; also container/compose/k8s.
- UI framework is Svelte 5 (runes) on Vite, not React: owner answered Q-19 "Svelte then" on 2026-11-28 (decision 0005). Sibling repos (qontacts, cept) are React, so reuse their tooling patterns, not their components.
- Agent sandbox: GitHub-release-backed mise tools may be blocked by the proxy; CI is the source of truth.
