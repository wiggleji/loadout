import * as os from 'node:os';
import * as path from 'node:path';
import * as fs from 'node:fs/promises';

/**
 * Creates a temporary directory for use in tests.
 * Returns the absolute path to the created directory.
 */
export async function createTempDir(): Promise<string> {
  const prefix = path.join(os.tmpdir(), 'loadout-test-');
  return fs.mkdtemp(prefix);
}

/**
 * Removes a temporary directory and all of its contents.
 */
export async function cleanTempDir(dir: string): Promise<void> {
  await fs.rm(dir, { recursive: true, force: true });
}
