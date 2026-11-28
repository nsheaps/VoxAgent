import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';
import { listWorkspaces } from './tools/workspace/workspaces.js';

const root = path.dirname(fileURLToPath(import.meta.url));

/** `@voxagent/<name>` resolves to each workspace's `src`, as in tsconfig.base.json `paths`. */
const alias = Object.fromEntries(
  listWorkspaces(root).map((ws) => [ws.name, path.resolve(root, ws.dir, 'src')]),
);

export default defineConfig({
  resolve: { alias },
  test: {
    environment: 'node',
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'html'],
      include: ['apps/*/src/**/*.{ts,tsx}', 'packages/*/src/**/*.{ts,tsx}'],
      // `testing/` holds test-only helpers, not shipped code.
      exclude: ['**/*.test.{ts,tsx}', '**/*.spec.{ts,tsx}', '**/src/testing/**'],
    },
    projects: [
      {
        extends: true,
        test: {
          name: 'unit',
          include: [
            'apps/*/src/**/*.{test,spec}.{ts,tsx}',
            'packages/*/src/**/*.{test,spec}.{ts,tsx}',
            'scripts/**/*.test.ts',
            'tools/**/*.test.ts',
          ],
          exclude: ['**/node_modules/**', '**/dist/**', '**/*.integration.test.ts'],
        },
      },
      {
        extends: true,
        test: {
          name: 'integration',
          // Mirror the unit globs so an integration test is never silently
          // skipped because of where it lives.
          include: [
            'apps/*/{src,test}/**/*.integration.test.{ts,tsx}',
            'packages/*/{src,test}/**/*.integration.test.{ts,tsx}',
            'scripts/**/*.integration.test.ts',
            'tools/**/*.integration.test.ts',
          ],
          exclude: ['**/node_modules/**', '**/dist/**'],
          // Integration tests spawn Nx and ESLint in temp workspaces.
          testTimeout: 120_000,
          hookTimeout: 120_000,
        },
      },
    ],
  },
});
