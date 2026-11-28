# 0015 — Workspace map

- Status: proposed
- Type: decision
- Date: 2026-11-28
- Owner review requested: yes (non-blocking)

## Context

[Decision 0002](0002-nx-tag-taxonomy.md) fixes the tag axes (`scope:` x `platform:`) but not which workspaces exist. The [containers view](../architecture/containers.md) now names the process types (service, bot worker, tray and window, web UI, CLI) and [decision 0013](0013-media-plane-in-bot-worker.md) splits the control plane from the media plane. Without an agreed map, the first code PRs would each invent package boundaries, and a boundary chosen late (for example turn-taking logic living inside the worker app) cannot be tested without a browser and audio.

## Options considered

1. **One app per process, no shared packages.** Fewest workspaces, but the service and the worker would duplicate the session and turn logic, and the platform-free rules of decision 0002 would protect nothing.
2. **Packages by layer: shared logic, client, server adapters, apps per process (chosen).** Each native dependency (browser automation, speech engines, SQLite, Tauri) sits in one `platform:native` package; pure logic sits in `platform:none` packages that both apps import.
3. **Packages per feature area** (join, voice, agent, participation). Matches the specs, but every area mixes pure logic with native code, so most packages would have to be `platform:native` and the boundary gates would allow almost anything.

## Decision

Option 2, as drawn in the [module map](../architecture/module-map.md):

- `scope:shared`, `platform:none`: `packages/protocol` (all contracts and schemas, including the worker channel and the adapter pack schema) and `packages/core` (state machines, permission policy, mode rules; injected clock, no I/O).
- `scope:client`: `packages/api-client` (`platform:none`), `packages/ui` and `apps/web` (`platform:web`), `apps/desktop` and `apps/cli` (`platform:native`).
- `scope:server`, `platform:native`: `packages/storage`, `packages/telemetry`, `packages/speech`, `packages/adapters`, `packages/test-platform`, `apps/service` (`voxagentd`) and `apps/worker` (run as `voxagentd worker`).
- `apps/docs` keeps `scope:docs`, `platform:web`.
- The service serves the web UI as copied build output, never as an import. The worker and the service share code only through `protocol` and `core`.
- A workspace is created by the first code PR that needs it, with its tags, reference page and `CLAUDE.md` row; the map is updated in that PR if the PR deviates from it.

## Consequences

- The tag constraints of decision 0002 need no change: every edge in the map is allowed by them, and lint will reject any edge that is not.
- `apps/service` and `apps/worker` may ship as one binary or as two runtimes (Bun and Node) depending on spike S1 ([decision 0004](0004-backend-runtime.md)); the workspace split does not change either way.
- The `voxagent` client CLI and the `voxagentd` service are separate workspaces, matching the command names the specs already use.
- Non-TypeScript code (the Tauri Rust layer, the macOS speech helper) lives inside the workspace that ships it rather than in workspaces of its own.
