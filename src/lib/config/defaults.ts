import * as os from 'node:os';
import * as path from 'node:path';

import type { Config } from './types.js';

export const LOADOUT_DIR = path.join(os.homedir(), '.loadout');
export const CONFIG_FILE = path.join(LOADOUT_DIR, 'config.json');
export const SKILLS_DIR = path.join(LOADOUT_DIR, 'skills');
export const MANIFEST_FILE = path.join(LOADOUT_DIR, 'manifest.json');
export const SYNC_LOCK_FILE = path.join(LOADOUT_DIR, 'sync.lock');

export const DEFAULT_CONFIG: Config = {
  skillsDir: SKILLS_DIR,
  syncEnabled: false,
  cloudProvider: undefined,
  conflictStrategy: 'last-write-wins',
  autoSync: false,
  googleDrive: {
    clientId: undefined,
    clientSecret: undefined,
    folderId: undefined,
  },
  icloud: {
    containerId: undefined,
  },
};
