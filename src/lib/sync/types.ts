export type SyncStatus = 'unchanged' | 'push' | 'pull' | 'conflict' | 'new-local' | 'new-remote' | 'deleted-local' | 'deleted-remote';

export interface ManifestEntry {
  name: string;
  directoryHash: string;
  lastSyncedHash: string;
  revision: number;
  lastModified: string;  // ISO timestamp
  files: Record<string, string>;  // relative path -> SHA-256 hash
}

export interface SyncManifest {
  version: number;
  lastSync: string | null;  // ISO timestamp
  skills: Record<string, ManifestEntry>;
}

export interface SyncResult {
  pushed: string[];
  pulled: string[];
  conflicts: ConflictInfo[];
  errors: SyncErrorInfo[];
  unchanged: string[];
}

export interface ConflictInfo {
  skillName: string;
  localHash: string;
  remoteHash: string;
  localModified: string;
  remoteModified: string;
}

export interface SyncErrorInfo {
  skillName: string;
  error: string;
}

export interface SyncLock {
  pid: number;
  timestamp: string;
  hostname: string;
}
