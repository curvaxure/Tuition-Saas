// Every buildable client, keyed by folder name. Add a line when a client is onboarded
// (scripts/new-client.ts will do this in Unit 25). clients/_template is never listed.
import type { ClientConfig } from './types';
import { config as demo } from './demo/config.ts';

export const clients: Record<string, ClientConfig> = {
  demo,
};
