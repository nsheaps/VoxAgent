# Monorepo and AI-setup pattern kit for VoxAgent

Audit of local checkouts (read-only): `time-tracker` (primary), `cept`, `qontacts`, `github-actions`, `.org`, `agents`.
Goal: let VoxAgent (Bun + Nx + mise + strict TypeScript, Vitest, ESLint flat config, Prettier, release-it, docs site with Playwright CI screenshots) copy a proven shape.

Path shorthand: `TT` = `/home/user/time-tracker`, `CE` = `/home/user/cept`, `QO` = `/home/user/qontacts`, `GA` = `/home/user/github-actions`, `AG` = `/home/user/agents`, `ORG` = `/home/user/.org`.

Reading guide: `TT` is the cleanest and newest scaffold, so copy from it first. `CE` has the older screenshot, preview and Playwright pipeline. `QO` has the most mature versions of the docs site, screenshots, Pages publishing and docs gates. Everything was observed in files; nothing was executed.

---

## 1. Pattern table

### 1a. Toolchain and repo config

| Pattern | Copy from | What it does | VoxAgent adaptation |
| :-- | :-- | :-- | :-- |
| `mise.toml` tools + tasks | `TT/mise.toml` (QO has the largest task set; CE uses `.mise.toml`) | Pins bun, node, jq, actionlint, shellcheck, gitleaks, osv-scanner exactly. Tasks (`install`, `lint`, `typecheck`, `test`, `build`, `security`, `check`) wrap `bun run`. `[env] NX_DAEMON=false`, `NX_NO_CLOUD=true`. | Keep verbatim. Bump versions to current exact pins. Rename nothing, since `mise run check` is the shared contract that CI and agents both call. Add `docs:*` and `screenshots:*` tasks later. |
| `check:pins` guard | `TT/scripts/ci/check-pins.ts` (+ `.test.ts`), `TT/bunfig.toml` (`exact = true`) | Fails on any floating mise tool version or any non-exact `package.json` dependency (`workspace:*` allowed). | Copy script and test. Needs `tools/workspace/workspaces.js` (below). |
| `tools/workspace/workspaces.js` | `TT/tools/workspace/workspaces.js` | Lists workspaces and their `nx.tags`. Shared by eslint config, vitest aliases, pins and workspace checks. | Copy. Adjust globs to VoxAgent workspaces. |
| `check-workspaces` | `TT/scripts/check-workspaces.ts` | Each workspace has exactly one `scope:`/`license:`/`platform:` tag, a license field matching its tag, and a reference page at `docs/reference/<dir>.md`. | Copy in a later PR, once there are 2+ packages. Drop MIT/AGPL rules unless VoxAgent splits licences. |
| `package.json` root | `TT/package.json` | `type: module`, `workspaces`, scripts (`lint` = code + format + workflows + pins + workspaces, `typecheck` = `nx run-many -t typecheck` + tooling tsconfig, `test`, `release:ci`). No runtime deps at root. | Copy the script shape. Dev deps are pinned exact (eslint, typescript-eslint, vitest, prettier, nx, `@nx/eslint-plugin`, release-it plus `@release-it/bumper` and `@release-it/conventional-changelog`). |
| `nx.json` | `TT/nx.json` | `sharedGlobals` namedInput (root configs), cached `build`/`typecheck`, `defaultBase: main`. | Copy. Add every new root config file to `sharedGlobals` (CE and QO say a root config change must run everything). |
| `tsconfig.base.json` | `TT/tsconfig.base.json` | strict plus `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `verbatimModuleSyntax`, `isolatedModules`, `moduleResolution: bundler`, `paths` per package (`@x/pkg` to `src/index.ts`). | Copy options. Regenerate `paths` for `@voxagent/*`. Add `tsconfig.tools.json` (for `scripts/` and `tools/`) and a root `tsconfig.json`. |
| Pin TypeScript deliberately | `TT/CLAUDE.md` toolchain note + `TT/renovate.json` (`allowedVersions: "<7"`) | TS 7 (native port) has no JS compiler API, which typescript-eslint needs. | Re-check whether typescript-eslint supports TS 7 before copying the cap. If not, copy both (pin + Renovate rule). |
| Prettier / editorconfig / ignore | `TT/.prettierrc` (singleQuote, trailingComma all, printWidth 100), `TT/.editorconfig`, `TT/.prettierignore` | Whole-repo formatting. | Copy. Add generated paths (docs dist, screenshots) to `.prettierignore` as needed. |
| `vitest.config.ts` projects | `TT/vitest.config.ts` | Aliases derived from workspaces; `unit` project (`*.test.ts`) and `integration` project (`*.integration.test.ts`, 120 s timeouts); v8 coverage. | Copy. QO adds extra projects (`browser`, `db`, `e2e`) only when needed. |
| ESLint flat config as a factory | `TT/eslint.config.js` + `TT/tools/lint/eslint-config.js` | `createConfig(root)` so a meta-test can run the same rules on fixtures. typescript-eslint strict, `any` and `@ts-*` banned, `@nx/enforce-module-boundaries` with `DEP_CONSTRAINTS`, platform-module import ban for `platform:none` packages, DB-driver ban outside db/server. | Copy the factory. Define VoxAgent tags (see 1b). Keep the `no-restricted-*` platform ban only if you have platform-free packages. |
| Boundary meta-test + fixtures | `TT/tools/lint/boundaries.integration.test.ts`, `TT/tools/boundary-fixtures/` | Proves each architecture rule still fails on deliberately bad fixtures, so a gate can't silently rot. | Copy with the first lint-rule PR. CE adds a `boundary-baseline.json` (a count that may only go down) for pre-existing violations. Not needed in a greenfield repo. |
| release-it config | `TT/.release-it.ts` + `TT/tools/release/what-bump.ts` (+ test) | Conventional commits. Only feat/fix/perf/revert/breaking release; breaking is minor while 0.x. `@release-it/bumper` writes the version into every workspace `package.json`. Release commit `chore: release v${version} [skip ci]`, tag `v${version}`, atomic push, `after:bump: bun install --lockfile-only`. `github.release:false` (CD creates the release). | Copy. Simpler fallback: `CE/.release-it.json` (no custom `whatBump`). |
| Renovate | `TT/renovate.json`: `{"extends": ["github>nsheaps/renovate-config"]}` | Org shared preset keeps mise pins, actions and deps current. | Copy one-liner. Add package rules only for pinned exceptions. |
| gitleaks / OSV | `TT/.gitleaks.toml` (`useDefault = true`), `TT/osv-scanner.toml` (ignores need reason + `ignoreUntil`), `mise run security` | Secret scan over history and tree. CVE scan of `bun.lock`. | Copy both files and the task. `_security.yml` must checkout with `fetch-depth: 0`. |
| `.gitattributes`, `LICENSE`, `CONTRIBUTING.md`, `README.md` | `TT/` and `QO/` | Housekeeping. CONTRIBUTING documents PR-titles-are-release-instructions. | Copy and edit names. |

### 1b. Architecture rules as lint (CLAUDE.md "NEVER VIOLATE")

| Pattern | Copy from | What it does | VoxAgent adaptation |
| :-- | :-- | :-- | :-- |
| Nx tag taxonomy | `TT/CLAUDE.md` Packages table; `DEP_CONSTRAINTS` in `TT/tools/lint/eslint-config.js` | Each package has one `scope:` (shared/client/server/integration/docs), `license:` and `platform:` (none/web/native) tag in `package.json` `nx.tags`. Dependency directions are enforced by `@nx/enforce-module-boundaries`. | Decide VoxAgent's axes first (open question: likely `scope:{shared,core,client,server,docs}` and `platform:{none,web,native}`; add `license:` only if mixed licences). Write them into CLAUDE.md before code. |
| Platform-free packages | `PLATFORM_IMPORT_BAN` in eslint-config | `platform:none` packages cannot import `bun`, `fs`, `node:*`, `@capacitor/*`, `electrobun`, even via `import()`, `require`, `Bun` global. | Keep for a pure `core`/`protocol`. Add VoxAgent-specific bans (for example audio or STT/TTS native modules in `core`). |
| `check:targets` | `CE/scripts/ci/check-targets.ts` (+ test), `CE/.mise.toml` | Every Nx project has `build`, `typecheck`, `test:unit` or a recorded `"cept":{"skipTargets":{...}}` reason. | Copy later (PR 5+) when there are several packages. Rename the `cept` key to `voxagent`. |
| `nx affected` on PRs | `CE/scripts/ci/nx-targets.ts`, `nx-affected.ts` (+ tests) | With `NX_BASE` set (PRs) runs `nx affected`; on `main` and locally runs all projects. `ci:affected` lets e2e skip browser setup when unaffected. | Copy when CI time matters. Start with plain `nx run-many` (as `TT` does). |

### 1c. CI guards (`scripts/ci/*.ts`, each with a test beside it)

| Pattern | Copy from | What it does | VoxAgent adaptation |
| :-- | :-- | :-- | :-- |
| `no-inline-logic.ts` | `TT/scripts/ci/no-inline-logic.ts` (+ test); `CE` version has an `ALLOWLIST` of synced files | Fails any workflow `run:` step with more than one command (`&&`, `;`, multi-line). Logic goes in `mise run <task>` or `scripts/ci/*`. | Copy. Allowlist `apply-repo-settings.yaml` (synced from org) with a reason. |
| `no-fake-green.ts` | `CE/scripts/ci/no-fake-green.ts` (+ test) | Bans `if-no-files-found: warn/ignore`, `continue-on-error`, `cap sync`, `release upload ... || true`. Unbuilt work must emit `::warning::`, not a green job. | Copy with the release workflows (PR 7). Drop the `cap sync` rule unless using Capacitor. |
| `check-required-checks.ts` | `CE/scripts/ci/check-required-checks.ts` (+ test) | Every `ci.yml` job (via its single reusable workflow's one named job) must appear in `.github/settings.yml` `require-checks`, unless listed in `OPTIONAL_CI_JOBS` with a reason. | Copy. Required: each reusable workflow has exactly one job with a `name:`. |
| `pr-title.ts` / `version-check.ts` | `CE/scripts/ci/pr-title.ts`, `version-check.ts` | Local/CI check of Conventional Commit title; writes next-version outputs for the PR comment. | Optional. `TT` uses only the `amannn/action-semantic-pull-request` action. |
| Bash helpers | `CE/scripts/ci/*.sh`, `QO/scripts/ci/*.sh` | Shellcheck-clean (`set -euo pipefail`) for git/gh-pages/screenshot logic. `mise run lint` shellchecks `.claude/scripts/*.sh`. | Copy only the ones in section 1e. |

### 1d. GitHub workflows (`.github/`)

Structure (identical in TT/CE/QO): `ci.yml` calls reusable `_lint.yml`, `_typecheck.yml`, `_test-unit.yml`, `_test-integration.yml`, `_build.yml`, `_security.yml` via `uses: ./.github/workflows/_x.yml`. Each reusable workflow has one job and the steps checkout, `jdx/mise-action` (SHA-pinned), `mise run install`, `mise run <task>`.

| Pattern | Copy from | What it does | VoxAgent adaptation |
| :-- | :-- | :-- | :-- |
| `ci.yml` | `TT/.github/workflows/ci.yml` | Triggers push to main, PR, dispatch. `permissions: contents: read`. Concurrency: PRs cancel prior runs, `main` never cancels (`ci-cd-main`). | Copy. Add `test-e2e`, `screenshots`, `deploy-docs` jobs later (see QO's `ci.yml`). |
| `_lint/_typecheck/_test-*/_build/_security.yml` | `TT/.github/workflows/_*.yml` | As above. Job `name:` values (`Lint`, `Typecheck`, `Unit Tests`, ...) become required-check contexts. | Copy. Keep names stable. Security checkout uses `fetch-depth: 0`. |
| `pr-title.yml` | `TT/.github/workflows/pr-title.yml` | `amannn/action-semantic-pull-request@v6`, types `feat fix perf revert refactor docs test build ci chore style`, subject must start lowercase. | Copy. Keep the types in sync with `.release-it.ts` and CONTRIBUTING. |
| `apply-repo-settings.yaml` | `TT/.github/workflows/apply-repo-settings.yaml` (synced from `nsheaps/.github`; do not edit) | Applies `.github/settings.yml` (repo flags and rulesets) on push to main, using the org automation App. | Copy as is; allowlist in `no-inline-logic`. Requires org secrets `AUTOMATION_GITHUB_APP_ID`/`_PRIVATE_KEY` on the repo. |
| `.github/settings.yml` | `TT/.github/settings.yml` | Squash only, delete branch on merge, auto-merge. Ruleset `require-checks` on default branch, `integration_id: 15368`, context `<ci.yml job id> / <job name>` (e.g. `lint / Lint`), plus `Conventional PR title`. | Copy. Update contexts in the same PR that adds or renames a CI job (enforced by `check-required-checks`). |
| `CODEOWNERS`, PR template | `QO/.github/CODEOWNERS`, `pull_request_template.md` | Review routing and PR body shape. | Copy and edit. |
| Tag + release | `CE/.github/workflows/_tag-release.yml`, `cd.yml`, `release.yml`; `QO` equivalents | `_tag-release` runs on push to `main` after all gates, mints App token, `release-it --ci`. `cd.yml` triggers on `create` (tag), not `push: tags`, because the release commit has `[skip ci]`. It builds the GitHub Release from the changelog (`CE/scripts/ci/extract-changelog.sh`). `release.yml` is a manual dispatch. | Copy after the first feature merges. Needs the App secrets. Warn and skip without them (`QO/.claude/rules/validation-first.md`). |
| `pr-version-check.yml` | `CE/.github/workflows/pr-version-check.yml`, `QO` | Sticky PR comment "Release Version Check" with the next version. | Optional, nice to have. |
| Format autofix | `CE/.github/workflows/format.yml` | Pushes `mise run format` as an autofix commit on PRs. | Optional. |
| Review dispatch / status | `CE/.github/workflows/dispatch-review.yaml`, `pr-status-dispatch.yaml` (synced templates from `nsheaps/agents` and `.org`) | AI code-review routing and PR status digest. | Optional. Allowlist in `no-inline-logic`. Needs the App secrets. |

### 1e. Docs site, screenshots, Pages, previews

| Pattern | Copy from | What it does | VoxAgent adaptation |
| :-- | :-- | :-- | :-- |
| Docs site | `QO/apps/docs/` (`astro.config.ts`, `src`, `scripts`, `public`) renders `QO/docs/`; `TT/apps/docs` is a stub. | Astro Starlight site rendered from `docs/`, with `DOCS_BASE` for the previews, a built-site link check, 404 fallback. CE's docs package is only a stub, so QO is the reference. | New `apps/docs`. Set base `/VoxAgent/`. Start with 1 page, add link checking later. |
| Docs gates | `QO/tools/docs/*.ts`, `QO/scripts/check-docs-*.ts`, `.markdownlint-cli2.jsonc`, `lychee.toml` | Coverage (every package has a reference page, every screenshot is used), audience rules, identifier links (`docs:ids`), PR-link checks. | Cherry-pick only `check-docs-coverage` and markdownlint/lychee. The identifier-link system is heavy; skip it. |
| Screenshot spec + capture | `CE/e2e/tests/feature-screenshots.spec.ts`, `screenshot-utils.ts`, `CE/e2e/playwright.config.ts`; richer: `QO/e2e/web/screenshots/capture.ts` + `*.screenshots.ts` | Playwright captures screenshots into `docs/screenshots/<category>/` with fixed viewport, clock, locale. `mise run screenshots:capture` (`CE/.mise.toml`) runs it with `CI=true`. | Write specs against VoxAgent UI. Fix clock, fonts, viewport, time zone for determinism. Light and dark variants as in QO. |
| Pixel compare + restore | `CE/scripts/ci/compare-screenshots.sh`; QO `screenshots-compare.sh`, `pixel-diff.sh`, `screenshots-same.sh`, `screenshots-stability.sh` | ImageMagick `compare -metric AE`; pixel-identical files are `git checkout`-restored, so only real changes remain (`changed=true/false` output). QO captures twice and fails if non-deterministic. | Copy `compare-screenshots.sh` first. Add the stability check once flaky shots show up. |
| `_update-screenshots.yml` / `_screenshots.yml` | `CE/.github/workflows/_update-screenshots.yml` (simple), `QO/.github/workflows/_screenshots.yml` (capture job without write token, separate `commit` job) | Caches Playwright browsers by version, uploads `updated-screenshots` artifact, sticky PR comment. QO commits `docs(screenshots): update guide screenshots` via the App token in a job that installs nothing. `main` fails on drift. | Start with CE's version (artifact only). Move to QO's two-job split when you want auto-commit. |
| Playwright browser provisioning | `CE/scripts/ci/provision-playwright.sh`, `playwright-version.ts`, tasks `ci:playwright-*` | The Playwright CDN stalls in CI, so browsers are copied out of `mcr.microsoft.com/playwright:v<ver>-noble` and the cache key uses the installed version. | Copy all three (plus the three mise tasks). |
| Screenshots in docs | `CE/.claude/rules/ui-screenshot-evidence.md`, `content-formatting.md` | Rule: UI changes need screenshots in the PR body. Docs reference them via `![alt]({{base}}screenshots/features/x.png)`. Never hand-placed. | Copy the two rules (short). |
| gh-pages layout | `QO/scripts/ci/pages-deploy.sh` (`site`, `preview <N>`, `cleanup <N>`, `app`, `app-preview <N>`; retry on race, DRY_RUN) | One branch holds docs at `/`, previews at `/pr-<N>/`, released app at `/app/`. Each deploy touches only its own part. | Copy. Simpler `CE/scripts/ci/deploy-preview.sh`, `deploy-prod-pages.sh`, `cleanup-preview.sh` if you need only one app. |
| `_deploy-docs.yml` | `QO/.github/workflows/_deploy-docs.yml` | Read-only build job (runs npm code) uploads an artifact. Separate deploy job holds `contents: write`, installs nothing, runs only `pages-deploy.sh`. | Copy. Called from `ci.yml` on `main` after all gates. |
| `pages-publish.yml` | `QO/.github/workflows/pages-publish.yml` | `workflow_run` after CI/CD/Docs Preview: checks out `gh-pages` only, then `upload-pages-artifact` + `deploy-pages`. Pages source must be "GitHub Actions". | Copy. One-time repo setting: Settings, Pages, Source = GitHub Actions. Simplest alternative: `GA/.github/workflows/pages.yaml` (static `pages/` only). |
| PR preview | `QO/.github/workflows/preview-deploy.yml` (hardened); `CE/.github/workflows/preview-deploy.yml` (simple: needs `contents: write`, builds PR code with a write token) | Same-repo PRs only (skips forks and dependabot). Build job read-only, deploy and cleanup jobs write. Sticky comment with `MARKER`. Closing the PR removes `/pr-<N>/`. | Use QO's. The base path comes from env (`DOCS_BASE`, `VITE_BASE_PATH=/VoxAgent/pr-N/`). |

### 1f. `.claude/` and agent setup

| Pattern | Copy from | What it does | VoxAgent adaptation |
| :-- | :-- | :-- | :-- |
| `CLAUDE.md` structure | `TT/CLAUDE.md` (sections in order: Project summary, Repository, Toolchain, Key commands, Packages table, Implementation status, Architecture rules NEVER VIOLATE, Working rules, CI, Claude Code web notes) | One file is the agent's source of truth. Packages table has path, licence, tags, purpose. Rules are numbered so lint messages can cite them. | Same section order. Write it in PR 1, keep it short. Link rather than inline details (QO's is too long: its Packages table is unreadably wide). |
| `.claude/rules/` (4 files) | `TT/.claude/rules/{pull-requests,tdd,validation-first,docs-travel-with-code}.md` (QO has the same set) | PRs only, draft first, conventional titles, `git commit -s` (DCO); red-green-refactor; CI is source of truth, never weaken a gate, prove new gates fail; docs in the same PR. | Copy verbatim, drop DCO/ee/licence-specific lines. `TT` adds "assign `nsheaps` to every PR". |
| `.claude/settings.json` | `TT/.claude/settings.json` | Broad Bash/Web allow list, `ask` for force push and `reset --hard`, `deny rm -rf /`, `env.CLAUDE_CODE_PROJECT`, `extraKnownMarketplaces` (`nsheaps/ai-mktpl`), `enabledPlugins` (mise, git-spice, fix-pr, ...), a `SessionStart` hook (timeout 600). | Copy; set `CLAUDE_CODE_PROJECT=voxagent`. Add `permissions.allow` for any audio tooling. |
| `.claude/plugins.settings.yaml` | `QO/.claude/plugins.settings.yaml` | `mise: {autoInstallTools: true, autoTrust: true}`. | Copy. |
| `session-start.sh` | `TT/.claude/scripts/session-start.sh` (short, shellchecked); `CE/.claude/scripts/session-start.sh` (longer: web detection, bun fallback) | Installs mise if missing, `mise trust`, `mise install --yes`, activates shims, writes shims to `$CLAUDE_ENV_FILE`, `bun install --frozen-lockfile`. Never switches branches or pushes. Degrades with a log line when the network is restricted. | Copy TT's. Update the log prefix. |
| Plans | `TT/.claude/plans/00-master-plan.md` | Decisions D1..Dn, package layout, verification matrix, known limits. Referenced by CLAUDE.md and rules. | Write `.claude/plans/00-master-plan.md` before PR 2, as the task list. |
| Agents / commands | `CE/.claude/agents/{reviewer,test-writer,doc-writer,migrator}.md`; `CE/.claude/commands/{validate,continue,status,new-task,phase-gate,screenshot-review}.md`; `AG/.claude/agents/*` (section 5) | Project-specific reviewer checklist, `/validate` quality gate, `/screenshot-review`. | Copy `validate` and `screenshot-review`, rewrite the reviewer checklist for VoxAgent rules. Skip phase-gate/TASKS.md unless adopting the cept task protocol. |
| Docs/knowledge | `ORG/skills/org-repo-patterns/SKILL.md` | Org-level canonical repo shape and ordered onboarding checklist. | Read it before PR 1. It is the organisation's own statement of this kit and may be newer than the repos. |

---

## 2. PR plan: bootstrap versus later

Principle: each PR passes its own CI. A guard lands with, or before, the thing it guards (`validation-first.md`). All PRs are draft and use a conventional title. Everything is `chore`/`ci`/`docs`/`build` (no release) until the first `feat`.

**PR 1: `chore: bootstrap monorepo toolchain` (the bootstrap).** Everything needed for `mise run check` to be green on an almost empty repo.

```
mise.toml  package.json  bunfig.toml  bun.lock
nx.json  tsconfig.base.json  tsconfig.json  tsconfig.tools.json
eslint.config.js  tools/lint/eslint-config.js  tools/workspace/workspaces.js
vitest.config.ts  .prettierrc  .prettierignore  .editorconfig  .gitattributes  .gitignore
.gitleaks.toml  osv-scanner.toml  renovate.json
scripts/ci/check-pins.ts  scripts/ci/check-pins.test.ts
scripts/ci/no-inline-logic.ts  scripts/ci/no-inline-logic.test.ts
packages/core/{package.json,tsconfig.json,src/index.ts,src/index.test.ts}   # one real package so every Nx target runs
.github/workflows/{ci.yml,_lint.yml,_typecheck.yml,_test-unit.yml,_test-integration.yml,_build.yml,_security.yml,pr-title.yml}
CLAUDE.md  README.md  CONTRIBUTING.md
.claude/{settings.json,plugins.settings.yaml,scripts/session-start.sh}
.claude/rules/{pull-requests,tdd,validation-first,docs-travel-with-code}.md
.claude/plans/00-master-plan.md
```

Notes:
- `_test-integration` needs at least one `*.integration.test.ts`, or a vitest config that allows no tests. TT's is the boundary meta-test, which pairs with PR 2.
- Check `@nx/enforce-module-boundaries` against the one package; keep the tag rules minimal until there are 2+ packages.
- Do not add `.github/settings.yml` yet: a required check that doesn't exist yet blocks merging.

**PR 2: `test: prove architecture gates fail on fixtures`.** `tools/lint/boundaries.integration.test.ts`, `tools/boundary-fixtures/`, tag taxonomy and `DEP_CONSTRAINTS` finalised, a second package. Optionally `scripts/check-workspaces.ts` and `docs/reference/packages/*.md` pages.

**PR 3: `ci: require checks and apply repo settings`.** `.github/settings.yml`, `.github/workflows/apply-repo-settings.yaml`, `.github/CODEOWNERS`, `pull_request_template.md`, `scripts/ci/check-required-checks.ts` (+ test), wired into `lint:workflows`. Allowlist `apply-repo-settings.yaml` in no-inline-logic. Needs the org App secrets on the repo. The rule ordering is: contexts must match job names exactly, so verify with one dry run of CI first.

**PR 4: `ci: add no-fake-green guard`.** `scripts/ci/no-fake-green.ts` (+ test), wired into `lint:workflows`. Can fold into PR 3.

**PR 5: `build: release-it with conventional commits`.** `.release-it.ts`, `tools/release/what-bump.ts` (+ test), release scripts in `package.json`, `CHANGELOG.md` header, `_tag-release.yml`, `cd.yml` (GitHub Release from changelog, with `::warning::` placeholders for unbuilt artifacts per `CE/.github/workflows/cd.yml`), optional `pr-version-check.yml`, `release.yml`. Requires `AUTOMATION_GITHUB_APP_*` secrets (without them `_tag-release` must warn and skip).

**PR 6: `docs: add docs site`.** `apps/docs` (Astro Starlight), `docs/` content, `docs:build` mise task, `_deploy-docs.yml`, `scripts/ci/pages-deploy.sh`, `pages-publish.yml`, `preview-deploy.yml`, plus a `docs/reference/` page per package. Repo setting: Pages source = GitHub Actions. Add the job to `ci.yml` and `settings.yml` in the same PR.

**PR 7: `test: playwright e2e and screenshot pipeline`.** `e2e/` package (`playwright.config.ts`, a smoke spec, a feature-screenshots spec), `scripts/ci/provision-playwright.sh`, `playwright-version.ts`, `compare-screenshots.sh`, mise tasks (`ci:playwright-*`, `screenshots:capture`, `screenshots:compare`, `test:e2e`), `_test-e2e.yml`, `_update-screenshots.yml` (or QO's `_screenshots.yml`), `.claude/rules/ui-screenshot-evidence.md` + `content-formatting.md`. First screenshots land in `docs/screenshots/`, embedded in docs with `{{base}}`. Needs a UI to capture, so land it with or after the first UI.

**Later (as needed):** `check:targets` and `nx affected` (`nx-targets.ts`) once CI time grows; `format.yml` autofix; `dispatch-review.yaml`/`pr-status-dispatch.yaml`; `.claude/agents/*` and `.claude/commands/*` (section 5); docs gates (`check-docs-coverage`, markdownlint, lychee); screenshot stability check; Docker/Helm/infra pipelines from QO only if VoxAgent ships a server.

---

## 3. Reference from `nsheaps/github-actions` and org sync instead of copying

Composite actions in `GA/.github/actions/` (pin by SHA, as `TT` and `CE` do with `@1e129396b6f0b39257efac9a255010fe64a68ef8`):

| Action | Use in VoxAgent |
| :-- | :-- |
| `github-app-auth` | Mint the automation App token in `_tag-release.yml`, `cd.yml` (outputs `token`, `user-name`). Used by `CE`. |
| `checkout-as-app` | Checkout with the App token in the remote URL. Used by `apply-repo-settings.yaml`. |
| `apply-repo-settings` | Applies `.github/settings.yml`. Referenced from the synced `apply-repo-settings.yaml`. |
| `open-pr-if-needed` | Idempotent PR creation in sync-style workflows. Not needed at first. |
| `lint-gitleaks`, `lint-trufflehog`, `lint-secretlint`, `lint-checkov`, `lint-trivy`, `lint-syft`, `lint-kics`, `lint-grype` | Optional scanners. TT/CE/QO instead use `mise run security` (gitleaks + osv-scanner). Prefer the mise route for local parity (`validation-first`); only reference these if you want extra scanners. |
| `claude-auth`, `claude-debug`, `claude-stream-shim`, `interpolate-prompt` | Only if VoxAgent runs Claude in CI. |

Not in `GA`: there are no reusable `workflow_call` CI workflows in `GA`. Its `.github/workflows/` holds its own `check.yaml`, `pages.yaml`, `sync-*.yaml`. So `_lint.yml` etc. are copied per repo (as all three repos do). `mise run <task>` is what keeps copies thin.

Synced from the org rather than hand-written (do not edit; allowlist in `no-inline-logic`):
- `apply-repo-settings.yaml` from `nsheaps/.github` (`ansible/templates/...`, header says "managed by nsheaps/.github (sync-files)").
- `dispatch-review.yaml` from `nsheaps/agents`, `pr-status-dispatch.yaml` from `nsheaps/.org`.
- Org secrets `AUTOMATION_GITHUB_APP_ID` and `AUTOMATION_GITHUB_APP_PRIVATE_KEY` arrive by `secret-sync`, not by hand.
- Renovate preset `github>nsheaps/renovate-config`.
- `ORG/.github/settings.yml` is the org template: it seeds an org-wide `lint` check (the repo ruleset is commented out there). Repos add their own contexts.
- Marketplace `nsheaps/ai-mktpl` (plugins in `.claude/settings.json`).

Third-party actions and their pins: `actions/checkout@v7`, `jdx/mise-action@<sha> # v5`, `actions/upload-artifact@v7`, `download-artifact@v8`, `actions/cache@v6`, `upload-pages-artifact@v5`, `deploy-pages@v5`, `actions/github-script@v9`, `peter-evans/{find-comment@v4,create-or-update-comment@v5}`, `amannn/action-semantic-pull-request@v6`. (nsheaps actions pinned by SHA; third-party by major tag; Renovate maintains both. Confirm these majors still exist before pinning.)

---

## 4. Gotchas recorded in the CLAUDE.md files

Agent sandbox / proxy (cloud sessions):
- **mise may be missing and uninstallable**: `TT` records that the agent proxy returns HTTP 403 for github.com release downloads, so mise's own binary, actionlint, shellcheck, gitleaks and osv-scanner cannot install. `mise.toml` and tasks are then written but unrun locally. Workaround in TT: run the wrapped scripts through bun (`bun run lint`, `typecheck`, `test`, `build`, `check:pins`). `mise run lint` adds actionlint/shellcheck; CI covers them.
- **GitHub-release-backed tools fail behind the proxy** (QO): kubeconform, kind, and so on. Bun and Node come from their own CDNs and work.
- **PATH ordering**: an older `~/.bun/bin` may shadow mise's Bun. Run `mise run ...` or `mise exec -- ...` so the pinned Bun reads `bun.lock` (QO).
- `mise run security` and the gate meta-tests need network for `api.osv.dev`.
- **Playwright browsers**: the CDN (`cdn.playwright.dev`, `storage.googleapis.com`) stalls in CI; copy from the `mcr.microsoft.com/playwright` image (`CE/scripts/ci/provision-playwright.sh`). Behind the agent proxy Chromium needs `--proxy-server=direct://` (`--no-proxy-server` stalls) with host names mapped to 127.0.0.1 (QO). `PLAYWRIGHT_BROWSERS_PATH`, if set, is where Playwright installs and looks.
- Docker-based suites (CardDAV references, S3, kind) need Docker; kind's control plane never becomes healthy in Claude Code web sandboxes, so it runs in CI only (QO).
- Containers are ephemeral: commit and push to the PR branch often (all three). The SessionStart hook never switches branches or pushes.
- **`prettier --write .` rewrites the whole tree**, including files other agents own: format only your own paths (`bunx prettier --write <path>`) unless you are the lead (TT, multi-agent rule: "agents own disjoint directories; only the lead edits root files").
- Features that cannot be verified in the sandbox (device, GUI, real OAuth) are documented as "unverified on device", never as working (TT `docs-travel-with-code`, `docs/known-limits.md`).

CI and repo gotchas:
- `[skip ci]` only ever appears in release-it's release commit. That is why `cd.yml` triggers on `create` (tag) rather than `push: tags`.
- Pushes made with `GITHUB_TOKEN` do not trigger workflows, hence `pages-publish.yml` uses `workflow_run`, and screenshot commits use an App token (QO).
- Required-check contexts for reusable workflows are `<ci.yml job id> / <job name>`; a rename breaks merging until `settings.yml` matches (`check-required-checks.ts` enforces it). Lint and typecheck are separate jobs.
- Org rulesets require PRs: never push to `main` (QO, TT). `CE` is the exception (docs-only to `main`), which VoxAgent should not copy.
- Fork and dependabot PRs get a read-only token: skip preview deploy and screenshot commits for them (QO "org gotcha G14").
- Do not commit screenshot metadata-only diffs; compare pixels and restore (`compare-screenshots.sh`).
- TypeScript 7 breaks typescript-eslint (TT). Exact pins everywhere (`bunfig.toml exact = true`, `check:pins`).
- `NX_DAEMON=false` in mise env: the daemon leaves stray processes in agent sandboxes.
- PR rules: draft first, only the owner un-drafts, assign `nsheaps`, keep title and body describing the whole PR after each push (CE `pr-management.md`, TT/QO `pull-requests.md`).
- Unverified claims to avoid copying: TT states nothing has run on a device; TT's own `mise` setup was never executed in its sandbox.

Observation limits of this audit: I read configs and scripts but did not run any of them. Version numbers (bun 1.4.3, node 26.13.0, vitest 5, eslint 10, typescript 6.0.3) are what the repos pin; re-verify before pinning in VoxAgent.

---

## 5. Reusing `nsheaps/agents` definitions for VoxAgent

What exists in `AG/.claude/agents/` (14 files): `orchestrator`, `project-manager`, `software-eng`, `quality-assurance`, `quality-eng`, `docs-writer`, `ops-eng`, `deep-researcher`, `designer`, `ai-eng`, `tech-lead`, `exec-assist`, `agent-human-resources`, `test-agent`. Personas live in `AG/.claude/personas/` (9: ai-agent-eng, deep-researcher, designer, docs-writer, ops-eng, orchestrator, project-manager, quality-assurance, software-eng). Rules in `AG/.claude/rules/` and the shared docs `team-structure.md`, `communication-protocol.md`, `team-rules.md` (under `AG/.claude/docs/`).

Format (frontmatter, from `software-eng.md`):
```
---
name: software-eng
description: |  (with <example> blocks)
color: green
prompt_mode: extend
base_prompt: _builtin
framework: claude-code
model: claude-opus-4-6          # 10 agents opus-4-6, 3 sonnet-4-6, 1 haiku-4-5-20251001
permission_mode: bypassPermissions
tools: [Read, Edit, Write, Bash, Grep, Glob, WebSearch, WebFetch]
---
<system-message> name, character, traits </system-message>
# Role / Responsibilities / ... ; **Persona**: .claude/personas/software-eng.md
```
Agent file = the job. Persona file = the public voice (Slack, GitHub, PRs). The split is the rule in `team-structure.md`.

Recommendation for VoxAgent (a small repo; the full 8-role team is probably too heavy):
1. **Start with the project-local pattern, not the team**: `CE/.claude/agents/{reviewer,test-writer,doc-writer}.md` are short plain markdown (no frontmatter) with a checklist keyed to project rules. Write VoxAgent's `reviewer.md` from it using the numbered architecture rules, and add `/validate` and `/screenshot-review` commands from `CE/.claude/commands/`.
2. **If you want a multi-agent team**, reuse these roles as-is, since they are project-agnostic: `software-eng` (implements, no self-assign), `quality-assurance` (tests/review), `docs-writer` (docs and spec audits), `ops-eng` (CI/CD, mise, release; maps to PRs 3-6 above), `project-manager` (task list), `orchestrator`. `deep-researcher` is useful for STT/TTS/vendor research (output to `docs/research/`). `designer` fits the docs-site and UI-screenshot work.
3. **Copy the rules with the agents** from `AG/.claude/rules/`: `teammate-abstraction`, `relay-integrity`, `trust-teammate-reports`, `research-before-broadcasting`, `no-unauthorized-shutdown`, `file-placement`. These are team-lead rules and only matter if you run a team; skip them for a single-agent setup. `file-placement` is cheap and useful alone: research to `docs/research/`, specs to `docs/specs/`, plans to `.claude/plans/`, disposable output to `.claude/tmp/`.
4. **Model frontmatter**: agents pin `claude-opus-4-6`, a few `claude-sonnet-4-6`, one `claude-haiku-4-5-20251001`. These are older than the current model lineup, so update model IDs (or omit `model` to inherit) when copying.
5. **Personas are optional** for VoxAgent. Only add them if agents will post externally (GitHub comments, Slack). If so copy the 4-section shape (Identity, Personality Traits, Communication Style, Public Voice). Note the Looney Tunes names are an `AG` convention, not a requirement.
6. **Plugins instead of copying**: `AG/.claude-plugin/marketplace.json` and `nsheaps/ai-mktpl` (referenced from `TT/.claude/settings.json` `extraKnownMarketplaces`) already deliver `mise`, `git-spice`, `fix-pr`, `common-sense`, `web-auto-approve`, `todo-plus-plus`. Enable via `enabledPlugins` rather than vendoring.
7. `ORG/agents/` has different roles (`agent-eng`, `technical-project-manager`, `ticket-updater`, `journal-writer`, `product-manager`, `incremental-improvement`) aimed at org-level tracking. Not needed per-repo. `ORG/skills/{org-repo-patterns,writing-agent-team-agents,spec-management}` are the useful ones: `writing-agent-team-agents` is the authoring guide for the format above.

Caveat: `AG` `CLAUDE.md` mentions `SendMessage`/`TaskCreate` coordination that needs the Claude Code agent-teams feature. Agent files work without it as ordinary subagents, but the communication-protocol docs then don't apply.

---

## Open decisions for VoxAgent (not answered by the repos)

1. Tag axes and platform story (is there a native or desktop shell? audio capture implies `platform:web` vs `platform:native` boundaries).
2. Licence (TT/QO split MIT SDK packages from AGPL); decides whether `license:` tags and `check-workspaces` licence rules are needed.
3. Does VoxAgent ship a server, or only a client or CLI plus docs? Decides whether any QO server, Docker or Helm pipeline is relevant (probably not).
4. Whether the org automation App is installed on the VoxAgent repo (gates PR 3, 5 and screenshot auto-commit).
5. Single `docs` site versus docs-as-app-demo: QO publishes both docs at `/` and a demo app under `/app/` and `/pr-N/app/`.
