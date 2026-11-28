// @ts-check
/**
 * Lists the Bun workspace packages under a repository root, from the root
 * package.json `workspaces` globs. Plain JavaScript because eslint.config.js
 * imports it; tsconfig.tools.json typechecks it (checkJs).
 *
 * Only `dir/*` and plain `dir` patterns are supported, which is all this repo
 * uses; anything else throws, so a new glob style cannot silently drop
 * packages from the gates.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

/**
 * @typedef {object} Workspace
 * @property {string} name     package name
 * @property {string} dir      directory relative to the root, with `/` separators
 * @property {string[]} tags   Nx project tags (`nx.tags` in package.json)
 * @property {Record<string, unknown>} manifest  the parsed package.json
 */

/**
 * @param {string} file
 * @returns {Record<string, unknown>}
 */
export function readJson(file) {
  return JSON.parse(readFileSync(file, 'utf8'));
}

/**
 * @param {string} root
 * @returns {Workspace[]}
 */
export function listWorkspaces(root) {
  const manifest = readJson(path.join(root, 'package.json'));
  const patterns = Array.isArray(manifest.workspaces) ? manifest.workspaces : [];
  /** @type {string[]} */
  const dirs = [];
  for (const pattern of patterns) {
    if (typeof pattern !== 'string' || /[*?{[]/.test(pattern.replace(/\/\*$/, ''))) {
      throw new Error(`unsupported workspaces pattern: ${JSON.stringify(pattern)}`);
    }
    if (pattern.endsWith('/*')) {
      const parent = pattern.slice(0, -2);
      const abs = path.join(root, parent);
      if (!existsSync(abs)) continue;
      for (const entry of readdirSync(abs, { withFileTypes: true }).sort((a, b) =>
        a.name.localeCompare(b.name),
      )) {
        if (entry.isDirectory()) dirs.push(`${parent}/${entry.name}`);
      }
    } else {
      dirs.push(pattern);
    }
  }
  return dirs
    .filter((dir) => existsSync(path.join(root, dir, 'package.json')))
    .map((dir) => {
      const pkg = readJson(path.join(root, dir, 'package.json'));
      const nx = /** @type {{ tags?: unknown } | undefined} */ (pkg.nx);
      const tags = Array.isArray(nx?.tags) ? nx.tags.filter((t) => typeof t === 'string') : [];
      return { name: String(pkg.name), dir, tags, manifest: pkg };
    });
}
