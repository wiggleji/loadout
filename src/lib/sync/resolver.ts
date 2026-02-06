import type { ConflictStrategy } from '../config/types.js';
import type { ConflictInfo } from './types.js';

export function resolveConflict(
  conflict: ConflictInfo,
  strategy: ConflictStrategy,
): 'push' | 'pull' | 'skip' {
  switch (strategy) {
    case 'local-wins':
      return 'push';

    case 'remote-wins':
      return 'pull';

    case 'last-write-wins': {
      const localTime = new Date(conflict.localModified).getTime();
      const remoteTime = new Date(conflict.remoteModified).getTime();
      return localTime >= remoteTime ? 'push' : 'pull';
    }

    case 'manual':
      return 'skip';
  }
}
