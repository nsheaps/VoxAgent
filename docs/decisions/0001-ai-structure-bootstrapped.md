# 0001 — AI structure bootstrapped

- Status: proposed
- Type: notification
- Date: 2026-11-28
- Owner review requested: yes (non-blocking; work continues)

## What happened

The repo now has `CLAUDE.md`, a subagent roster with a model per role (`.claude/agents/`, [model matrix](../process/model-matrix.md)), always-on rules, committed memory (`.claude/memory/`), this decision-record system, and an open-questions ledger.

## Please review

- The role list and model assignments.
- The PR policy (small PRs, self-merge on green CI, no human review).
- [Open questions](OPEN-QUESTIONS.md).

## Next

Research (Vexa and Vibe Conferencing inventories, stack options, monorepo patterns) is running; monorepo scaffold and CI PRs follow, then feature docs.
