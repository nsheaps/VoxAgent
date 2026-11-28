// ALLOWED: the device bridge may import a platform:none package and use platform modules.
import { readFileSync } from 'node:fs';
import { protocolValue } from '@voxagent/protocol';

export const platformValue = [readFileSync, protocolValue];
