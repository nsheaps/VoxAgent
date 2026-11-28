import { readFileSync } from 'node:fs';
import path from 'node:path';
import { listWorkspaces } from '../../tools/workspace/workspaces.js';

// An exact semver version: x.y.z with an optional prerelease and build tail.
// Ranges, partial versions (`1`, `1.4`), `latest` and backend prefixes are rejected.
const EXACT_VERSION = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/;
const TOOL_LINE = /^("[^"]+"|[\w@:/.-]+)\s*=\s*(.+)$/;
const STRING_VALUE = /^"([^"]*)"/;
const INLINE_TABLE_VERSION = /^\{.*\bversion\s*=\s*"([^"]*)".*\}/;

/**
 * Returns the `[tools]` lines of a mise config whose version is not exact.
 * Accepts `tool = "x.y.z"` and `tool = { version = "x.y.z", ... }`; any other
 * value form (arrays, single-quoted strings) is reported as unpinned.
 */
export function findUnpinnedTools(toml: string): string[] {
  const unpinned: string[] = [];
  let inTools = false;
  for (const raw of toml.split('\n')) {
    const line = raw.trim();
    if (line.startsWith('[')) {
      inTools = line === '[tools]';
      continue;
    }
    if (!inTools || line === '' || line.startsWith('#')) continue;
    const value = TOOL_LINE.exec(line)?.[2]?.trim() ?? '';
    const version = (STRING_VALUE.exec(value) ?? INLINE_TABLE_VERSION.exec(value))?.[1];
    if (version === undefined || !EXACT_VERSION.test(version)) unpinned.push(line);
  }
  return unpinned;
}

const DEPENDENCY_FIELDS = ['dependencies', 'devDependencies', 'optionalDependencies'] as const;

/**
 * Returns `field: name@spec` for every dependency (and root `overrides` entry)
 * of a package.json that is not an exact version. `workspace:*` links to a
 * sibling package and is allowed; peer dependency ranges are not checked.
 */
export function findUnpinnedDependencies(manifest: Record<string, unknown>): string[] {
  const unpinned: string[] = [];
  const check = (field: string, entries: unknown) => {
    if (typeof entries !== 'object' || entries === null) return;
    for (const [name, spec] of Object.entries(entries)) {
      if (typeof spec !== 'string') continue; // nested override objects are not supported here
      if (spec === 'workspace:*' || EXACT_VERSION.test(spec)) continue;
      unpinned.push(`${field}: ${name}@${spec}`);
    }
  };
  for (const field of DEPENDENCY_FIELDS) check(field, manifest[field]);
  check('overrides', manifest['overrides']);
  return unpinned;
}

function checkFile(file: string): string[] {
  const text = readFileSync(file, 'utf8');
  return file.endsWith('.json')
    ? findUnpinnedDependencies(JSON.parse(text) as Record<string, unknown>)
    : findUnpinnedTools(text);
}

if (import.meta.main) {
  const root = path.resolve(import.meta.dirname, '../..');
  const files =
    process.argv.length > 2
      ? process.argv.slice(2)
      : [
          path.join(root, 'mise.toml'),
          path.join(root, 'package.json'),
          ...listWorkspaces(root).map((ws) => path.join(root, ws.dir, 'package.json')),
        ];
  let failed = false;
  for (const file of files) {
    const unpinned = checkFile(file);
    if (unpinned.length === 0) continue;
    failed = true;
    console.error(`${file}: must be pinned to an exact version (x.y.z):`);
    for (const line of unpinned) console.error(`  ${line}`);
  }
  if (failed) process.exit(1);
  console.log(`${files.length} files: all tools and dependencies pinned exactly`);
}
