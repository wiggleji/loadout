import type { SyncManifest, SyncStatus } from './types.js';

export function detectChanges(
  local: SyncManifest,
  remote: SyncManifest,
  localSkillNames: string[],
  remoteSkillNames: string[],
): Map<string, SyncStatus> {
  const result = new Map<string, SyncStatus>();
  const allNames = new Set([...localSkillNames, ...remoteSkillNames]);

  for (const name of allNames) {
    const inLocal = localSkillNames.includes(name);
    const inRemote = remoteSkillNames.includes(name);
    const localEntry = local.skills[name];
    const remoteEntry = remote.skills[name];

    if (inLocal && !inRemote) {
      // Exists locally but not remotely
      if (localEntry && localEntry.lastSyncedHash) {
        // Was previously synced, now deleted remotely
        result.set(name, 'deleted-remote');
      } else {
        // Never synced, new local skill
        result.set(name, 'new-local');
      }
      continue;
    }

    if (!inLocal && inRemote) {
      // Exists remotely but not locally
      if (remoteEntry && remoteEntry.lastSyncedHash) {
        // Was previously synced, now deleted locally
        result.set(name, 'deleted-local');
      } else {
        // Never synced locally, new remote skill
        result.set(name, 'new-remote');
      }
      continue;
    }

    // Exists in both local and remote
    if (!localEntry && !remoteEntry) {
      result.set(name, 'unchanged');
      continue;
    }

    const localHash = localEntry?.directoryHash ?? '';
    const remoteHash = remoteEntry?.directoryHash ?? '';
    const lastSyncedHash = localEntry?.lastSyncedHash ?? remoteEntry?.lastSyncedHash ?? '';

    const localChanged = localHash !== lastSyncedHash;
    const remoteChanged = remoteHash !== lastSyncedHash;

    if (localChanged && remoteChanged) {
      if (localHash === remoteHash) {
        // Both changed to the same content
        result.set(name, 'unchanged');
      } else {
        result.set(name, 'conflict');
      }
    } else if (localChanged) {
      result.set(name, 'push');
    } else if (remoteChanged) {
      result.set(name, 'pull');
    } else {
      result.set(name, 'unchanged');
    }
  }

  return result;
}
