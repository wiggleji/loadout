import * as crypto from 'node:crypto';
import * as fs from 'node:fs/promises';
import * as os from 'node:os';
import * as path from 'node:path';

import { ensureDir, exists } from '../../utils/index.js';

const CREDENTIALS_DIR = path.join(os.homedir(), '.loadout', 'credentials');
const ALGORITHM = 'aes-256-gcm';
const KEY_LENGTH = 32;
const IV_LENGTH = 16;
const SALT_LENGTH = 32;
const PBKDF2_ITERATIONS = 100_000;

function deriveMachineKey(salt: Buffer): Buffer {
  const machineId = `${os.hostname()}:${os.userInfo().username}`;
  return crypto.pbkdf2Sync(machineId, salt, PBKDF2_ITERATIONS, KEY_LENGTH, 'sha512');
}

function encrypt(plaintext: string): Buffer {
  const salt = crypto.randomBytes(SALT_LENGTH);
  const key = deriveMachineKey(salt);
  const iv = crypto.randomBytes(IV_LENGTH);

  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();

  // Format: salt (32) + iv (16) + authTag (16) + encrypted data
  return Buffer.concat([salt, iv, authTag, encrypted]);
}

function decrypt(data: Buffer): string {
  const salt = data.subarray(0, SALT_LENGTH);
  const iv = data.subarray(SALT_LENGTH, SALT_LENGTH + IV_LENGTH);
  const authTag = data.subarray(SALT_LENGTH + IV_LENGTH, SALT_LENGTH + IV_LENGTH + 16);
  const encrypted = data.subarray(SALT_LENGTH + IV_LENGTH + 16);

  const key = deriveMachineKey(salt);

  const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
  decipher.setAuthTag(authTag);

  const decrypted = Buffer.concat([decipher.update(encrypted), decipher.final()]);
  return decrypted.toString('utf8');
}

export class CredentialStore {
  private credentialsDir: string;

  constructor(credentialsDir?: string) {
    this.credentialsDir = credentialsDir ?? CREDENTIALS_DIR;
  }

  private filePath(provider: string): string {
    return path.join(this.credentialsDir, `${provider}.json`);
  }

  async save(provider: string, credentials: Record<string, string>): Promise<void> {
    await ensureDir(this.credentialsDir);

    const plaintext = JSON.stringify(credentials);
    const encrypted = encrypt(plaintext);

    await fs.writeFile(this.filePath(provider), encrypted);
  }

  async load(provider: string): Promise<Record<string, string> | null> {
    const fp = this.filePath(provider);

    if (!(await exists(fp))) {
      return null;
    }

    const data = await fs.readFile(fp);
    const plaintext = decrypt(data);

    return JSON.parse(plaintext) as Record<string, string>;
  }

  async delete(provider: string): Promise<void> {
    const fp = this.filePath(provider);

    if (await exists(fp)) {
      await fs.unlink(fp);
    }
  }

  async exists(provider: string): Promise<boolean> {
    return exists(this.filePath(provider));
  }
}
