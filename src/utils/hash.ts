import * as crypto from 'node:crypto';
import * as fs from 'node:fs/promises';
import * as path from 'node:path';

export function hashString(content: string): string {
  return crypto.createHash('sha256').update(content, 'utf8').digest('hex');
}

export async function hashFile(filePath: string): Promise<string> {
  const content = await fs.readFile(filePath);
  return crypto.createHash('sha256').update(content).digest('hex');
}

export async function hashDirectory(dirPath: string): Promise<string> {
  const files = await collectFiles(dirPath);
  const relativePaths = files.map((f) => path.relative(dirPath, f)).sort();

  const hash = crypto.createHash('sha256');

  for (const rel of relativePaths) {
    const abs = path.join(dirPath, rel);
    const content = await fs.readFile(abs);
    hash.update(rel);
    hash.update(content);
  }

  return hash.digest('hex');
}

async function collectFiles(dirPath: string): Promise<string[]> {
  const results: string[] = [];
  const entries = await fs.readdir(dirPath, { withFileTypes: true });

  for (const entry of entries) {
    const fullPath = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      const nested = await collectFiles(fullPath);
      results.push(...nested);
    } else if (entry.isFile()) {
      results.push(fullPath);
    }
  }

  return results;
}
