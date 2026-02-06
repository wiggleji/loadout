import * as fs from 'node:fs/promises';
import * as path from 'node:path';

import { SyncError } from '../../utils/errors.js';
import { ensureDir, exists, readJson, writeJson, listFiles, removeDir } from '../../utils/index.js';
import type { CloudProvider } from './types.js';
import type { SyncManifest } from '../sync/types.js';

/**
 * iCloud Drive provider — filesystem-based sync via the local iCloud Drive directory.
 *
 * On macOS, iCloud Drive is mounted at ~/Library/Mobile Documents/com~apple~CloudDocs/.
 * Files written there are automatically synced by the OS to all devices signed into
 * the same iCloud account. No API calls needed.
 *
 * Folder structure inside iCloud Drive:
 *   .loadout/
 *   ├── manifest.json
 *   └── skills/
 *       ├── skill-a/
 *       │   └── SKILL.md
 *       └── skill-b/
 *           └── SKILL.md
 */
export class ICloudProvider implements CloudProvider {
  public readonly name = 'icloud';

  private readonly syncDir: string;
  private readonly skillsDir: string;
  private readonly manifestPath: string;

  constructor(icloudDrivePath: string) {
    this.syncDir = path.join(icloudDrivePath, '.loadout');
    this.skillsDir = path.join(this.syncDir, 'skills');
    this.manifestPath = path.join(this.syncDir, 'manifest.json');
  }

  async isAuthenticated(): Promise<boolean> {
    return exists(this.syncDir);
  }

  async listSkills(): Promise<string[]> {
    await this.ensureDirs();

    const dirExists = await exists(this.skillsDir);
    if (!dirExists) return [];

    const entries = await fs.readdir(this.skillsDir, { withFileTypes: true });
    return entries.filter((e) => e.isDirectory()).map((e) => e.name);
  }

  async uploadSkill(name: string, files: Array<{ path: string; content: Buffer }>): Promise<void> {
    const skillDir = path.join(this.skillsDir, name);

    // Remove existing skill directory to ensure clean upload
    if (await exists(skillDir)) {
      await removeDir(skillDir);
    }

    await ensureDir(skillDir);

    for (const file of files) {
      const filePath = path.join(skillDir, file.path);
      await ensureDir(path.dirname(filePath));
      await fs.writeFile(filePath, file.content);
    }
  }

  async downloadSkill(name: string): Promise<Array<{ path: string; content: Buffer }>> {
    const skillDir = path.join(this.skillsDir, name);

    if (!(await exists(skillDir))) {
      throw new SyncError(`Skill "${name}" not found in iCloud Drive`);
    }

    const relativePaths = await listFiles(skillDir);
    const files: Array<{ path: string; content: Buffer }> = [];

    for (const relPath of relativePaths) {
      const absPath = path.join(skillDir, relPath);
      const content = await fs.readFile(absPath);
      files.push({ path: relPath, content });
    }

    return files;
  }

  async deleteSkill(name: string): Promise<void> {
    const skillDir = path.join(this.skillsDir, name);

    if (await exists(skillDir)) {
      await removeDir(skillDir);
    }
  }

  async getManifest(): Promise<SyncManifest | null> {
    if (!(await exists(this.manifestPath))) {
      return null;
    }

    try {
      return await readJson<SyncManifest>(this.manifestPath);
    } catch {
      return null;
    }
  }

  async saveManifest(manifest: SyncManifest): Promise<void> {
    await this.ensureDirs();
    await writeJson(this.manifestPath, manifest);
  }

  private async ensureDirs(): Promise<void> {
    await ensureDir(this.syncDir);
    await ensureDir(this.skillsDir);
  }
}
