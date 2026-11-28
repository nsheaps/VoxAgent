# 0002 — Nx tag taxonomy and module-boundary gates

- Status: proposed
- Type: decision
- Date: 2026-11-28
- Owner review requested: yes (non-blocking; see [open questions](OPEN-QUESTIONS.md))

## Context

The pattern kit ([monorepo-patterns](../research/monorepo-patterns.md), "Open decisions" 1) leaves the tag axes open. VoxAgent needs a service that owns sessions, a thin UI client, a native desktop shell, and shared code that must stay free of platform modules. Boundaries that are only prose rot, so they are enforced by lint and proven by fixtures.

## Options considered

1. No tags; rely on review. Rejected: nothing fails when a rule is broken.
2. `scope:` only. Rejected: cannot express "shared code never touches the filesystem or a desktop shell".
3. `scope:` plus `platform:` (chosen), as in time-tracker and qontacts. A `license:` axis is dropped because the repository is GPL-3.0-only throughout.

## Decision

Every workspace has exactly one `scope:` and one `platform:` tag in `package.json` `nx.tags`.

- `scope:shared` depends on shared only; `scope:client` on shared and client; `scope:server` on shared and server; `scope:docs` on shared.
- `platform:none` depends on none only; `platform:web` on none and web; `platform:native` on none, web and native.
- `platform:none` packages may not import `bun`, `fs`, `node:*` module APIs, `@capacitor/*`, `@tauri-apps/*`, `electron` or `electrobun` (static, dynamic, `require`, the `Bun` global). The desktop shell candidates are listed so that choosing one later does not silently open a hole. Tauri 2 is now the owner-approved shell ([decision 0003](0003-service-and-desktop-shell.md), Q-16); all four stay banned, and the tags for `apps/desktop` and its Rust crate are follow-up R-3 there.
- Enforced by `tools/lint/eslint-config.js` (`@nx/enforce-module-boundaries` and `no-restricted-*`) and proven by `tools/lint/boundaries.integration.test.ts` against `tools/boundary-fixtures/`.

## Consequences

- A new package must carry both tags, or its imports are unchecked. A later PR adds a workspace check (`check-workspaces`) once there are several packages.
- Changing a constraint means changing the fixtures and the expected-findings table in the same PR.
- The axes may be revised when the desktop shell and server shape are decided (see [open questions](OPEN-QUESTIONS.md)).
