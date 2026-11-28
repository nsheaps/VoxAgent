/**
 * Meta-test for the lint gates: each gate must FAIL on deliberately broken
 * input, otherwise a green CI run proves nothing (validation-first rule).
 *
 * The repository ESLint config runs against tools/boundary-fixtures/ copied to
 * a temp directory. Every violation is listed below with its file, line and
 * rule; anything else reported, or anything missing, fails the test.
 */
import { spawnSync, type SpawnSyncReturns } from 'node:child_process';
import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const fixturesDir = path.join(repoRoot, 'tools/boundary-fixtures');
const temps: string[] = [];

function run(command: string, args: string[], cwd: string): SpawnSyncReturns<string> {
  const result = spawnSync(command, args, {
    cwd,
    encoding: 'utf8',
    env: { ...process.env, NX_DAEMON: 'false', NX_NO_CLOUD: 'true' },
  });
  if (result.error) throw new Error(`could not run ${command}: ${result.error.message}`);
  return result;
}

afterAll(() => {
  for (const dir of temps) rmSync(dir, { recursive: true, force: true });
});

interface Finding {
  at: string;
  message: string;
}

describe('boundary gates catch the fixture violations', () => {
  let findings: Finding[];

  beforeAll(() => {
    const workspace = mkdtempSync(path.join(tmpdir(), 'voxagent-boundaries-'));
    temps.push(workspace);
    cpSync(fixturesDir, workspace, { recursive: true });
    // The Nx CLI must be resolvable from the workspace to build its project graph.
    mkdirSync(path.join(workspace, 'node_modules'), { recursive: true });
    symlinkSync(
      realpathSync(path.join(repoRoot, 'node_modules/nx')),
      path.join(workspace, 'node_modules/nx'),
    );
    const config = pathToFileURL(path.join(repoRoot, 'tools/lint/eslint-config.js')).href;
    writeFileSync(
      path.join(workspace, 'eslint.config.js'),
      `import { createConfig } from ${JSON.stringify(config)};\nexport default createConfig(import.meta.dirname);\n`,
    );

    // Same order as `bun run lint:code`: without a cached project graph the Nx
    // rule only warns and is skipped, which the expectations below would catch.
    const nx = path.join(repoRoot, 'node_modules/nx/dist/bin/nx.js');
    const graph = run(process.execPath, [nx, 'show', 'projects'], workspace);
    expect(graph.status, graph.stderr).toBe(0);

    const eslint = path.join(repoRoot, 'node_modules/eslint/bin/eslint.js');
    const result = run(process.execPath, [eslint, '--format', 'json', '.'], workspace);
    expect(result.status, result.stderr).toBe(1);
    const reports = JSON.parse(result.stdout) as {
      filePath: string;
      messages: { ruleId: string | null; message: string; line: number }[];
    }[];
    findings = reports.flatMap((r) =>
      r.messages.map((m) => ({
        at: `${path.relative(workspace, r.filePath)}:${m.line} ${m.ruleId}`,
        message: m.message,
      })),
    );
  });

  const BAN = 'no-restricted-imports';
  const SYNTAX = 'no-restricted-syntax';
  const NX = '@nx/enforce-module-boundaries';
  // [file:line rule, text the message must contain]
  const expected: [string, string][] = [
    // Platform modules in a platform:none package, static.
    [`packages/core/src/index.ts:3 ${BAN}`, 'node:fs'],
    [`packages/core/src/index.ts:4 ${BAN}`, 'bun:sqlite'],
    [`packages/core/src/index.ts:5 ${BAN}`, '@capacitor/core'],
    [`packages/core/src/index.ts:6 ${BAN}`, 'electrobun'],
    [`packages/core/src/index.ts:7 ${BAN}`, '@tauri-apps/api/core'],
    [`packages/core/src/dynamic.ts:3 ${BAN}`, "'fs'"],
    [`packages/core/src/dynamic.ts:4 ${BAN}`, 'fs/promises'],
    [`packages/core/src/dynamic.ts:5 ${BAN}`, 'node:module'],
    // Dynamic imports, require, globals and escape hatches.
    [`packages/core/src/dynamic.ts:8 ${SYNTAX}`, 'platform:none'],
    [`packages/core/src/dynamic.ts:9 ${SYNTAX}`, 'platform:none'],
    [`packages/core/src/dynamic.ts:10 ${SYNTAX}`, 'computed'],
    [`packages/core/src/dynamic.ts:11 no-restricted-globals`, 'require'],
    [`packages/core/src/dynamic.ts:11 @typescript-eslint/no-require-imports`, 'require'],
    [`packages/core/src/dynamic.ts:12 no-restricted-globals`, 'Bun'],
    [`packages/core/src/dynamic.ts:13 no-restricted-properties`, 'getBuiltinModule'],
    [`packages/core/src/dynamic.ts:14 ${SYNTAX}`, 'import.meta.require'],
    // Module boundaries: scope:shared -> scope:client (platform:none -> platform:web too).
    [`packages/core/src/index.ts:8 ${NX}`, 'scope:shared'],
    // scope:client -> scope:server.
    [`apps/web/src/index.ts:2 ${NX}`, 'scope:client'],
    // scope:server -> scope:client.
    [`apps/server/src/index.ts:2 ${NX}`, 'scope:server'],
    // No `any`, no @ts-ignore, no @ts-expect-error.
    [`packages/core/src/unsafe.ts:2 @typescript-eslint/no-explicit-any`, 'any'],
    [`packages/core/src/unsafe.ts:3 @typescript-eslint/ban-ts-comment`, 'ts-ignore'],
    [`packages/core/src/unsafe.ts:7 @typescript-eslint/ban-ts-comment`, 'ts-expect-error'],
  ];

  it.each(expected)('reports %s', (at, text) => {
    const hit = findings.find((f) => f.at === at);
    expect(hit, `no finding at ${at}; got:\n${findings.map((f) => f.at).join('\n')}`).toBeDefined();
    expect(hit?.message).toContain(text);
  });

  it('reports nothing else: every ALLOWED import stays clean', () => {
    const known = new Set(expected.map(([at]) => at));
    const unexpected = findings.filter((f) => !known.has(f.at)).map((f) => `${f.at}: ${f.message}`);
    expect(unexpected).toEqual([]);
  });
});
