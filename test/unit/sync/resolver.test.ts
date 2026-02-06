import { describe, it, expect } from 'vitest';

import { resolveConflict } from '../../../src/lib/sync/resolver.js';
import type { ConflictInfo } from '../../../src/lib/sync/types.js';

function makeConflict(overrides?: Partial<ConflictInfo>): ConflictInfo {
  return {
    skillName: 'test-skill',
    localHash: 'local-hash-abc',
    remoteHash: 'remote-hash-xyz',
    localModified: '2025-06-01T10:00:00.000Z',
    remoteModified: '2025-06-01T09:00:00.000Z',
    ...overrides,
  };
}

describe('resolveConflict', () => {
  it('local-wins returns push', () => {
    const conflict = makeConflict();
    const result = resolveConflict(conflict, 'local-wins');
    expect(result).toBe('push');
  });

  it('remote-wins returns pull', () => {
    const conflict = makeConflict();
    const result = resolveConflict(conflict, 'remote-wins');
    expect(result).toBe('pull');
  });

  it('manual returns skip', () => {
    const conflict = makeConflict();
    const result = resolveConflict(conflict, 'manual');
    expect(result).toBe('skip');
  });

  it('last-write-wins returns push when local is newer', () => {
    const conflict = makeConflict({
      localModified: '2025-06-15T12:00:00.000Z',
      remoteModified: '2025-06-15T08:00:00.000Z',
    });
    const result = resolveConflict(conflict, 'last-write-wins');
    expect(result).toBe('push');
  });

  it('last-write-wins returns pull when remote is newer', () => {
    const conflict = makeConflict({
      localModified: '2025-06-15T08:00:00.000Z',
      remoteModified: '2025-06-15T12:00:00.000Z',
    });
    const result = resolveConflict(conflict, 'last-write-wins');
    expect(result).toBe('pull');
  });

  it('last-write-wins returns push when timestamps are equal', () => {
    const sameTime = '2025-06-15T10:00:00.000Z';
    const conflict = makeConflict({
      localModified: sameTime,
      remoteModified: sameTime,
    });
    const result = resolveConflict(conflict, 'last-write-wins');
    // When equal, localTime >= remoteTime is true, so push
    expect(result).toBe('push');
  });
});
