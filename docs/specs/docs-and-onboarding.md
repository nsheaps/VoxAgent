# Spec: docs and onboarding

- Status: draft
- Area: `VA-DOCS` ([feature doc](../product/features/docs-and-onboarding.md), [matrix](../product/feature-matrix.md#docs-docs-and-onboarding))
- Related decisions: [0005 UI and docs frameworks](../decisions/0005-ui-and-docs-frameworks.md) (UI framework `accepted`: Svelte 5; docs site `proposed`)
- Existing code: the docs site in `apps/docs` ([reference page](../reference/apps/docs.md))
- Depends on: [deployment](deployment-and-service.md) (self-test, egress allow-lists), [agent harness and tools](agent-harness-and-tools.md) (setup, OpenAPI, MCP tools), [meeting join](meeting-join-and-platforms.md) (platform capabilities, failure reasons), [voice pipeline](voice-pipeline.md) (timing settings), [analytics, metrics and privacy](analytics-metrics-privacy.md) (event catalogue, data-flow view) specs
- Owner questions this spec depends on: Q-6, Q-10, Q-15, Q-31, Q-34, Q-35, Q-36, Q-37 (see [Assumptions](#10-assumptions-on-open-questions))

How a new user gets from install to an agent in a call, and how anyone finds answers when something breaks: the first-run wizard, the doctor, the user guides (quickstarts, platforms, deployment, troubleshooting, privacy, platform terms, timing), the references generated from source, and the published site.

## 1. Scope

In scope: the wizard's steps and state, the doctor's checks, report and export, the content and structure of each user guide, which docs are generated from source and how drift is caught, how guide examples are tested, and the publishing requirements for the site.

Out of scope: the self-test itself (deployment spec §3.3), harness setup mechanics (`VA-AGENT-07`, agent harness spec), the event catalogue and data-flow view (analytics spec), and the site's build tooling, which already exists (`apps/docs`).

## 2. Principles

1. **Generate what code knows.** Anything the code defines (API, MCP tools, platform capabilities, events, metrics, settings, failure reasons, egress allow-lists) is published from that definition, never retyped. CI fails when the published text and the code disagree.
2. **Every failure has a page.** Each failure reason, doctor check and self-test stage links to a troubleshooting entry, and the link is checked.
3. **Honest status.** Every guide says when it was last tested and against which version. Features that could not be verified are marked `unverified`, never described as working ([docs rule](../../.claude/rules/docs-travel-with-code.md)).
4. **Content-free diagnostics.** Doctor output and anything a user is asked to attach to a bug report contains no meeting content, names, meeting links or secrets.

## 3. Architecture

### 3.1 First run

```mermaid
flowchart TD
  start(["First launch: setup.completedAt unset"]) --> h["1 Harness: voxagent setup"]
  h --> v["2 Voice: hearing source, STT and TTS providers"]
  v --> p["3 OS permissions (native macOS and Linux only)"]
  p --> a["4 Analytics: required choice, on preselected"]
  a --> t["5 Self-test: POST /v1/selftest"]
  t -->|"every stage pass or skipped"| done(["Done: setup.completedAt set"])
  t -->|"a stage fails"| miss["Missing list: each failure with its fix and troubleshooting link"]
  miss -->|"fix, then retry"| t
  miss -->|"finish anyway"| done
  h -. "skip" .-> v
  v -. "skip" .-> p
  p -. "skip" .-> a
  done -.->|"Settings: Run setup again"| h
```

### 3.2 Docs generation

```mermaid
flowchart LR
  subgraph Src["Sources of truth (code)"]
    oas["OpenAPI document and MCP tool schemas"]
    caps["PlatformCapabilities and known limits per adapter"]
    evs["Event catalogue schema and metrics registry"]
    allow["Egress allow-lists per configuration"]
    reg["Troubleshooting registry: reason codes, doctor checks, self-test stages"]
    set["Settings schema with guidance"]
  end
  gen["mise run docs:generate"]
  Src --> gen
  gen --> gdocs[("Generated Markdown in docs/ (committed)")]
  hand[("Hand-written guides in docs/")] --> site
  gdocs --> site["apps/docs: sync, astro build, link check"]
  site --> pages["GitHub Pages"]
  gen -. "CI: regenerate and diff, fail on drift" .-> ci{{"lint"}}
  hand -. "docs-test blocks run per target" .-> ci2{{"docs:test"}}
```

Generated files are committed so they render on GitHub and in review. Hand-written prose and generated tables can share a page: generated parts sit between `<!-- generated:start <name> -->` and `<!-- generated:end <name> -->` markers, and the generator replaces only what is between them.

## 4. Contracts

### 4.1 Setup wizard state (`VA-DOCS-01`)

```ts
type SetupStep = 'harness' | 'voice' | 'permissions' | 'analytics' | 'selftest';

// GET /v1/setup and PUT /v1/setup (operator only)
interface SetupState {
  completedAt?: string; // ISO 8601; unset means the UI opens the wizard
  steps: Record<
    SetupStep,
    { status: 'pending' | 'done' | 'skipped' | 'not_applicable'; at?: string }
  >;
  lastSelftestId?: string; // deployment spec §3.3
}
```

The state lives in the service (deployment spec §2, "the service owns all state"), so the desktop window and the web UI show the same wizard progress. `permissions` is `not_applicable` on the container and Kubernetes targets.

### 4.2 Doctor report (`VA-DOCS-02`)

```ts
type DoctorCategory =
  | 'service' // running, version compatibility (deployment spec §3.2), data schema
  | 'storage' // data directory writable, free space
  | 'harness' // per agent: installed, MCP entry present, agent token valid, test tool call
  | 'provider' // per configured STT and TTS provider: reachable, key accepted, model present
  | 'os_permission' // per permission the native app needs (spike S2)
  | 'platform' // per platform used by an agent: reachable, account profile signed in
  | 'analytics' // destination reachable when set
  | 'security'; // operator token file mode, non-loopback listen without API keys, master key location (v1)

interface DoctorCheck {
  id: string; // stable, e.g. 'harness.mcp_entry'; append-only list
  category: DoctorCategory;
  target?: string; // provider id, platform id, permission name or agent ref
  result: 'pass' | 'fail' | 'skip';
  reason?: string; // a code; required for fail and skip (e.g. 'zero_egress', 'not_configured')
  fix?: string; // one or two sentences; required for fail
  docs: string; // troubleshooting path and anchor, e.g. 'guide/troubleshooting/harness#check-harness-mcp_entry'
  durationMs: number;
}

// GET /v1/doctor?selftest=true|false (operator only); `voxagent doctor [--selftest] [--json] [--export <file>]`
interface DoctorReport {
  schemaVersion: 1;
  generatedAt: string;
  service?: { version: string; target: 'macos' | 'linux' | 'container' | 'kubernetes' }; // absent when unreachable
  egressMode: 'normal' | 'zero' | 'unknown';
  checks: DoctorCheck[];
  selftest?: SelfTestResult; // deployment spec §3.3, when requested
}
```

The export form (`--export`, or "Download report" in the UI) replaces every agent id with `agent-1`, `agent-2` and so on, provider ids of custom endpoints with `custom-1` and so on, and the user's home directory in paths with `~`. Built-in provider kinds and platform ids are kept, since they are needed to diagnose.

### 4.3 Troubleshooting registry (`VA-DOCS-07`)

```ts
interface TroubleshootingEntry {
  kind: 'reason' | 'check' | 'selftest_stage' | 'provider_error';
  code: string; // SessionReason code, DoctorCheck id, self-test stage name or ProviderErrorCode
  page: string; // docs path without extension, e.g. 'guide/troubleshooting/joining'
  anchor: string; // `${kind}-${code}` with dots replaced by dashes
  userMessage: string; // the short message the UI shows next to the link
}
```

One registry in code lists an entry for every code of each kind. The UI builds help links as `docs.baseUrl + page + '#' + anchor`. The generator writes a hidden index page that links every entry, so the site's existing link checker (which fails on an unresolved `#fragment`) proves each anchor exists.

### 4.4 Guide pages

All user guides live under `docs/guide/` (a new top-level folder, so the site sidebar gets a "guide" group without config changes). Every guide starts with:

```markdown
# <Title>

- Status: draft | tested | unverified
- Tested with: VoxAgent <version>, <YYYY-MM-DD> (omitted while draft)
- Applies to: <targets, harnesses or platforms>
```

| Page                                       | Requirement | Generated parts                                |
| :----------------------------------------- | :---------- | :--------------------------------------------- |
| `guide/quickstart/<harness>.md`            | DOCS-03     | none                                           |
| `guide/platforms.md`                       | DOCS-04     | capability matrix, known limits                |
| `guide/deploy/<target>.md`                 | DOCS-05     | settings and environment variables             |
| `reference/api/http.md`                    | DOCS-06     | whole page from the OpenAPI document           |
| `reference/api/mcp-tools.md`               | DOCS-06     | whole page from the MCP tool schemas           |
| `reference/analytics-events.md`            | DOCS-06     | whole page (analytics spec `VA-OBS-04.AC2`)    |
| `reference/metrics.md`                     | DOCS-06     | whole page (analytics spec `VA-OBS-05.AC2`)    |
| `guide/troubleshooting/<symptom>.md`       | DOCS-07     | entry headings and anchors from §4.3           |
| `guide/known-limits.md`                    | DOCS-07     | none                                           |
| `guide/privacy.md`                         | DOCS-08     | connections per configuration from allow-lists |
| `guide/platform-terms.md`                  | DOCS-09     | one heading per platform adapter               |
| `guide/timing.md` (v1)                     | DOCS-10     | settings table from the settings schema        |
| `guide/troubleshooting/_index` (generated) | DOCS-07     | whole page: links to every registry entry      |

### 4.5 Tested examples

A shell block preceded by `<!-- docs-test: <suite> -->` is an example CI runs. `mise run docs:test <suite>` extracts the tagged blocks of the pages for that suite in page order and runs them in a clean environment for the target (a fresh container, a macOS runner, a kind cluster in v1). Untagged blocks are illustrative. Placeholders use `${VAR}` and come from the suite's fixture environment, never real secrets.

## 5. Settings

| Key                      | Default                               | Values and requirement                                                |
| :----------------------- | :------------------------------------ | :-------------------------------------------------------------------- |
| `docs.baseUrl`           | `https://nsheaps.github.io/VoxAgent/` | URL the UI and doctor use for help links; a self-hosted mirror (Q-34) |
| `setup.openOnFirstRun`   | `true`                                | Whether the UI opens the wizard while `completedAt` is unset          |
| `doctor.includeSelftest` | `false`                               | Default for `selftest` in the doctor (DOCS-02)                        |

Wizard progress (`SetupState`) is service state, not a setting; it is reset by "Run setup again".

## 6. Requirements: MVP

### VA-DOCS-01 First-run setup wizard (MVP)

- **AC1** While `setup.completedAt` is unset and `setup.openOnFirstRun` is true, the first UI to connect (desktop window or web UI) opens the wizard; headless targets use the web UI.
- **AC2** The steps run in the order of §3.1. Each step except analytics can be skipped (the analytics step is required, analytics spec §2.1.1), and each can be revisited from the wizard or from Settings ("Run setup again"); progress is kept in `SetupState`, so closing the UI mid-wizard and reopening resumes at the same step.
- **AC3** The harness step runs the same code as `voxagent setup <harness>` (`VA-AGENT-07`), including its preview and confirmation; it lists the harnesses supported in this release and the `generic` option (`VA-AGENT-05`).
- **AC4** The voice step chooses the hearing source and the STT and TTS providers (voice spec §7); provider keys are entered as secrets and never shown again (`VA-AGENT-18`).
- **AC5** On macOS the permissions step lists each permission the native app needs with its current state and a button that opens the matching System Settings pane; the state refreshes when the window regains focus. Which permissions apply depends on spike S2. On Linux it reports the tray host state (`VA-DEPLOY-05.AC3`). It is `not_applicable` elsewhere.
- **AC6** The analytics step follows the analytics spec §2.1.1 (`VA-OBS-01.AC6`): "Turn on usage analytics" preselected and "Keep it off", no Skip, plain text on what is sent, what is never sent and where it goes (the intake of `VA-OBS-02`, or "no intake in this build"), links to the event catalogue and the privacy policy; when the environment, config, `DO_NOT_TRACK` or egress mode already decides the value, it is shown read-only with its source.
- **AC7** The last step runs the self-test. The wizard ends either with every stage `pass` or `skipped`, or with a list of each failed stage, its fix and its troubleshooting link (§4.3); the user may retry or finish anyway, and a finished-with-failures wizard says so in Settings until the self-test passes.
- **AC8** On success the wizard offers "Join a meeting now" (a meeting link field) and links the quickstart for the chosen harness.
- **AC9** Usability testing before each minor release measures the time from first launch to a passing self-test on a clean machine with local providers; the target is a median under 10 minutes (Q-36). Results are recorded in the release notes, not in analytics.

### VA-DOCS-02 Doctor (MVP)

- **AC1** `voxagent doctor` and a Doctor page in the UI produce a `DoctorReport` (§4.2) with every check that applies to the target and the configured agents, providers and platforms.
- **AC2** Each check reports `pass`, `fail` or `skip`; `fail` carries a `fix` and every check carries a `docs` link that resolves (§4.3 index).
- **AC3** When the service is unreachable, the CLI still runs: `service.running` fails with a fix that names the start command for the target, and checks that need the service are `skip` with reason `service_unreachable`.
- **AC4** With `--selftest` (or `doctor.includeSelftest`), the report includes a fresh self-test; otherwise it includes the latest one if it exists (`VA-DEPLOY-12.AC3`).
- **AC5** In zero-egress mode checks that would make remote calls are `skip` with reason `zero_egress`, and the doctor makes no connection outside localhost (egress harness).
- **AC6** The CLI exits `0` when nothing failed, `1` when a check failed and `2` when the service was unreachable; `--json` prints the report as JSON.
- **AC7** `--export` and "Download report" apply the redaction in §4.2. A seeded-content test (names, meeting links, transcript phrases, secrets and custom provider URLs seeded into a scripted call) finds none of them in the exported report.
- **AC8** The doctor covers at least: service running and version compatibility, data schema, storage writable, browser runtime, each agent's harness checks (`VA-AGENT-06.AC2`), each configured provider, each OS permission (`VA-DEPLOY-04.AC4`), tray host on Linux, each platform's reachability and account profile, analytics destination, operator token file mode, and a non-loopback listen address without API keys.
- **AC9** The bug report template in the repository asks for the exported doctor report.

### VA-DOCS-03 Quickstart per harness (MVP)

- **AC1** There is one quickstart page per harness supported in the release: Claude Code, OpenCode, Codex and Hermes in the MVP (`VA-AGENT-01` to `04`, Q-6), plus one for "any MCP client or HTTP agent" (`VA-AGENT-05`). A harness's page ships with that harness; Claude Code's comes first.
- **AC2** Each page has the sections: Before you start, Install, Connect (`voxagent setup`), First call, Recommended permission settings, What your model provider receives, Undo (`voxagent setup --undo`).
- **AC3** "First call" uses the local test meeting first (self-test `test_meeting`), then a real meeting link.
- **AC4** "Recommended permission settings" lists that harness's settings for the standing instruction and its own tools (agent harness spec §8 item 5) and states that VoxAgent cannot enforce what the harness does with its own tools in attached mode (decision 0009).
- **AC5** "What your model provider receives" says plainly that the harness's model provider receives what the agent hears and reads in the meeting (`VA-AGENT-16`) and links the privacy page.
- **AC6** Install and Connect steps are tagged examples (§4.5) and run in CI per harness; steps that need harness credentials run only when credentials exist and emit `::warning::` otherwise.
- **AC7** Before each release a person follows each quickstart on a clean machine and updates its `Tested with` line; a page whose line is older than the previous minor release produces a `::warning::` in the release job.

### VA-DOCS-04 Platform guide and capability matrix (MVP)

- **AC1** `guide/platforms.md` has a capability matrix with one row per platform adapter (excluding `test`) and one column per field of `PlatformCapabilities`, plus "speak" and "hear"; the matrix is generated from the adapters' declared capabilities.
- **AC2** Each platform has a known-limits list, also generated from data kept with the adapter, and a link to its terms section (`VA-DOCS-09`).
- **AC3** Platforms on the roadmap but not shipped in the release are listed separately as planned, with no capability claims.
- **AC4** CI regenerates the matrix and fails on any difference from the committed page.

### VA-DOCS-05 Deployment guide per target (MVP)

- **AC1** There is one guide per MVP target: macOS, Linux, container, Docker Compose (Kubernetes in v1 with `VA-DEPLOY-03`).
- **AC2** Each guide has the sections: Requirements, Install, First start, Configuration, Upgrade, Backup, Uninstall. In the MVP, Backup describes stopping the service and copying the config and data directories (deployment spec §3.1); `voxagentd backup` replaces it in v1 (`VA-DEPLOY-14`).
- **AC3** The macOS and Linux guides say when the service starts: at login on macOS (agent mode, by the app or `brew services start voxagent`), with the opt-in daemon mode at boot from v1 and what it lacks (deployment spec §3.4, `VA-DEPLOY-19.AC10`); at login on Linux with an optional `voxagentd enable-boot` for boot (Q-15).
- **AC4** Install, upgrade and uninstall steps are tagged examples and run in CI on their target (container and Compose in Linux jobs, macOS on a macOS runner); an untagged install, upgrade or uninstall block fails a lint check.
- **AC5** The configuration section's table of settings and `VOXAGENT_<SECTION>_<KEY>` variables is generated from the settings schema; secret settings are marked.
- **AC6** The Linux guide sends headless servers to the container guide (`VA-DEPLOY-05.AC4`); exposing the web UI beyond localhost links to a reverse-proxy example with TLS (`VA-DEPLOY-08.AC3`).
- **AC7** Every guide for an unattended install (container, Docker Compose, Kubernetes, and the native service started without the desktop app) has, before its first install command, a callout naming `VOXAGENT_ANALYTICS_ENABLED`, what is sent and where, and how to turn it off; every install block is marked `<!-- install-example: unattended -->` or `<!-- install-example: none (<reason>) -->` and passes `docs:check:analytics-optout` (analytics spec §2.1.5, §2.1.6, `VA-OBS-01.AC10`).

### VA-DOCS-06 API and MCP tool reference generated from source (MVP)

- **AC1** `reference/api/http.md` is generated from `GET /v1/openapi.json` (`VA-AGENT-09`) and `reference/api/mcp-tools.md` from the MCP tool schemas (`VA-AGENT-08.AC5`); each operation and tool has its inputs, outputs, errors, required scope and one example.
- **AC2** Examples are produced by running each operation against the test platform during generation, with ids and timestamps replaced by stable placeholders, so they are real responses.
- **AC3** `mise run lint` regenerates every generated page (§4.4) and fails on any difference, naming the page and the source.
- **AC4** The analytics event and metrics references are generated the same way (analytics spec `VA-OBS-04.AC2`, `VA-OBS-05.AC2`).

### VA-DOCS-07 Troubleshooting and known rough edges (MVP)

- **AC1** Every `SessionReason` code (meeting join spec §4.3), doctor check id, self-test stage and `ProviderErrorCode` has a registry entry (§4.3); a unit test fails when a code has none.
- **AC2** Troubleshooting pages are grouped by symptom (for example joining, hearing, speaking, harness, providers, service); each entry has: what you see, likely causes, how to check (a doctor command where one exists), how to fix.
- **AC3** The generated index (§4.3) links every entry, so the site build fails if an anchor is missing.
- **AC4** Every failure the UI shows (session ended, self-test stage, doctor check, provider error) displays the entry's `userMessage` and a "Help" link to it.
- **AC5** `guide/known-limits.md` lists each known limitation with: what is affected, a workaround if any, and the tracking issue; a limitation is removed only by the PR that fixes it.
- **AC6** Features marked `unverified` anywhere in the guides appear in known limits.

### VA-DOCS-08 Privacy page (MVP)

- **AC1** `guide/privacy.md` has one section per configuration profile: everything local with analytics off; local voice with a remote harness model; remote STT or TTS; analytics with a destination; update checks on (v1); zero egress (v1).
- **AC2** Each section lists every party data goes to, using the roles of the data-flow view (`DataFlow.parties[].role`, analytics spec §5): what it receives and whether VoxAgent can know where it ends up (the harness's model provider is `known: false`).
- **AC3** The connection list of each profile is generated from the same allow-lists the egress tests use (`VA-DEPLOY-15.AC4`); CI fails when they differ.
- **AC4** A test builds `DataFlow` for each profile's sample configuration and checks its set of party roles equals the page's for that profile (`VA-PRIV-03`).
- **AC5** The page states what zero egress means exactly: the service connects only to the meeting platform and, outside VoxAgent's control, the harness reaches its own model provider (`VA-DEPLOY-15.AC3`).
- **AC6** A recording-consent section explains disclosure (`VA-PRIV-01`), recording announcements (`VA-PRIV-02`, v1), and that consent law varies by jurisdiction, with links to primary sources; it is marked "not legal advice" (Q-35).
- **AC7** The in-app privacy view links this page.

### VA-DOCS-09 Platform terms and account risk (MVP)

- **AC1** `guide/platform-terms.md` has one section per shipped platform adapter; a generated heading list makes CI fail when an adapter has no section.
- **AC2** Each section gives: links to the platform's terms that cover automated or bot participants, the account-risk facts known to the project (for example sign-in challenges, `account_challenged`), recommendations (a dedicated account per agent, disclosure on), and a "Last reviewed" date.
- **AC3** The page states facts and links only and is marked "not legal advice" (Q-35).
- **AC4** A section whose "Last reviewed" date is older than 180 days produces a `::warning::` in the release job.

### VA-DOCS-11 Published docs site (MVP)

- **AC1** The site is built from `docs/` in CI on every PR and push (`docs` job, existing).
- **AC2** The built-site link check (internal links, assets and `#fragments`) passes; it already runs offline in `mise run docs:build`.
- **AC3** Every push to `main` publishes the site to GitHub Pages (`deploy-docs` job, existing; Pages is enabled, Q-1 answered).
- **AC4** `docs.baseUrl` defaults to the published site's URL, and the troubleshooting anchors there match the registry of the same version.
- **AC5** The site documents `main`. Until releases exist, pages about behaviour not yet built carry `Status: draft` (Q-37).

## 7. Requirements: v1

### VA-DOCS-10 Timing tuning playbook (v1)

- **AC1** `guide/timing.md` covers every setting of the voice spec §5 whose requirement is `VA-VOICE-11` to `VA-VOICE-17`, plus `VA-VOICE-23`: key, default, range, whether the agent may change it, and the requirement.
- **AC2** That table is generated from the settings schema; each setting also has hand-written guidance kept next to its schema entry (what it does, symptoms of a bad value, when to change it). CI fails when a covered setting has no guidance.
- **AC3** The page explains how the latency budget (voice spec §8) relates to the turn settings and links the latency metrics.
- **AC4** Recipes for common situations (a fast-talking group, a noisy room, a quiet one-to-one) list the settings to change, each verified with the turn-taking simulator (voice spec §10).

The v1 additions to MVP requirements are the Kubernetes deployment guide (`VA-DOCS-05.AC1`) and the `voxagentd backup` section (`VA-DOCS-05.AC2`).

## 8. Verification

- **Generated-docs drift check** (`lint`): regenerate every page in §4.4 and diff; covers `VA-DOCS-04.AC4`, `06.AC3`, `08.AC3`, `09.AC1`, `05.AC5` and `10.AC2`.
- **Docs example suites** (`docs:test`, per target and harness): tagged blocks (§4.5) run in clean environments; covers `VA-DOCS-03.AC6` and `05.AC4`.
- **Registry completeness test** (unit): every code of each kind has a troubleshooting entry; covers `VA-DOCS-07.AC1`.
- **Built-site link check** (`docs:build`, existing): includes the generated troubleshooting index; covers `VA-DOCS-02.AC2`, `07.AC3`, `11.AC2`.
- **Wizard end-to-end test** (Playwright against the web UI and a service with the test platform and local providers): every step, skip and revisit, resume after closing the UI, both endings of AC7, and the required analytics step (`VA-OBS-01.AC6`).
- **Doctor tests**: fault injection for each check (stop the service, revoke a token, remove an MCP entry, break a provider key, offline platform), the zero-egress run inside the egress harness, exit codes, and the seeded-content scan of the export.
- **Privacy page consistency test**: `VA-DOCS-08.AC4`.
- **Release checks**: the manual quickstart walk-through (`VA-DOCS-03.AC7`), the usability measurement (`VA-DOCS-01.AC9`), and the staleness warnings (`VA-DOCS-03.AC7`, `09.AC4`).
- Requirement-to-test traceability: each test names the AC it covers (`VA-DOCS-02.AC7`).

## 9. Non-goals

- Translations of the docs.
- Video tutorials.
- A hosted support channel or forum run by the project.

## 10. Assumptions on open questions

| Q    | Assumption in this spec                                                                                                                                                                                                                                                             |
| :--- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Q-6  | Answered: Claude Code first; OpenCode, Codex and Hermes are also MVP, so all four get MVP quickstarts, plus the generic MCP or HTTP client.                                                                                                                                         |
| Q-10 | Answered: the wizard's analytics step names the intake events go to (VoxAgent's by default, or the operator's) and satisfies the first-export notice (analytics spec §3.4.6). Q-11 refined 2026-11-29: the step is a required choice with "on" preselected (analytics spec §2.1.1). |
| Q-15 | Answered. Deployment guides describe login start on macOS (daemon mode at boot from v1) and login start (optional boot with lingering) on Linux.                                                                                                                                    |
| Q-31 | Real-platform walk-throughs of the quickstarts use the owner's or a tester's own accounts until project test accounts exist.                                                                                                                                                        |
| Q-34 | The service does not bundle the docs; help links go to `docs.baseUrl`, which an air-gapped operator can point at their own mirror of the built site.                                                                                                                                |
| Q-35 | The privacy page's consent section and the platform terms page are written by the project from primary sources, marked "not legal advice", with no legal review.                                                                                                                    |
| Q-36 | Target: median under 10 minutes from first launch to a passing self-test with local providers.                                                                                                                                                                                      |
| Q-37 | One unversioned site built from `main`; pages about unbuilt behaviour are marked draft.                                                                                                                                                                                             |

## 11. Traceability

| ID         | Tier | Sections           |
| :--------- | :--- | :----------------- |
| VA-DOCS-01 | MVP  | §3.1, §4.1, §5, §6 |
| VA-DOCS-02 | MVP  | §4.2, §5, §6       |
| VA-DOCS-03 | MVP  | §4.4, §4.5, §6, §7 |
| VA-DOCS-04 | MVP  | §3.2, §4.4, §6     |
| VA-DOCS-05 | MVP  | §4.4, §4.5, §6, §7 |
| VA-DOCS-06 | MVP  | §3.2, §4.4, §6     |
| VA-DOCS-07 | MVP  | §4.3, §4.4, §6     |
| VA-DOCS-08 | MVP  | §4.4, §6           |
| VA-DOCS-09 | MVP  | §4.4, §6           |
| VA-DOCS-10 | v1   | §4.4, §7           |
| VA-DOCS-11 | MVP  | §3.2, §5, §6       |
