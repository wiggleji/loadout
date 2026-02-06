export type {
  SyncStatus,
  ManifestEntry,
  SyncManifest,
  SyncResult,
  ConflictInfo,
  SyncErrorInfo,
  SyncLock,
} from './types.js';

export {
  createEmptyManifest,
  loadManifest,
  saveManifest,
  updateManifestEntry,
  removeManifestEntry,
} from './manifest.js';

export { detectChanges } from './differ.js';

export { resolveConflict } from './resolver.js';

export {
  acquireLock,
  releaseLock,
  isLocked,
} from './lock.js';

export { SyncEngine } from './engine.js';
export type { SyncEngineOptions } from './engine.js';
