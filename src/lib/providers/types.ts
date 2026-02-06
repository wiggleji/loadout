export interface CloudProvider {
  name: string;
  isAuthenticated(): Promise<boolean>;
  listSkills(): Promise<string[]>;
  uploadSkill(name: string, files: Array<{ path: string; content: Buffer }>): Promise<void>;
  downloadSkill(name: string): Promise<Array<{ path: string; content: Buffer }>>;
  deleteSkill(name: string): Promise<void>;
  getManifest(): Promise<import('../sync/types.js').SyncManifest | null>;
  saveManifest(manifest: import('../sync/types.js').SyncManifest): Promise<void>;
}
