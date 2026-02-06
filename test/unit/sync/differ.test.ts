import { describe, it, expect } from 'vitest';

import { detectChanges } from '../../../src/lib/sync/differ.js';
import type { SyncManifest } from '../../../src/lib/sync/types.js';

function makeManifest(
  skills: Record<
    string,
    { directoryHash: string; lastSyncedHash: string }
  >,
): SyncManifest {
  const entries: SyncManifest['skills'] = {};
  for (const [name, { directoryHash, lastSyncedHash }] of Object.entries(skills)) {
    entries[name] = {
      name,
      directoryHash,
      lastSyncedHash,
      revision: 1,
      lastModified: new Date().toISOString(),
      files: {},
    };
  }
  return {
    version: 1,
    lastSync: new Date().toISOString(),
    skills: entries,
  };
}

describe('detectChanges', () => {
  it('detects new local skill', () => {
    const local: SyncManifest = { version: 1, lastSync: null, skills: {} };
    const remote: SyncManifest = { version: 1, lastSync: null, skills: {} };

    const result = detectChanges(local, remote, ['new-skill'], []);
    expect(result.get('new-skill')).toBe('new-local');
  });

  it('detects new remote skill', () => {
    const local: SyncManifest = { version: 1, lastSync: null, skills: {} };
    const remote: SyncManifest = { version: 1, lastSync: null, skills: {} };

    const result = detectChanges(local, remote, [], ['remote-skill']);
    expect(result.get('remote-skill')).toBe('new-remote');
  });

  it('detects push when local changed', () => {
    const local = makeManifest({
      skill1: { directoryHash: 'new-hash', lastSyncedHash: 'old-hash' },
    });
    const remote = makeManifest({
      skill1: { directoryHash: 'old-hash', lastSyncedHash: 'old-hash' },
    });

    const result = detectChanges(local, remote, ['skill1'], ['skill1']);
    expect(result.get('skill1')).toBe('push');
  });

  it('detects pull when remote changed', () => {
    const local = makeManifest({
      skill1: { directoryHash: 'old-hash', lastSyncedHash: 'old-hash' },
    });
    const remote = makeManifest({
      skill1: { directoryHash: 'new-hash', lastSyncedHash: 'old-hash' },
    });

    const result = detectChanges(local, remote, ['skill1'], ['skill1']);
    expect(result.get('skill1')).toBe('pull');
  });

  it('detects conflict when both changed differently', () => {
    const local = makeManifest({
      skill1: { directoryHash: 'local-new', lastSyncedHash: 'old-hash' },
    });
    const remote = makeManifest({
      skill1: { directoryHash: 'remote-new', lastSyncedHash: 'old-hash' },
    });

    const result = detectChanges(local, remote, ['skill1'], ['skill1']);
    expect(result.get('skill1')).toBe('conflict');
  });

  it('reports unchanged when nothing changed', () => {
    const local = makeManifest({
      skill1: { directoryHash: 'same-hash', lastSyncedHash: 'same-hash' },
    });
    const remote = makeManifest({
      skill1: { directoryHash: 'same-hash', lastSyncedHash: 'same-hash' },
    });

    const result = detectChanges(local, remote, ['skill1'], ['skill1']);
    expect(result.get('skill1')).toBe('unchanged');
  });

  it('reports unchanged when both changed to same content', () => {
    const local = makeManifest({
      skill1: { directoryHash: 'converged-hash', lastSyncedHash: 'old-hash' },
    });
    const remote = makeManifest({
      skill1: { directoryHash: 'converged-hash', lastSyncedHash: 'old-hash' },
    });

    const result = detectChanges(local, remote, ['skill1'], ['skill1']);
    expect(result.get('skill1')).toBe('unchanged');
  });

  it('handles multiple skills with mixed statuses', () => {
    const local = makeManifest({
      unchanged: { directoryHash: 'aaa', lastSyncedHash: 'aaa' },
      modified: { directoryHash: 'new', lastSyncedHash: 'old' },
    });
    const remote = makeManifest({
      unchanged: { directoryHash: 'aaa', lastSyncedHash: 'aaa' },
      modified: { directoryHash: 'old', lastSyncedHash: 'old' },
    });

    const result = detectChanges(
      local,
      remote,
      ['unchanged', 'modified', 'local-only'],
      ['unchanged', 'modified'],
    );

    expect(result.get('unchanged')).toBe('unchanged');
    expect(result.get('modified')).toBe('push');
    expect(result.get('local-only')).toBe('new-local');
  });

  it('detects deleted-remote when local entry has lastSyncedHash but skill not in remote', () => {
    const local = makeManifest({
      synced: { directoryHash: 'abc', lastSyncedHash: 'abc' },
    });
    const remote: SyncManifest = { version: 1, lastSync: null, skills: {} };

    const result = detectChanges(local, remote, ['synced'], []);
    expect(result.get('synced')).toBe('deleted-remote');
  });

  it('detects deleted-local when remote entry has lastSyncedHash but skill not in local', () => {
    const local: SyncManifest = { version: 1, lastSync: null, skills: {} };
    const remote = makeManifest({
      synced: { directoryHash: 'abc', lastSyncedHash: 'abc' },
    });

    const result = detectChanges(local, remote, [], ['synced']);
    expect(result.get('synced')).toBe('deleted-local');
  });
});
