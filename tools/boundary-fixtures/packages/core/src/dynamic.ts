// VIOLATIONS: every way of reaching a platform module from a platform:none
// package must be rejected, not only static `import ... from 'node:fs'`.
import { readFile } from 'fs';
import { stat } from 'fs/promises';
import { createRequire } from 'node:module';

export async function leak(name: string) {
  const fs = await import('node:fs');
  const sqlite = await import('bun:sqlite');
  const computed = await import(name);
  const required = require('fs');
  const file = Bun.file('x');
  const builtin = process.getBuiltinModule('fs');
  const metaRequired = import.meta.require('fs');
  return [readFile, stat, createRequire, fs, sqlite, computed, required, file, builtin, metaRequired];
}
