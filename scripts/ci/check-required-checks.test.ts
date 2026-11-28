import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { findProblems, GITHUB_ACTIONS_APP_ID, requiredContexts } from './check-required-checks';

const check = (context: string) => ({ context, integration_id: GITHUB_ACTIONS_APP_ID });
const ruleset = (enforcement: string, contexts: string[]) => ({
  rulesets: [
    {
      name: 'require-checks',
      enforcement,
      rules: [
        {
          type: 'required_status_checks',
          parameters: { required_status_checks: contexts.map(check) },
        },
      ],
    },
  ],
});

describe('requiredContexts', () => {
  it('reads the checks of an active require-checks ruleset', () => {
    expect(requiredContexts(ruleset('active', ['lint / Lint']))).toEqual([check('lint / Lint')]);
  });

  it('requires nothing when the ruleset is missing', () => {
    expect(requiredContexts({ rulesets: [] })).toEqual([]);
  });

  it.each(['evaluate', 'disabled'])('rejects a ruleset with enforcement %s', (enforcement) => {
    expect(() => requiredContexts(ruleset(enforcement, ['lint / Lint']))).toThrow(
      `require-checks ruleset must be enforcement: active (got ${enforcement})`,
    );
  });
});

describe('findProblems', () => {
  it('passes when the required checks match the CI jobs', () => {
    expect(findProblems(['lint / Lint'], [check('lint / Lint')])).toEqual([]);
  });

  it('flags a CI job that is not required', () => {
    expect(findProblems(['lint / Lint', 'build / Build'], [check('lint / Lint')])).toEqual([
      '"build / Build" is not a required check',
    ]);
  });

  it('flags a required check that no job reports', () => {
    expect(findProblems([], [check('lint')])).toEqual(['"lint" is required but no job reports it']);
  });

  it('flags a check required from another App', () => {
    expect(findProblems(['lint / Lint'], [{ context: 'lint / Lint', integration_id: 1 }])).toEqual([
      `"lint / Lint" must use integration_id ${GITHUB_ACTIONS_APP_ID}`,
    ]);
  });
});

const CI = `name: CI
jobs:
  lint:
    uses: ./.github/workflows/_lint.yml
  build:
    uses: ./.github/workflows/_build.yml
  deploy-docs:
    uses: ./.github/workflows/_deploy-docs.yml
`;
const reusable = (name: string) =>
  `name: ${name}\non:\n  workflow_call:\njobs:\n  run:\n    name: ${name}\n`;
const PR_TITLE = `name: PR Title\njobs:\n  pr-title:\n    name: Conventional PR title\n`;
const SETTINGS = `rulesets:
  - name: require-checks
    enforcement: active
    rules:
      - type: required_status_checks
        parameters:
          required_status_checks:
            - context: lint / Lint
              integration_id: ${GITHUB_ACTIONS_APP_ID}
            - context: build / Build
              integration_id: ${GITHUB_ACTIONS_APP_ID}
            - context: Conventional PR title
              integration_id: ${GITHUB_ACTIONS_APP_ID}
`;

describe('check-required-checks CLI', () => {
  const dirs: string[] = [];
  afterAll(() => {
    for (const dir of dirs) rmSync(dir, { recursive: true, force: true });
  });

  /** A throwaway repository root with a consistent ci.yml, workflows and settings.yml. */
  function repo(): string {
    const root = mkdtempSync(path.join(tmpdir(), 'required-checks-'));
    dirs.push(root);
    const gh = path.join(root, '.github');
    mkdirSync(path.join(gh, 'workflows'), { recursive: true });
    writeFileSync(path.join(gh, 'workflows/ci.yml'), CI);
    writeFileSync(path.join(gh, 'workflows/_lint.yml'), reusable('Lint'));
    writeFileSync(path.join(gh, 'workflows/_build.yml'), reusable('Build'));
    writeFileSync(path.join(gh, 'workflows/pr-title.yml'), PR_TITLE);
    writeFileSync(path.join(gh, 'settings.yml'), SETTINGS);
    return root;
  }
  const run = (root: string) =>
    spawnSync('bun', [path.resolve(__dirname, 'check-required-checks.ts'), root], {
      encoding: 'utf8',
    });
  const edit = (file: string, from: string, to: string) => {
    const text = readFileSync(file, 'utf8');
    expect(text).toContain(from);
    writeFileSync(file, text.replace(from, to));
  };

  it('passes when every job but the optional ones is a required check', () => {
    const result = run(repo());
    expect(result.stderr).toBe('');
    expect(result.status).toBe(0);
  });

  it('fails when a CI job is renamed without updating the required checks', () => {
    const root = repo();
    edit(
      path.join(root, '.github/workflows/_build.yml'),
      '    name: Build\n',
      '    name: Compile\n',
    );
    const result = run(root);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('"build / Compile" is not a required check');
    expect(result.stderr).toContain('"build / Build" is required but no job reports it');
  });

  it('fails when a new CI job is added without making it a required check', () => {
    const root = repo();
    edit(
      path.join(root, '.github/workflows/ci.yml'),
      '  build:\n',
      '  lint-again:\n    uses: ./.github/workflows/_lint.yml\n  build:\n',
    );
    const result = run(root);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('"lint-again / Lint" is not a required check');
  });

  it('fails when the ruleset is not enforced', () => {
    const root = repo();
    edit(path.join(root, '.github/settings.yml'), 'enforcement: active', 'enforcement: evaluate');
    const result = run(root);
    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain('enforcement: active');
  });
});
