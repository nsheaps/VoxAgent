// VIOLATIONS: `core` is platform:none, so every platform module below must be
// rejected (no-restricted-imports), and platform:none may not import platform:web.
import { readFileSync } from 'node:fs';
import { Database } from 'bun:sqlite';
import { Contacts } from '@capacitor/core';
import Electrobun from 'electrobun';
import { invoke } from '@tauri-apps/api/core';
import { platformValue } from '@voxagent/platform';
// ALLOWED: platform:none importing platform:none (scope:shared -> shared).
import { protocolValue } from '@voxagent/protocol';

export const leaks = [
  readFileSync,
  Database,
  Contacts,
  Electrobun,
  invoke,
  platformValue,
  protocolValue,
];
