import { google } from 'googleapis';
import { Readable } from 'node:stream';

import { SyncError } from '../../utils/errors.js';
import type { CloudProvider } from './types.js';
import type { SyncManifest } from '../sync/types.js';

const SYNC_FOLDER_NAME = 'loadout-sync';
const SKILLS_FOLDER_NAME = 'skills';
const MANIFEST_FILE_NAME = 'manifest.json';

interface GoogleDriveProviderOptions {
  accessToken: string;
  folderId?: string;
}

export class GoogleDriveProvider implements CloudProvider {
  public readonly name = 'google-drive';

  private accessToken: string;
  private folderId: string | undefined;
  private drive: ReturnType<typeof google.drive>;

  private syncFolderId: string | null = null;
  private skillsFolderId: string | null = null;

  constructor(options: GoogleDriveProviderOptions) {
    this.accessToken = options.accessToken;
    this.folderId = options.folderId;

    const auth = new google.auth.OAuth2();
    auth.setCredentials({ access_token: this.accessToken });

    this.drive = google.drive({ version: 'v3', auth });
  }

  async isAuthenticated(): Promise<boolean> {
    try {
      await this.drive.files.list({
        pageSize: 1,
        fields: 'files(id)',
      });
      return true;
    } catch {
      return false;
    }
  }

  async listSkills(): Promise<string[]> {
    const skillsFolderId = await this.getSkillsFolderId();
    if (!skillsFolderId) {
      return [];
    }

    const response = await this.drive.files.list({
      q: `'${skillsFolderId}' in parents and mimeType = 'application/vnd.google-apps.folder' and trashed = false`,
      fields: 'files(id, name)',
      pageSize: 1000,
    });

    return (response.data.files ?? []).map((f) => f.name!).sort();
  }

  async uploadSkill(name: string, files: Array<{ path: string; content: Buffer }>): Promise<void> {
    const skillsFolderId = await this.ensureSkillsFolderExists();

    // Find or create the skill folder
    let skillFolderId = await this.findFolder(name, skillsFolderId);
    if (skillFolderId) {
      // Delete existing files within the skill folder before re-uploading
      await this.deleteAllFilesInFolder(skillFolderId);
    } else {
      skillFolderId = await this.createFolder(name, skillsFolderId);
    }

    // Upload each file, creating subfolders as needed
    for (const file of files) {
      const parts = file.path.split('/');
      let parentId = skillFolderId;

      // Create intermediate folders
      for (let i = 0; i < parts.length - 1; i++) {
        const folderName = parts[i]!;
        let existingId = await this.findFolder(folderName, parentId);
        if (!existingId) {
          existingId = await this.createFolder(folderName, parentId);
        }
        parentId = existingId;
      }

      const fileName = parts[parts.length - 1]!;
      const stream = new Readable();
      stream.push(file.content);
      stream.push(null);

      await this.drive.files.create({
        requestBody: {
          name: fileName,
          parents: [parentId],
        },
        media: {
          body: stream,
        },
        fields: 'id',
      });
    }
  }

  async downloadSkill(name: string): Promise<Array<{ path: string; content: Buffer }>> {
    const skillsFolderId = await this.getSkillsFolderId();
    if (!skillsFolderId) {
      throw new SyncError(`Skills folder not found on Google Drive`);
    }

    const skillFolderId = await this.findFolder(name, skillsFolderId);
    if (!skillFolderId) {
      throw new SyncError(`Skill "${name}" not found on Google Drive`);
    }

    const files: Array<{ path: string; content: Buffer }> = [];
    await this.downloadFolderRecursive(skillFolderId, '', files);
    return files;
  }

  async deleteSkill(name: string): Promise<void> {
    const skillsFolderId = await this.getSkillsFolderId();
    if (!skillsFolderId) {
      return;
    }

    const skillFolderId = await this.findFolder(name, skillsFolderId);
    if (skillFolderId) {
      await this.drive.files.delete({ fileId: skillFolderId });
    }
  }

  async getManifest(): Promise<SyncManifest | null> {
    const syncFolderId = await this.getSyncFolderId();
    if (!syncFolderId) {
      return null;
    }

    const response = await this.drive.files.list({
      q: `'${syncFolderId}' in parents and name = '${MANIFEST_FILE_NAME}' and trashed = false`,
      fields: 'files(id, name)',
      pageSize: 1,
    });

    const manifestFile = response.data.files?.[0];
    if (!manifestFile?.id) {
      return null;
    }

    const fileResponse = await this.drive.files.get(
      { fileId: manifestFile.id, alt: 'media' },
      { responseType: 'text' },
    );

    return JSON.parse(fileResponse.data as string) as SyncManifest;
  }

