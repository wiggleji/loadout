import * as os from 'node:os';
import * as path from 'node:path';

import { AuthError } from '../../utils/errors.js';
import { exists } from '../../utils/index.js';

const ICLOUD_DRIVE_BASE = path.join(
  os.homedir(),
  'Library',
  'Mobile Documents',
  'com~apple~CloudDocs',
);

export interface ICloudSetupResult {
  icloudDrivePath: string;
}

/**
 * iCloud "auth" — no credentials needed.
 * Verifies macOS platform and that iCloud Drive directory exists.
 */
export class ICloudAuth {
  /**
   * Returns the iCloud Drive path if on macOS and iCloud Drive is set up.
   * Throws AuthError on non-macOS or if iCloud Drive directory is missing.
   */
  async setup(): Promise<ICloudSetupResult> {
    if (process.platform !== 'darwin') {
      throw new AuthError(
        'iCloud sync is only supported on macOS. ' +
        'On Windows and Linux, use Google Drive instead.',
      );
    }

    const driveExists = await exists(ICLOUD_DRIVE_BASE);
    if (!driveExists) {
      throw new AuthError(
        `iCloud Drive directory not found at ${ICLOUD_DRIVE_BASE}. ` +
        'Make sure you are signed into iCloud and iCloud Drive is enabled in System Settings.',
      );
    }

    return { icloudDrivePath: ICLOUD_DRIVE_BASE };
  }

  static getICloudDrivePath(): string {
    return ICLOUD_DRIVE_BASE;
  }
}
