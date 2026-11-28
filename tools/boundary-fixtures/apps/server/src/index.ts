// VIOLATION: scope:server may not import scope:client.
import { platformValue } from '@voxagent/platform';
// ALLOWED: the server (platform:native) may use platform modules and import shared packages.
import { Database } from 'bun:sqlite';
import { leaks } from '@voxagent/core';
import { protocolValue } from '@voxagent/protocol';

export const server = [platformValue, Database, leaks, protocolValue];