  async saveManifest(manifest: SyncManifest): Promise<void> {
    const syncFolderId = await this.ensureSyncFolderExists();

    const content = JSON.stringify(manifest, null, 2);
    const stream = new Readable();
    stream.push(content);
    stream.push(null);

    // Check if manifest file already exists
    const response = await this.drive.files.list({
      q: `'${syncFolderId}' in parents and name = '${MANIFEST_FILE_NAME}' and trashed = false`,
      fields: 'files(id)',
      pageSize: 1,
    });

    const existingFile = response.data.files?.[0];

    if (existingFile?.id) {
      // Update existing manifest
      const updateStream = new Readable();
      updateStream.push(content);
      updateStream.push(null);

      await this.drive.files.update({
        fileId: existingFile.id,
        media: {
          mimeType: 'application/json',
          body: updateStream,
        },
      });
    } else {
      // Create new manifest
      await this.drive.files.create({
        requestBody: {
          name: MANIFEST_FILE_NAME,
          parents: [syncFolderId],
          mimeType: 'application/json',
        },
        media: {
          mimeType: 'application/json',
          body: stream,
        },
        fields: 'id',
      });
    }
  }

  // ---------------------------------------------------------------
  // Internal helpers
  // ---------------------------------------------------------------

  private async ensureSyncFolder(): Promise<{ syncFolderId: string; skillsFolderId: string }> {
    const syncFolderId = await this.ensureSyncFolderExists();
    const skillsFolderId = await this.ensureSkillsFolderExists();
    return { syncFolderId, skillsFolderId };
  }

  private async ensureSyncFolderExists(): Promise<string> {
    if (this.syncFolderId) {
      return this.syncFolderId;
    }

    const parentId = this.folderId ?? 'root';
    let folderId = await this.findFolder(SYNC_FOLDER_NAME, parentId);

    if (!folderId) {
      folderId = await this.createFolder(SYNC_FOLDER_NAME, parentId);
    }

    this.syncFolderId = folderId;
    return folderId;
  }

  private async ensureSkillsFolderExists(): Promise<string> {
    if (this.skillsFolderId) {
      return this.skillsFolderId;
    }

    const syncFolderId = await this.ensureSyncFolderExists();
    let folderId = await this.findFolder(SKILLS_FOLDER_NAME, syncFolderId);

    if (!folderId) {
      folderId = await this.createFolder(SKILLS_FOLDER_NAME, syncFolderId);
    }

    this.skillsFolderId = folderId;
    return folderId;
  }

  private async getSyncFolderId(): Promise<string | null> {
    if (this.syncFolderId) {
      return this.syncFolderId;
    }

    const parentId = this.folderId ?? 'root';
    const folderId = await this.findFolder(SYNC_FOLDER_NAME, parentId);
    if (folderId) {
      this.syncFolderId = folderId;
    }
    return folderId;
  }

  private async getSkillsFolderId(): Promise<string | null> {
    if (this.skillsFolderId) {
      return this.skillsFolderId;
    }

    const syncFolderId = await this.getSyncFolderId();
    if (!syncFolderId) {
      return null;
    }

    const folderId = await this.findFolder(SKILLS_FOLDER_NAME, syncFolderId);
    if (folderId) {
      this.skillsFolderId = folderId;
    }
    return folderId;
  }

  private async findFolder(name: string, parentId: string): Promise<string | null> {
    const response = await this.drive.files.list({
      q: `'${parentId}' in parents and name = '${name}' and mimeType = 'application/vnd.google-apps.folder' and trashed = false`,
      fields: 'files(id)',
      pageSize: 1,
    });

    return response.data.files?.[0]?.id ?? null;
  }

  private async createFolder(name: string, parentId: string): Promise<string> {
    const response = await this.drive.files.create({
      requestBody: {
        name,
        mimeType: 'application/vnd.google-apps.folder',
        parents: [parentId],
      },
      fields: 'id',
    });

    const id = response.data.id;
    if (!id) {
      throw new SyncError(`Failed to create folder "${name}" on Google Drive`);
    }
    return id;
  }

  private async deleteAllFilesInFolder(folderId: string): Promise<void> {
    const response = await this.drive.files.list({
      q: `'${folderId}' in parents and trashed = false`,
      fields: 'files(id)',
      pageSize: 1000,
    });

    for (const file of response.data.files ?? []) {
      if (file.id) {
        await this.drive.files.delete({ fileId: file.id });
      }
    }
  }

  private async downloadFolderRecursive(
    folderId: string,
    pathPrefix: string,
    results: Array<{ path: string; content: Buffer }>,
  ): Promise<void> {
    const response = await this.drive.files.list({
      q: `'${folderId}' in parents and trashed = false`,
      fields: 'files(id, name, mimeType)',
      pageSize: 1000,
    });

    for (const file of response.data.files ?? []) {
      const filePath = pathPrefix ? `${pathPrefix}/${file.name!}` : file.name!;

      if (file.mimeType === 'application/vnd.google-apps.folder') {
        await this.downloadFolderRecursive(file.id!, filePath, results);
      } else {
        const fileResponse = await this.drive.files.get(
          { fileId: file.id!, alt: 'media' },
          { responseType: 'arraybuffer' },
        );

        results.push({
          path: filePath,
          content: Buffer.from(fileResponse.data as ArrayBuffer),
        });
      }
    }
  }
}
