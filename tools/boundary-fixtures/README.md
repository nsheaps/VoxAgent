# Boundary fixtures

A tiny, deliberately broken workspace. `tools/lint/boundaries.integration.test.ts` copies it to a temp directory and runs the real ESLint config (`tools/lint/eslint-config.js`) against it. Every line marked `VIOLATION` must be reported and nothing marked `ALLOWED` may be.

- `core` (`scope:shared`, `platform:none`): `node:fs`, `bun:sqlite`, `@capacitor/core`, `electrobun`, `@tauri-apps/api`, `fs`, `fs/promises`, `node:module`, `import()`, a computed `import()`, `require`, `Bun`, `process.getBuiltinModule`, `import.meta.require`, importing `platform` (`scope:client`, `platform:web`), `any`, `@ts-ignore` and `@ts-expect-error`.
- `web` (`scope:client`) importing `server` (`scope:server`).
- `server` (`scope:server`) importing `platform` (`scope:client`).

`protocol`, `platform` and the allowed imports of `web` and `server` hold the allowed counterparts. The fixtures are excluded from the real lint, typecheck and format globs.
