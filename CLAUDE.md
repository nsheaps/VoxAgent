# CLAUDE.md — VoxAgent

VoxAgent lets AI agents (Claude Code, OpenCode, Codex, Hermes, …) join and take part in voice conferences. Minimum goal: feature parity with Vibe Conferencing; reference inventory also covers Vexa. Free and open source (GPL-3.0), self-hostable, harness-agnostic.

**Status:** pre-code. We are in spec-driven development. Order of work: AI structure → feature inventory → feature docs → specs → architecture (mermaid) → style guide → wireframes → code. Do not skip ahead; see [docs/process/workflow.md](docs/process/workflow.md).

## Non-negotiables

- **Everything is AI-driven and spec-driven.** No code without an approved-in-repo spec. Specs live in `docs/specs/`.
- **Many small atomic PRs, merged to `main` fast** (no human review required; CI is the gate). Never leave a branch open longer than needed; stale parallel streams are the failure mode. See [.claude/rules/pull-requests.md](.claude/rules/pull-requests.md).
- **Decision records** for every non-trivial choice: `docs/decisions/`. Questions for the owner go in [docs/decisions/OPEN-QUESTIONS.md](docs/decisions/OPEN-QUESTIONS.md); every message before stopping lists unanswered ones.
- **Memory** is committed in `.claude/memory/` (index: `.claude/memory/MEMORY.md`). Read it at session start; update it when you learn something durable.
- **Tasks map to GitHub issues.** Every task has an issue; PRs reference them (`Closes #N`).
- **Subagents first, right model per job.** See [docs/process/model-matrix.md](docs/process/model-matrix.md). Parallelize independent work; use `Explore` and `Plan` agents often.
- **Repo-agnostic AI tooling does not live here.** It is built as plugins in `nsheaps/ai-mktpl`.
- **Privacy:** analytics is a toggle (default ON for non-enterprise); fully off, or fully self-hosted, means zero egress. See [.claude/rules/privacy-analytics.md](.claude/rules/privacy-analytics.md).

## Product constraints (from owner)

- Deploy as container, docker compose, k8s, and native app (macOS, Linux).
- Native app: a **service** starts at boot and owns sessions; the **UI** is a thin client (closing it never disturbs sessions); a **tray icon** talks to the service and opens the UI. UI is also served over web by the backend, and the desktop UI can target a remote backend.
- TypeScript preferred; another language only where the desktop shell demands it (candidates: Tauri, Wails, Deno, Astro — see decision records).
- Interchangeable agent harness; TTS/STT via machine tools, local models (e.g. Handy-style), or remote providers.
- Usage analytics visible to the user; Prometheus metrics for ops.

## Toolchain (planned; mirrors nsheaps/cept, qontacts, time-tracker)

mise (exact pins) · Bun · Nx · TypeScript strict (no `any`, no `@ts-ignore`) · Vitest · ESLint flat config · Prettier · release-it with Conventional Commits. CI runs `mise run <task>`; workflow YAML holds no logic. Details land in `docs/decisions/` as they are decided.

## Repo layout

| Path | Purpose |
| :-- | :-- |
| `.claude/agents/` | Subagent definitions (role + model) |
| `.claude/rules/` | Short always-on constraints |
| `.claude/memory/` | Durable project memory |
| `docs/decisions/` | Decision records + open-questions ledger |
| `docs/process/` | How we work (workflow, model matrix) |
| `docs/research/` | Research outputs |
| `docs/product/`, `docs/specs/`, `docs/architecture/` | Created as each phase starts |
