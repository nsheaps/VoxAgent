# CLAUDE.md — VoxAgent

VoxAgent lets AI agents (Claude Code, OpenCode, Codex, Hermes, …) join and take part in voice conferences. Minimum goal: feature parity with Vibe Conferencing; reference inventory also covers Vexa. Free and open source (GPL-3.0), self-hostable, harness-agnostic.

**Status:** pre-code. We are in spec-driven development. Order of work: AI structure → feature inventory → feature docs → specs → architecture (mermaid) → style guide → wireframes → code. Do not skip ahead; see [docs/process/workflow.md](docs/process/workflow.md).

## Non-negotiables

- **Everything is AI-driven and spec-driven.** No code without an approved-in-repo spec. Specs live in `docs/specs/`.
- **Many small atomic PRs, merged to `main` fast** (no human review required; CI is the gate). Never leave a branch open longer than needed; stale parallel streams are the failure mode. See [.claude/rules/pull-requests.md](.claude/rules/pull-requests.md).
- **Decision records** for every non-trivial choice: `docs/decisions/`. Questions for the owner get one file each in `docs/decisions/questions/`, listed in the index [docs/decisions/OPEN-QUESTIONS.md](docs/decisions/OPEN-QUESTIONS.md); every message before stopping lists unanswered ones.
- **Memory** is committed in `.claude/memory/` (index: `.claude/memory/MEMORY.md`). Read it at session start; update it when you learn something durable.
- **Tasks map to GitHub issues.** Every task has an issue; PRs reference them (`Closes #N`).
- **Subagents first, right model per job.** See [docs/process/model-matrix.md](docs/process/model-matrix.md). Parallelize independent work; use `Explore` and `Plan` agents often.
- **Repo-agnostic AI tooling does not live here.** It is built as plugins in `nsheaps/ai-mktpl`.
- **Privacy:** analytics is a toggle (wizard asks with ON preselected; unattended installs ON unless `VOXAGENT_ANALYTICS_ENABLED=false`; enterprise has no bearing); off means no analytics egress; with every provider local too, VoxAgent connects only to the meeting platform, and the harness reaches its own model provider (VA-DEPLOY-15). See [.claude/rules/privacy-analytics.md](.claude/rules/privacy-analytics.md).

## Product constraints (from owner)

