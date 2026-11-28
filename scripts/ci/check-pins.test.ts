import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { findUnpinnedDependencies, findUnpinnedTools } from './check-pins';

describe('findUnpinnedTools', () => {
  it('accepts exact versions', () => {
    expect(findUnpinnedTools('[tools]\nbun = "1.4.2"\nnode = "24.21.0"\n')).toEqual([]);
  });

  it('accepts exact prerelease and build versions', () => {
    expect(findUnpinnedTools('[tools]\na = "1.4.2-rc.1"\nb = "1.4.2+build.5"\n')).toEqual([]);
  });

  it('accepts an inline table with an exact version and trailing comments', () => {
    const toml =
      '[tools]\npython = { version = "3.11.9", virtualenv = ".venv" }\nbun = "1.4.2" # lockfile\n';
    expect(findUnpinnedTools(toml)).toEqual([]);
  });

  it('rejects partial, latest, range and prefixed versions', () => {
    const toml = [
      '[tools]',
      'bun = "1"',
      'node = "24.1"',
      'gitleaks = "latest"',
      'actionlint = "^1.7.12"',
      '"aqua:foo/bar" = "prefix:1.2"',
      'python = { version = "3.11" }',
      '',
    ].join('\n');
    expect(findUnpinnedTools(toml)).toEqual([
      'bun = "1"',
      'node = "24.1"',
      'gitleaks = "latest"',
      'actionlint = "^1.7.12"',
      '"aqua:foo/bar" = "prefix:1.2"',
      'python = { version = "3.11" }',
    ]);
  });

  it('reports value forms it cannot read as unpinned', () => {
    const toml =
      '[tools]\npython = ["3.11.9", "3.12.4"]\nbun = \'1.4.2\'\nruby = { virtualenv = "x" }\n';
    expect(findUnpinnedTools(toml)).toEqual([
      'python = ["3.11.9", "3.12.4"]',
      "bun = '1.4.2'",
      'ruby = { virtualenv = "x" }',
    ]);
  });

  it('ignores keys outside [tools]', () => {
    expect(findUnpinnedTools('[env]\nFOO = "1"\n[tools]\nbun = "1.4.2"\n')).toEqual([]);
  });

  it('passes on the repository mise.toml', () => {
    const toml = readFileSync(path.resolve(__dirname, '../../mise.toml'), 'utf8');
    expect(findUnpinnedTools(toml)).toEqual([]);
  });
});

describe('findUnpinnedDependencies', () => {
  it('accepts exact versions and workspace links', () => {
    expect(
      findUnpinnedDependencies({
        dependencies: { zod: '4.6.7', '@time-tracker/protocol': 'workspace:*' },
        devDependencies: { vitest: '5.0.5' },
        overrides: { undici: '8.12.2' },
      }),
    ).toEqual([]);
  });

  it('rejects ranges, tags and partial versions in every dependency field', () => {
    expect(
      findUnpinnedDependencies({
        dependencies: { a: '^1.2.3', b: '~1.2.3', c: '1.x' },
        devDependencies: { d: 'latest', e: '>=1.0.0' },
        optionalDependencies: { f: '1.2' },
        overrides: { g: '*' },
      }),
    ).toEqual([
      'dependencies: a@^1.2.3',
      'dependencies: b@~1.2.3',
      'dependencies: c@1.x',
      'devDependencies: d@latest',
      'devDependencies: e@>=1.0.0',
      'optionalDependencies: f@1.2',
      'overrides: g@*',
    ]);
  });

  it('rejects workspace ranges other than workspace:*', () => {
    expect(findUnpinnedDependencies({ dependencies: { a: 'workspace:^' } })).toEqual([
      'dependencies: a@workspace:^',
    ]);
  });

  it('ignores peer dependency ranges and a manifest without dependencies', () => {
    expect(findUnpinnedDependencies({ peerDependencies: { react: '^19.0.0' } })).toEqual([]);
    expect(findUnpinnedDependencies({})).toEqual([]);
  });
});

describe('check-pins CLI', () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'check-pins-'));
  afterAll(() => rmSync(dir, { recursive: true, force: true }));
  const run = (name: string, content: string) => {
    const file = path.join(dir, name);
    writeFileSync(file, content);
    return spawnSync('bun', [path.resolve(__dirname, 'check-pins.ts'), file], {
      encoding: 'utf8',
    });
  };

  it('exits 0 when every tool is pinned', () => {
    const result = run('mise.toml', '[tools]\nbun = "1.4.2"\n');
    expect(result.status).toBe(0);
    expect(result.stdout).toContain('pinned exactly');
  });

  it('exits 1 and lists the unpinned lines', () => {
    const result = run('bad.toml', '[tools]\nbun = "1"\nnode = "24.21.0"\n');
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('bun = "1"');
    expect(result.stderr).not.toContain('node = "24.21.0"');
  });

  it('exits 1 on an unpinned package.json dependency', () => {
    const result = run('package.json', '{"dependencies":{"zod":"^4.0.0"}}');
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('dependencies: zod@^4.0.0');
  });

  it('exits 0 on the repository as committed', () => {
    const result = spawnSync('bun', [path.resolve(__dirname, 'check-pins.ts')], {
      encoding: 'utf8',
    });
    expect(result.status, result.stderr).toBe(0);
  });
});
