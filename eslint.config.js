// The config lives in tools/lint/eslint-config.js so the module-boundary
// meta-test can run the same rules against tools/boundary-fixtures/.
import { createConfig } from './tools/lint/eslint-config.js';

/** @type {import('eslint').Linter.Config[]} */
const config = createConfig(import.meta.dirname);

export default config;