- Deploy as container, docker compose, k8s, and native app (macOS, Linux).
- Native app: a **service** starts in the background (macOS: at login as a LaunchAgent by default, or at boot as an opt-in LaunchDaemon in v1, the owner's preference, see deployment spec §3.4 and Q-61; Linux: at login, or at boot with lingering; Q-15) and owns sessions; the **UI** is a thin client (closing it never disturbs sessions); a **tray icon** talks to the service and opens the UI. UI is also served over web by the backend, and the desktop UI can target a remote backend.
- TypeScript preferred everywhere; Rust only in the Tauri 2 desktop shell crate (owner answer Q-16, 2026-11-28; [decision 0003](docs/decisions/0003-service-and-desktop-shell.md), which lists what to specify before Rust code lands).
- Interchangeable agent harness; TTS/STT via machine tools, local models (e.g. Handy-style), or remote providers.
- Usage analytics visible to the user; Prometheus metrics for ops.

## Toolchain (mirrors nsheaps/cept, qontacts, time-tracker)

- **mise** pins every tool exactly (`mise.toml`): Bun, Node.js, jq, actionlint, shellcheck, gitleaks, osv-scanner. `mise run check:pins` fails on a floating tool version or any `package.json` dependency that is not an exact version (`workspace:*` links are allowed).
- **Bun** is the runtime and package manager (workspaces `apps/*`, `packages/*`); `bun.lock` is committed and CI installs with `--frozen-lockfile`. `bunfig.toml` sets `exact = true`.
- **Nx** runs per-package targets (`build`, `typecheck`). Lint, format and tests run once from the root (`eslint .`, `prettier --check .`, `vitest`).
- **TypeScript strict** everywhere (also `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `verbatimModuleSyntax`): no `any`, no `@ts-ignore`/`@ts-expect-error`/`@ts-nocheck` (ESLint errors). **Pinned to 6.0.x, not 7.x:** typescript-eslint 8.x peers on `typescript <6.1.0`; bump both together (Renovate rule in `renovate.json`).
- **Vitest** with `unit` (`*.test.ts`) and `integration` (`*.integration.test.ts`) projects. **ESLint** flat config (`tools/lint/eslint-config.js`, with `@nx/enforce-module-boundaries`) + **Prettier**.
- **UI: Svelte 5 (runes) on Vite**, owner answer to Q-19 ([decision 0005](docs/decisions/0005-ui-and-docs-frameworks.md)). One `packages/ui` (`scope:client`, `platform:web`) built by `apps/web` as a plain Vite SPA (no SvelteKit); `voxagentd` serves it and the Tauri window loads it. The first UI PR adds `eslint-plugin-svelte`, `prettier-plugin-svelte`, `svelte-check` (in `typecheck`), `@testing-library/svelte`, Playwright with axe, and a `.svelte` boundary fixture, plus the `packages/ui` and `apps/web` rows in the package table below.
- release-it with Conventional Commits is planned (later PR).

## Architecture rules (NEVER VIOLATE)

Enforced by lint (`tools/lint/eslint-config.js`); `tools/lint/boundaries.integration.test.ts` proves each gate still fails on `tools/boundary-fixtures/`. Never weaken a gate or add an exception to get green. Rationale: [decision 0002](docs/decisions/0002-nx-tag-taxonomy.md).

1. `platform:none` packages NEVER import platform modules: no `bun`/`bun:*`, `fs`/`node:fs`, `node:module`, `@capacitor/*`, `@tauri-apps/*`, `electron` or `electrobun`, whether by `import`, `import()` (a computed specifier is rejected), `require`, `import.meta.require`, `process.getBuiltinModule` or the `Bun` global.
2. Dependency directions follow the tags: `scope:shared` depends only on shared; `client` on shared and client; `server` on shared and server; `docs` on shared; `platform:none` only on none; `platform:web` on none and web.
3. Every workspace has exactly one `scope:` and one `platform:` tag in `package.json` `nx.tags`.
4. No `any`, no `@ts-ignore`/`@ts-expect-error`/`@ts-nocheck`.

## Key commands

```bash
mise install                 # tools
bun install                  # dependencies
mise run check               # full gate: lint, typecheck, test, build, security (what CI runs)
mise run lint                # eslint, prettier --check, workflow rules, pins, actionlint, shellcheck
mise run typecheck           # nx run-many -t typecheck + tooling tsconfig
mise run test                # vitest: unit + integration
mise run test:unit           # unit project with coverage
mise run test:integration    # integration project
mise run build               # nx run-many -t build
mise run check:pins          # exact pins for mise tools and package.json dependencies
mise run security            # gitleaks (history + tree) and osv-scanner (bun.lock); needs network for api.osv.dev
mise run format              # prettier --write .
mise run docs:dev            # docs site with live reload (apps/docs)
mise run docs:build          # build the docs site and link-check it (also part of `mise run build`)
mise exec -- bun run test:unit packages/protocol   # a subset while doing TDD
```

Without mise (see Claude Code web notes) run the same scripts through bun: `bun run lint`, `bun run typecheck`, `bun run test`, `bun run build`, `bun run check:pins`.

## Packages

Each workspace has `nx.tags` in its `package.json`, a reference page at `docs/reference/<workspace dir>.md`, and exact-pinned dependencies. All code is GPL-3.0-only (the repository licence).

| Package              | Path                 | Tags                            | Purpose                                                               |
| :------------------- | :------------------- | :------------------------------ | :-------------------------------------------------------------------- |
| `@voxagent/protocol` | `packages/protocol/` | `scope:shared`, `platform:none` | Placeholder wire-protocol package (version helpers).                  |
| `@voxagent/docs`     | `apps/docs/`         | `scope:docs`, `platform:web`    | Astro Starlight site rendered from `docs/`; the build link-checks it. |

## CI

- `ci.yml` calls reusable `_lint`, `_typecheck`, `_test-unit`, `_test-integration`, `_build`, `_security` and `_docs` (builds and link-checks the docs site, uploads a Pages artifact); `deploy-docs` (`_deploy-docs.yml`) runs on push to `main` only and publishes it, or emits `::warning::` and skips while GitHub Pages is not enabled (Q-1); `pr-title.yml` checks the Conventional Commit title.
- Every `run:` step is ONE command, `mise run <task>`; `scripts/ci/no-inline-logic.ts` (part of `lint`) fails a step with `&&`, `;` or several lines. Put logic in a mise task or `scripts/ci/*.ts` with a test beside it.
- `scripts/ci/no-fake-green.ts` (part of `lint`) fails `if-no-files-found: warn|ignore`, `continue-on-error`, and swallowed `release upload`; unbuilt work is a job that emits `::warning::`.
- `scripts/ci/check-required-checks.ts` (every `ci.yml` job must be a required check in `.github/settings.yml`) exists and is tested but is not wired into `lint` until `.github/settings.yml` lands (needs the repo-settings automation and owner decision Q-3).
- Never add `[skip ci]` to a commit by hand.

## Claude Code web notes

- Containers are ephemeral: commit and push work to the PR branch often.
- The SessionStart hook (`.claude/settings.json` -> `.claude/scripts/session-start.sh`) installs mise if missing, runs `mise install` and `bun install --frozen-lockfile`.
- GitHub-release-backed tools (mise's own binary, actionlint, shellcheck, gitleaks, osv-scanner) may be blocked by the agent proxy (HTTP 403 on github.com releases); Bun and Node come from their own CDNs. Then run the wrapped scripts through Bun directly; `actionlint`, `shellcheck` and the security scans are covered by CI.
- `~/.bun/bin` may hold an older Bun ahead of mise's on `PATH`; prefer `mise run ...` or `mise exec -- ...` so the pinned Bun is used.
- `prettier --write .` rewrites the whole tree; when several agents work in parallel, format only your own paths (`bunx prettier --write <path>`).

## Repo layout

| Path                                                 | Purpose                                 |
| :--------------------------------------------------- | :-------------------------------------- |
| `.claude/agents/`                                    | Subagent definitions (role + model)     |
| `.claude/rules/`                                     | Short always-on constraints             |
| `.claude/memory/`                                    | Durable project memory                  |
| `docs/decisions/`                                    | Decision records + open-questions index |
| `docs/decisions/questions/`                          | One file per owner question             |
| `docs/process/`                                      | How we work (workflow, model matrix)    |
| `docs/research/`                                     | Research outputs                        |
| `docs/product/`, `docs/specs/`, `docs/architecture/` | Created as each phase starts            |
