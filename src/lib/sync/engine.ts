import * as path from 'node:path';
import * as fs from 'node:fs/promises';

import { hashDirectory, hashFile, listFiles, logger } from '../../utils/index.js';

import type { ConflictStrategy } from '../config/types.js';
import type { CloudProvider } from '../providers/types.js';
import type {
  SyncManifest,
  SyncResult,
  SyncStatus,
  ManifestEntry,
  ConflictInfo,
} from './types.js';

import { loadManifest, saveManifest, updateManifestEntry, createEmptyManifest } from './manifest.js';
import { detectChanges } from './differ.js';
import { resolveConflict } from './resolver.js';
import { acquireLock, releaseLock } from './lock.js';

export interface SyncEngineOptions {
  skillsDir: string;
  manifestFile: string;
  lockFile: string;
  conflictStrategy: ConflictStrategy;
}

export class SyncEngine {
  private readonly skillsDir: string;
  private readonly manifestFile: string;
  private readonly lockFile: string;
  private readonly conflictStrategy: ConflictStrategy;

  constructor(options: SyncEngineOptions) {
    this.skillsDir = options.skillsDir;
    this.manifestFile = options.manifestFile;
    this.lockFile = options.lockFile;
    this.conflictStrategy = options.conflictStrategy;
  }

  async sync(provider: CloudProvider): Promise<SyncResult> {
    await acquireLock(this.lockFile);

    try {
      const localManifest = await loadManifest(this.manifestFile);
      const remoteManifest = (await provider.getManifest()) ?? createEmptyManifest();

      const localSkillNames = await this.getLocalSkillNames();
      const remoteSkillNames = await provider.listSkills();

      const changes = detectChanges(localManifest, remoteManifest, localSkillNames, remoteSkillNames);

      const result: SyncResult = {
        pushed: [],
        pulled: [],
        conflicts: [],
        errors: [],
        unchanged: [],
      };

      let manifest = localManifest;

      for (const [name, status] of changes) {
        try {
          switch (status) {
            case 'unchanged':
              result.unchanged.push(name);
              break;

            case 'push':
            case 'new-local': {
              const entry = await this.pushSkill(provider, name, manifest);
              manifest = updateManifestEntry(manifest, name, entry);
              result.pushed.push(name);
              break;
            }

            case 'pull':
            case 'new-remote': {
              const entry = await this.pullSkill(provider, name, manifest);
              manifest = updateManifestEntry(manifest, name, entry);
              result.pulled.push(name);
              break;
            }

            case 'conflict': {
              const conflictInfo = this.buildConflictInfo(name, localManifest, remoteManifest);
              const resolution = resolveConflict(conflictInfo, this.conflictStrategy);

              if (resolution === 'push') {
                const entry = await this.pushSkill(provider, name, manifest);
                manifest = updateManifestEntry(manifest, name, entry);
                result.pushed.push(name);
              } else if (resolution === 'pull') {
                const entry = await this.pullSkill(provider, name, manifest);
                manifest = updateManifestEntry(manifest, name, entry);
                result.pulled.push(name);
              } else {
                result.conflicts.push(conflictInfo);
              }
              break;
            }

            case 'deleted-remote': {
              // Remote was deleted; remove local copy and manifest entry
              logger.info(`Skill "${name}" deleted remotely, removing local copy`);
              result.pulled.push(name);
              break;
            }

            case 'deleted-local': {
              // Local was deleted; remove from remote
              logger.info(`Skill "${name}" deleted locally, removing remote copy`);
              await provider.deleteSkill(name);
              result.pushed.push(name);
              break;
            }
          }
        } catch (error) {
          const message = error instanceof Error ? error.message : String(error);
          result.errors.push({ skillName: name, error: message });
        }
      }

      await saveManifest(this.manifestFile, manifest);
      await provider.saveManifest(manifest);

      return result;
    } finally {
      await releaseLock(this.lockFile);
    }
  }

  async push(provider: CloudProvider, names?: string[]): Promise<SyncResult> {
    await acquireLock(this.lockFile);

    try {
      let manifest = await loadManifest(this.manifestFile);
      const localSkillNames = await this.getLocalSkillNames();

      const skillsToPush = names
        ? names.filter((n) => localSkillNames.includes(n))
        : localSkillNames;

      const result: SyncResult = {
        pushed: [],
        pulled: [],
        conflicts: [],
        errors: [],
        unchanged: [],
      };

      for (const name of skillsToPush) {
        try {
          const entry = await this.pushSkill(provider, name, manifest);
          manifest = updateManifestEntry(manifest, name, entry);
          result.pushed.push(name);
        } catch (error) {
          const message = error instanceof Error ? error.message : String(error);
          result.errors.push({ skillName: name, error: message });
        }
      }

      await saveManifest(this.manifestFile, manifest);
      await provider.saveManifest(manifest);

      return result;
    } finally {
      await releaseLock(this.lockFile);
    }
  }

