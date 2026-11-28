// VIOLATION: scope:client may not import scope:server.
import { server } from '@voxagent/server';
// ALLOWED: client -> client, client -> shared.
import { platformValue } from '@voxagent/platform';
import { protocolValue } from '@voxagent/protocol';

export const webValue = [server, platformValue, protocolValue];
