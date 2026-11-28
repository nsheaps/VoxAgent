// @ts-check
/**
 * The repository ESLint flat config, as a factory so a boundary meta-test can
 * later run the exact same rules against deliberately broken fixtures.
 *
 * - typescript-eslint `strict`; `any` and every `@ts-*` suppression comment
 *   are errors (CLAUDE.md toolchain rule).
 * - `@nx/enforce-module-boundaries` checks imports between workspace packages
 *   against their Nx tags (`nx.tags` in each package.json). It runs on every
 *   source extension. The tag taxonomy is deliberately minimal until there are
 *   two or more packages.
 * - Every `platform:none` package may not import platform modules: static
 *   imports, dynamic `import()` (a computed specifier is rejected because it
 *   cannot be checked), `require`, the `Bun` global, `import.meta.require`,
 *   `process.getBuiltinModule` and `node:module`.
 */
import nx from '@nx/eslint-plugin';
import { defineConfig } from 'eslint/config';
import prettier from 'eslint-config-prettier';
import tseslint from 'typescript-eslint';
import { listWorkspaces } from '../workspace/workspaces.js';

const SOURCE_EXTENSIONS = '{ts,tsx,js,jsx,mjs,cjs,mts,cts}';

/**
 * Allowed dependency directions between tags (CLAUDE.md architecture rule 2;
 * docs/decisions/0002-nx-tag-taxonomy.md). Every package carries exactly one
 * `scope:*` and one `platform:*` tag.
 */
export const DEP_CONSTRAINTS = [
  { sourceTag: 'scope:shared', onlyDependOnLibsWithTags: ['scope:shared'] },
  { sourceTag: 'scope:client', onlyDependOnLibsWithTags: ['scope:shared', 'scope:client'] },
  { sourceTag: 'scope:server', onlyDependOnLibsWithTags: ['scope:shared', 'scope:server'] },
  { sourceTag: 'scope:docs', onlyDependOnLibsWithTags: ['scope:shared'] },
  { sourceTag: 'platform:none', onlyDependOnLibsWithTags: ['platform:none'] },
  { sourceTag: 'platform:web', onlyDependOnLibsWithTags: ['platform:none', 'platform:web'] },
  {
    sourceTag: 'platform:native',
    onlyDependOnLibsWithTags: ['platform:none', 'platform:web', 'platform:native'],
  },
];

const PLATFORM_MESSAGE =
  'platform:none packages must not import platform modules (CLAUDE.md architecture rule 1); move the code to a platform package.';

/**
 * Modules a platform-free package may never import. `module`/`node:module`
 * is here because its `createRequire` loads anything; `fs/*` subpaths such as
 * `fs/promises` are caught by the `^(node:)?fs/` pattern.
 */
export const PLATFORM_IMPORT_BAN = {
  paths: ['bun', 'fs', 'node:fs', 'module', 'node:module', 'electron', 'electrobun'].map(
    (name) => ({
      name,
      message: PLATFORM_MESSAGE,
    }),
  ),
  patterns: ['^bun:', '^(node:)?fs/', '^@capacitor/', '^@tauri-apps/', '^electrobun/'].map(
    (regex) => ({
      regex,
      message: PLATFORM_MESSAGE,
    }),
  ),
};

/**
 * The same ban as one regular expression, for `import('...')` with a literal
 * specifier. `\x2F` is `/`: esquery selectors cannot contain a raw slash.
 */
const PLATFORM_MODULE_REGEX =
  '^(?:bun(?::.*)?|(?:node:)?(?:fs|module)(?:\\x2F.*)?|@capacitor\\x2F.*|@tauri-apps\\x2F.*|electron|electrobun(?:\\x2F.*)?)$';

/** @type {import('eslint').Linter.RulesRecord} */
export const PLATFORM_RULES = {
  'no-restricted-imports': ['error', PLATFORM_IMPORT_BAN],
  'no-restricted-syntax': [
    'error',
    {
      selector: `ImportExpression[source.type='Literal'][source.value=/${PLATFORM_MODULE_REGEX}/]`,
      message: PLATFORM_MESSAGE,
    },
    {
      selector: "ImportExpression:not([source.type='Literal'])",
      message:
        'platform:none packages may not use a computed dynamic import(): the platform-module ban cannot check it. Use a string literal.',
    },
    {
      selector: "MemberExpression[object.type='MetaProperty'][property.name='require']",
      message: `import.meta.require is Bun-only. ${PLATFORM_MESSAGE}`,
    },
  ],
  'no-restricted-globals': [
    'error',
    { name: 'Bun', message: PLATFORM_MESSAGE },
    { name: 'require', message: `require() bypasses the import ban. ${PLATFORM_MESSAGE}` },
  ],
  'no-restricted-properties': [
    'error',
    { object: 'process', property: 'getBuiltinModule', message: PLATFORM_MESSAGE },
  ],
};

/**
 * @param {string} root  the workspace root (directory holding package.json)
 * @returns {import('eslint').Linter.Config[]}
 */
export function createConfig(root) {
  const workspaces = listWorkspaces(root);
  const platformFree = workspaces
    .filter((ws) => ws.tags.includes('platform:none'))
    .map((ws) => `${ws.dir}/**/*.${SOURCE_EXTENSIONS}`);

  /** @type {import('eslint').Linter.Config[]} */
  const platformBan =
    platformFree.length > 0 ? [{ files: platformFree, rules: { ...PLATFORM_RULES } }] : [];

  return [
    {
      ignores: [
        '**/dist/**',
        '**/node_modules/**',
        '**/build/**',
        '**/.nx/**',
        '**/coverage/**',
        '**/.astro/**',
        // Deliberately broken; linted only by the meta-test.
        'tools/boundary-fixtures/**',
      ],
    },
    ...defineConfig({
      files: ['**/*.ts', '**/*.tsx'],
      extends: [tseslint.configs.strict],
      rules: {
        '@typescript-eslint/no-unused-vars': [
          'error',
          { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
        ],
        '@typescript-eslint/no-explicit-any': 'error',
        '@typescript-eslint/ban-ts-comment': [
          'error',
          {
            'ts-expect-error': true,
            'ts-ignore': true,
            'ts-nocheck': true,
            'ts-check': false,
          },
        ],
      },
    }),
    {
      // Every source extension, so a .js/.mjs file cannot cross a boundary.
      files: [`**/*.${SOURCE_EXTENSIONS}`],
      plugins: {
        '@nx': /** @type {import('eslint').ESLint.Plugin} */ (/** @type {unknown} */ (nx)),
      },
      rules: {
        '@nx/enforce-module-boundaries': [
          'error',
          {
            enforceBuildableLibDependency: false,
            allow: [],
            depConstraints: DEP_CONSTRAINTS,
          },
        ],
      },
    },
    ...platformBan,
    prettier,
  ];
}
