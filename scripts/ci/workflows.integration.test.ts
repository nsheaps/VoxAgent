import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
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
