# 0005 — UI and docs frameworks

- Status: accepted (UI framework: Svelte 5, owner answer to Q-19 on 2026-11-28); the docs-site part stays proposed
- Type: decision
- Date: 2026-11-28 (amended 2026-11-28 with the owner's answer to Q-19)
- Owner review requested: yes (non-blocking, docs-site part only)
- Owner answer: [Q-19](questions/Q-19-react-or-svelte.md), 2026-11-28

## Context

From the stack research ([stack options §3](../research/stack-options.md#3-web-ui-framework-and-docs-site)). The research recommended Vite + React 19 with Svelte 5 or Solid 2 as the runner-up, and asked the owner which one to use ([Q-19](questions/Q-19-react-or-svelte.md)). After a React and Svelte comparison, the owner answered on 2026-11-28, verbatim:

> Svelte then

None of the spikes S1 to S5 in the stack research tests the UI framework, so the owner's answer settles the UI part. The docs-site part (Astro Starlight) has had no owner answer and stays proposed.

## Options considered

1. **Vite + React 19** (the research default). Largest ecosystem, ready-made voice and RTC component kits (`@livekit/components-react`, `@pipecat-ai/client-react`), the same framework as the sibling repos (qontacts, cept). Largest runtime of the candidates.
2. **Vite + Svelte 5 with runes (chosen by the owner).** Compiled components with no virtual DOM, so a small bundle and little runtime work; less boilerplate.
3. **Vite + Solid 2.** Fine-grained reactivity and a small bundle; the smallest ecosystem of the three.

## Decision

### UI framework (accepted)

- **Svelte 5 with runes, TypeScript strict, built by Vite.** One shared `packages/ui` (`scope:client`, `platform:web`, as in [decision 0002](0002-nx-tag-taxonomy.md) and [decision 0015](0015-workspace-map.md)) holds every screen. `apps/web` (`scope:client`, `platform:web`) is the Vite build of it. `voxagentd` serves that build at `/`, and the Tauri 2 window of [decision 0003](0003-service-and-desktop-shell.md) loads the same build from the service it is connected to, local or remote.
- **Why Svelte:**
  - compiled output and a small bundle suit the tray popup, which opens often and must appear at once, and the live transcript, which streams many small updates; Svelte updates the changed nodes directly, with no virtual DOM diff;
  - less boilerplate: runes (`$state`, `$derived`, `$effect`) replace hooks and memoisation, and reactive stores can live in plain `.svelte.ts` modules.
- **Trade-offs we accept:**
  - a smaller ecosystem: there is no Svelte package for LiveKit or Pipecat components (npm returns 404 for `@livekit/components-svelte` and `@pipecat-ai/client-svelte` on 2026-11-28). This matters little here, because media runs in the bot worker ([decision 0013](0013-media-plane-in-bot-worker.md)); if the UI ever needs media, the framework-free `livekit-client` and `@pipecat-ai/client-js` work from Svelte;
  - fewer ready-made accessible components (see the accessibility strategy below);
  - fewer potential contributors than React, and no code reuse from `@qontacts/ui` or cept's React components.

### Follow-through (specified here, built by the first UI code PRs)

Versions and peer ranges below come from the npm registry on 2026-11-28. A claim marked **(unverified)** was not confirmed from a primary source.

**SPA, not SvelteKit (assumption A-1).** A plain Vite + Svelte single-page app with a small client-side router. Reasons: the service is the only server and serves static files; there is no server-side rendering; Tauri supports SvelteKit only as a static build with SSR off ("Tauri doesn't support server-based solutions", [Tauri SvelteKit guide](https://v2.tauri.app/start/frontend/sveltekit/)), so SvelteKit would add a framework whose server half we would switch off. SvelteKit 3.4.1 is compatible with our pins (peers `typescript ^6.0.0`, `vite ^8.0.12`), so this is a choice, not a constraint; revisit it only if a verified need for SvelteKit's routing or prerendering appears. The router is either a small in-house one (as `@qontacts/web` does) or `svelte-spa-router` 5.1.1 (peer `svelte ^5.0.0`, hash routing); the first UI PR picks one and records it. Hash routing works under any base path, which helps when a remote backend serves the UI under a prefix.

**Sharing between web and desktop.** `packages/ui` exports the app root and its screens; `apps/web` mounts it and owns `index.html`, the Vite config and the build output. The main desktop window loads `apps/web`'s build from the connected service, local or remote, so the screens a backend serves always match that backend's version. `apps/desktop` imports `packages/ui` (the [module map](../architecture/module-map.md) edge `apps/desktop → packages/ui`) only for the screens it must show before or without a backend: the tray popup, the backend list and the "cannot reach the service" screen. Those are bundled into the Tauri app with the same Svelte components and tokens, so web and desktop look the same. The UI talks to the service only through `packages/api-client`; anything native (tray, notifications, autostart) stays in `apps/desktop` and reaches the UI through the service API or a small bridge interface that `packages/ui` defines and `apps/desktop` implements. `packages/ui` never imports `@tauri-apps/*` (the `platform:web` lint ban of decision 0002).

**Accessibility strategy.** Native HTML elements first (`<button>`, `<dialog>`, `<details>`, form controls, `<output>` and an `aria-live` region for the transcript), because they bring keyboard and screen-reader behaviour for free. For composite widgets (menus, comboboxes, tabs, tooltips, toasts) use one headless library rather than hand-rolled ARIA. Candidates:

| Candidate                    | Version, peer                                        | Verified from primary source                                                                                                                                                                                                                                                 |
| :--------------------------- | :--------------------------------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Bits UI                      | `bits-ui` 2.22.0, peer `svelte ^5.33.0`; MIT         | Its docs call it a "headless component library for Svelte" with WAI-ARIA compliance, keyboard navigation, focus management and screen-reader support ([Bits UI](https://bits-ui.com/docs/introduction)). Fit for our screens **(unverified until a spike)**.                 |
| Melt (next-gen Melt UI)      | `melt` 0.44.0, peer `svelte ^5.30.1`; MIT            | The npm package describes itself as "the next generation of Melt UI, built for Svelte 5". Pre-1.0; accessibility claims **(unverified)**. The older `@melt-ui/svelte` 0.86.6 was last published 2025-03-28.                                                                  |
| Zag.js with `@zag-js/svelte` | `@zag-js/svelte` 1.49.0, peer `svelte >=5.29.0`; MIT | Zag's docs say it handles keyboard interaction, focus management and ARIA roles, built on statecharts ([Zag](https://zagjs.com/overview/introduction)); the intro names React, Solid and Vue, and the Svelte adapter exists on npm. Svelte adapter quality **(unverified)**. |

Recommended default: native elements first, Bits UI for composite widgets, Zag.js as the fallback for any widget Bits UI lacks. The first UI PR confirms this with one composite widget (the approval dialog or the session menu) passing the axe checks below, and records the result here.

**Tests.**

- Component tests: Vitest (already pinned, 5.1.2) with `@testing-library/svelte` 5.4.2 (peers `svelte ^5`, `vitest *`, `vite *`), set up with `svelte()` from `@sveltejs/vite-plugin-svelte` and `svelteTesting()` from `@testing-library/svelte/vite`, in a jsdom environment ([Svelte Testing Library setup](https://testing-library.com/docs/svelte-testing-library/setup)). `vitest-browser-svelte` 3.1.0 (peer `vitest ^4 || ^5`) is the option if jsdom is not enough. Tests sit next to the source as `*.test.ts` in the `unit` project.
- End to end and screenshots: Playwright against `voxagentd` serving the real build; docs screenshots come from this suite only ([docs travel with code](../../.claude/rules/docs-travel-with-code.md)).
- Accessibility: axe-core 4.14.1 on every component test and every Playwright page (`@axe-core/playwright` 4.14.1). Both are MPL-2.0 and used only as dev dependencies, which is compatible with GPL-3.0.

**Lint, format and typecheck.** All peer ranges match our pins:

- `eslint-plugin-svelte` 3.24.1: peer `eslint ^8.57.1 || ^9 || ^10` (we pin 10.16.0), with `svelte-eslint-parser` 1.13.0 and `typescript-eslint`'s parser for `<script lang="ts">`. The flat config covers `**/*.svelte`, `**/*.svelte.ts` and `**/*.svelte.js`, with `extraFileExtensions: ['.svelte']` and `projectService: true` ([user guide](https://sveltejs.github.io/eslint-plugin-svelte/user-guide/)). That `@nx/enforce-module-boundaries` and the platform-import ban see imports inside `.svelte` files is **(unverified)**: the first UI PR adds a `.svelte` boundary fixture to `tools/boundary-fixtures/` and proves the gate fails on it ([validation first](../../.claude/rules/validation-first.md)).
- `prettier-plugin-svelte` 4.2.0: peer `prettier ^3.0.0` (we pin 3.10.1) and `svelte ^5.0.0`; configured with `plugins: ['prettier-plugin-svelte']` and an override setting `parser: 'svelte'` for `*.svelte` ([README](https://github.com/sveltejs/prettier-plugin-svelte)).
- `svelte-check` 4.7.8: peer `typescript ^5.0.0 || ^6.0.0` (we pin 6.0.3), through `svelte2tsx` 0.7.63 (peer `typescript ... || ^6.0.0`). `tsc --noEmit` does not read `.svelte` files, so the `typecheck` target of `packages/ui` and `apps/web` runs `svelte-check` as well.
- `@sveltejs/vite-plugin-svelte` 7.3.2: peers `vite ^8.0.0` and `svelte ^5.46.4`, matching the Vite 8 of the stack research. Svelte itself is 5.59.2 (MIT).

**Nx tags.** No change to decision 0002: `packages/ui` and `apps/web` are `scope:client`, `platform:web`; a `.svelte` file is subject to the same rules as a `.ts` file once the boundary fixture above proves it.

### Docs site (proposed)

Astro Starlight with Playwright screenshots captured in CI; runner-up Fumadocs. Astro can render Svelte islands with its Svelte integration if a docs page ever needs a live UI component **(unverified for Astro 7)**.

## Consequences

- One UI build for the browser and the desktop window; the tray popup and the transcript start from a small bundle.
- The first UI code PR adds, in one go: `packages/ui` and `apps/web` with their tags, reference pages and `CLAUDE.md` rows; the Svelte lint, format and typecheck tooling above; the `.svelte` boundary fixture; component tests with axe. It records the router choice and the headless-library result in this record.
- Code, examples and patterns from the React-based sibling repos (qontacts, cept) do not carry over to the UI; their tooling patterns (Vitest projects, Playwright screenshots, Nx tags) still do.
- Contributors need Svelte 5 runes knowledge; the docs' developer section should link the Svelte tutorial when the UI lands.