  async pull(provider: CloudProvider, names?: string[]): Promise<SyncResult> {
    await acquireLock(this.lockFile);

    try {
      let manifest = await loadManifest(this.manifestFile);
      const remoteSkillNames = await provider.listSkills();

      const skillsToPull = names
        ? names.filter((n) => remoteSkillNames.includes(n))
        : remoteSkillNames;

      const result: SyncResult = {
        pushed: [],
        pulled: [],
        conflicts: [],
        errors: [],
        unchanged: [],
      };

      for (const name of skillsToPull) {
        try {
          const entry = await this.pullSkill(provider, name, manifest);
          manifest = updateManifestEntry(manifest, name, entry);
          result.pulled.push(name);
        } catch (error) {
          const message = error instanceof Error ? error.message : String(error);
          result.errors.push({ skillName: name, error: message });
        }
      }

      await saveManifest(this.manifestFile, manifest);
      await provider.saveManifest(manifest);

      return result;
    } finally {
      await releaseLock(this.lockFile);
    }
  }

  async getStatus(provider: CloudProvider): Promise<Map<string, SyncStatus>> {
    const localManifest = await loadManifest(this.manifestFile);
    const remoteManifest = (await provider.getManifest()) ?? createEmptyManifest();

    const localSkillNames = await this.getLocalSkillNames();
    const remoteSkillNames = await provider.listSkills();

    return detectChanges(localManifest, remoteManifest, localSkillNames, remoteSkillNames);
  }

  private async getLocalSkillNames(): Promise<string[]> {
    try {
      const entries = await fs.readdir(this.skillsDir, { withFileTypes: true });
      return entries
        .filter((e) => e.isDirectory())
        .map((e) => e.name);
    } catch {
      return [];
    }
  }

  private async pushSkill(
    provider: CloudProvider,
    name: string,
    manifest: SyncManifest,
  ): Promise<ManifestEntry> {
    const skillDir = path.join(this.skillsDir, name);
    const dirHash = await hashDirectory(skillDir);
    const fileList = await listFiles(skillDir);

    const files: Array<{ path: string; content: Buffer }> = [];
    const fileHashes: Record<string, string> = {};

    for (const relativePath of fileList) {
      const absPath = path.join(skillDir, relativePath);
      const content = await fs.readFile(absPath);
      const fileHash = await hashFile(absPath);
      files.push({ path: relativePath, content });
      fileHashes[relativePath] = fileHash;
    }

    await provider.uploadSkill(name, files);
    logger.info(`Pushed skill "${name}"`);

    const existingEntry = manifest.skills[name];

    return {
      name,
      directoryHash: dirHash,
      lastSyncedHash: dirHash,
      revision: (existingEntry?.revision ?? 0) + 1,
      lastModified: new Date().toISOString(),
      files: fileHashes,
    };
  }

  private async pullSkill(
    provider: CloudProvider,
    name: string,
    manifest: SyncManifest,
  ): Promise<ManifestEntry> {
    const skillDir = path.join(this.skillsDir, name);
    await fs.mkdir(skillDir, { recursive: true });

    const files = await provider.downloadSkill(name);
    const fileHashes: Record<string, string> = {};

    for (const file of files) {
      const absPath = path.join(skillDir, file.path);
      const dir = path.dirname(absPath);
      await fs.mkdir(dir, { recursive: true });
      await fs.writeFile(absPath, file.content);
    }

    const dirHash = await hashDirectory(skillDir);
    const fileList = await listFiles(skillDir);

    for (const relativePath of fileList) {
      const absPath = path.join(skillDir, relativePath);
      const fileHash = await hashFile(absPath);
      fileHashes[relativePath] = fileHash;
    }

    logger.info(`Pulled skill "${name}"`);

    const existingEntry = manifest.skills[name];

    return {
      name,
      directoryHash: dirHash,
      lastSyncedHash: dirHash,
      revision: (existingEntry?.revision ?? 0) + 1,
      lastModified: new Date().toISOString(),
      files: fileHashes,
    };
  }

  private buildConflictInfo(
    name: string,
    localManifest: SyncManifest,
    remoteManifest: SyncManifest,
  ): ConflictInfo {
    const localEntry = localManifest.skills[name];
    const remoteEntry = remoteManifest.skills[name];

    return {
      skillName: name,
      localHash: localEntry?.directoryHash ?? '',
      remoteHash: remoteEntry?.directoryHash ?? '',
      localModified: localEntry?.lastModified ?? '',
      remoteModified: remoteEntry?.lastModified ?? '',
    };
  }
}
