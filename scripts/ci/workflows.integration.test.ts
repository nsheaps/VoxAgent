import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { OPTIONAL_CI_JOBS } from './check-required-checks';
import { ALLOWLIST, findInlineLogic } from './no-inline-logic';

const root = path.resolve(import.meta.dirname, '../..');
const workflows = path.join(root, '.github/workflows');
const files = readdirSync(workflows).filter((f) => /\.ya?ml$/.test(f));

describe('.github/workflows', () => {
  it('has no inline logic in any run step (allowlist aside)', () => {
    for (const file of files) {
      if (file in ALLOWLIST) continue;
      const violations = findInlineLogic(readFileSync(path.join(workflows, file), 'utf8'));
      expect(violations, file).toEqual([]);
    }
  });

  it('only calls reusable workflows that exist', () => {
    const ci = readFileSync(path.join(workflows, 'ci.yml'), 'utf8');
    const called = [...ci.matchAll(/uses:\s*\.\/\.github\/workflows\/(\S+)/g)].map((m) => m[1]);
    expect(called.length).toBeGreaterThan(0);
    for (const name of called) {
      expect(existsSync(path.join(workflows, name ?? '')), String(name)).toBe(true);
    }
  });

  it('gives every reusable workflow one job with a name', () => {
    for (const file of files.filter((f) => f.startsWith('_'))) {
      const text = readFileSync(path.join(workflows, file), 'utf8');
      expect(text, file).toContain('workflow_call:');
      expect([...text.matchAll(/^\s{4}name:\s*\S/gm)], file).toHaveLength(1);
    }
  });

  it('calls only mise tasks that mise.toml defines', () => {
    const mise = readFileSync(path.join(root, 'mise.toml'), 'utf8');
    for (const file of files) {
      const text = readFileSync(path.join(workflows, file), 'utf8');
      for (const m of text.matchAll(/run:\s*mise run (\S+)/g)) {
        const task = m[1] ?? '';
        const defined = mise.includes(`[tasks.${task}]`) || mise.includes(`[tasks."${task}"]`);
        expect(defined, `${file}: mise run ${task}`).toBe(true);
      }
    }
  });
});

describe('docs deploy', () => {
  const ci = readFileSync(path.join(workflows, 'ci.yml'), 'utf8');
  const jobsBlock = ci.slice(ci.indexOf('\njobs:'));
  const jobIds = [...jobsBlock.matchAll(/^ {2}([\w-]+):\s*$/gm)].map((m) => m[1] ?? '');
  const deployBlock = jobsBlock.slice(jobsBlock.indexOf('  deploy-docs:'));

  it('runs only on pushes to main', () => {
    expect(deployBlock).toMatch(
      /if: github\.event_name == 'push' && github\.ref == 'refs\/heads\/main'/,
    );
  });

  it('waits for every other ci.yml job', () => {
    const needs = /needs: \[([^\]]*)\]/
      .exec(deployBlock)?.[1]
      ?.split(',')
      .map((s) => s.trim());
    const others = jobIds.filter((id) => id !== 'deploy-docs');
    expect(others).toContain('docs');
    expect([...(needs ?? [])].sort()).toEqual([...others].sort());
  });

  it('is an explicit optional check, so a future require-checks ruleset cannot block PRs on it', () => {
    expect(OPTIONAL_CI_JOBS['deploy-docs']).toMatch(/main only/);
  });

  it('is the only place that gets Pages write permissions', () => {
    for (const file of files) {
      const text = readFileSync(path.join(workflows, file), 'utf8');
      const grantsPages = /^\s*pages:\s*write/m.test(text);
      expect(grantsPages, file).toBe(['_deploy-docs.yml', 'ci.yml'].includes(file));
    }
  });

  it('checks that Pages is enabled before deploying', () => {
    const deploy = readFileSync(path.join(workflows, '_deploy-docs.yml'), 'utf8');
    const statusAt = deploy.indexOf('mise run pages:status');
    const deployAt = deploy.indexOf('actions/deploy-pages');
    expect(statusAt).toBeGreaterThan(-1);
    expect(deployAt).toBeGreaterThan(statusAt);
    expect(deploy).toContain("if: steps.pages.outputs.enabled == 'true'");
  });
});
