import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { decide, pagesStatus } from './pages-status';

const REPO = 'nsheaps/VoxAgent';
const json = (status: number, body: unknown = {}): Response =>
  new Response(JSON.stringify(body), { status });

describe('decide', () => {
  it('deploys when Pages uses the GitHub Actions source', () => {
    expect(decide(200, { build_type: 'workflow' }, REPO)).toEqual({ enabled: true });
  });

  it('warns and skips when Pages is not enabled (404)', () => {
    const result = decide(404, {}, REPO);
    expect(result.enabled).toBe(false);
    expect(result.warning).toMatch(/not enabled/);
    expect(result.warning).toMatch(/Q-1/);
  });

  it('warns and skips when Pages serves a branch instead of Actions', () => {
    const result = decide(200, { build_type: 'legacy' }, REPO);
    expect(result.enabled).toBe(false);
    expect(result.warning).toMatch(/GitHub Actions/);
  });

  it.each([401, 403, 500, 502])('fails on an unexpected %i instead of guessing', (status) => {
    expect(() => decide(status, {}, REPO)).toThrow(`HTTP ${status}`);
  });
});

describe('pagesStatus', () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'pages-status-'));
  afterAll(() => rmSync(dir, { recursive: true, force: true }));

  it('writes the enabled output and prints no warning when Pages is enabled', async () => {
    const output = path.join(dir, 'enabled');
    const lines: string[] = [];
    const urls: string[] = [];
    await pagesStatus(
      { GITHUB_REPOSITORY: REPO, GITHUB_TOKEN: 't', GITHUB_OUTPUT: output },
      async (url) => {
        urls.push(String(url));
        return json(200, { build_type: 'workflow' });
      },
      (line) => lines.push(line),
    );
    expect(urls).toEqual([`https://api.github.com/repos/${REPO}/pages`]);
    expect(readFileSync(output, 'utf8')).toBe('enabled=true\n');
    expect(lines).toEqual([]);
  });

  it('emits ::warning:: and enabled=false when Pages is not enabled', async () => {
    const output = path.join(dir, 'disabled');
    const lines: string[] = [];
    await pagesStatus(
      { GITHUB_REPOSITORY: REPO, GITHUB_TOKEN: 't', GITHUB_OUTPUT: output },
      async () => json(404, { message: 'Not Found' }),
      (line) => lines.push(line),
    );
    expect(readFileSync(output, 'utf8')).toBe('enabled=false\n');
    expect(lines).toHaveLength(1);
    expect(lines[0]).toMatch(/^::warning title=Docs site not published::/);
  });

  it.each(['GITHUB_REPOSITORY', 'GITHUB_TOKEN', 'GITHUB_OUTPUT'])('requires %s', async (name) => {
    const full: Record<string, string> = {
      GITHUB_REPOSITORY: REPO,
      GITHUB_TOKEN: 't',
      GITHUB_OUTPUT: path.join(dir, 'x'),
    };
    const env = Object.fromEntries(Object.entries(full).filter(([key]) => key !== name));
    await expect(
      pagesStatus(
        env,
        async () => json(200),
        () => {},
      ),
    ).rejects.toThrow(name);
  });
});
