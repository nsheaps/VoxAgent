# `@voxagent/protocol`

Wire protocol shared by every VoxAgent component. Currently a placeholder.

| Field      | Value                                  |
| ---------- | -------------------------------------- |
| Path       | `packages/protocol/`                   |
| Licence    | GPL-3.0-only (the repository licence)  |
| Nx tags    | `scope:shared`, `platform:none`        |
| Depends on | no workspace packages                  |
| Status     | Placeholder; the real protocol is TBD. |

## Role

Exists so every Nx target (`build`, `typecheck`, `test:unit`) and every CI gate has a real package to run on. It defines no product behaviour: under the spec-driven rule the protocol arrives with a spec in `docs/specs/`.

This is a `platform:none` package: it must not import `fs`, `bun:*` or `node:module` (lint enforces it).

## Public API

Everything is re-exported from `src/index.ts`.

- `PROTOCOL_VERSION`: `major.minor.patch` string, `0.0.0` for now.
- `parseVersion(version)`: parses `major.minor.patch`, `undefined` for anything else.
- `isCompatible(a, b)`: same major; while the major is 0, the same minor too. Unparseable versions are never compatible.
