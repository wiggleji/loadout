import * as os from 'node:os';
import * as process from 'node:process';

import { readJson, writeJson, exists } from '../../utils/index.js';
import { SyncLockError } from '../../utils/errors.js';

import type { SyncLock } from './types.js';

function isPidAlive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

export async function acquireLock(lockFile: string): Promise<void> {
  const lockExists = await exists(lockFile);

  if (lockExists) {
    try {
      const existing = await readJson<SyncLock>(lockFile);

      if (isPidAlive(existing.pid)) {
        throw new SyncLockError(
          `Sync is already in progress (PID ${existing.pid} on ${existing.hostname}, started at ${existing.timestamp}). ` +
          `If this is stale, delete ${lockFile} and retry.`,
        );
      }

      // Stale lock from a dead process -- clean it up and proceed
    } catch (error) {
      if (error instanceof SyncLockError) {
        throw error;
      }
      // Lock file is corrupted or unreadable -- overwrite it
    }
  }

  const lock: SyncLock = {
    pid: process.pid,
    timestamp: new Date().toISOString(),
    hostname: os.hostname(),
  };

  await writeJson(lockFile, lock);
}

export async function releaseLock(lockFile: string): Promise<void> {
  const lockExists = await exists(lockFile);
  if (lockExists) {
    const { unlink } = await import('node:fs/promises');
    await unlink(lockFile);
  }
}

export async function isLocked(lockFile: string): Promise<boolean> {
  const lockExists = await exists(lockFile);
  if (!lockExists) {
    return false;
  }

  try {
    const existing = await readJson<SyncLock>(lockFile);
    return isPidAlive(existing.pid);
  } catch {
    // Corrupted lock file is not considered a valid lock
    return false;
  }
}
