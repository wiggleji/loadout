import { GoogleOAuth } from '../../lib/auth/google-oauth.js';
import { CredentialStore } from '../../lib/auth/credential-store.js';
import { GoogleDriveProvider } from '../../lib/providers/google-drive.js';
import { ICloudProvider } from '../../lib/providers/icloud.js';
import type { CloudProvider } from '../../lib/providers/types.js';
import type { Config } from '../../lib/config/types.js';

/**
 * Build the configured CloudProvider, auto-refreshing Google tokens if expired.
 */
export async function getCloudProvider(config: Config): Promise<CloudProvider> {
  const store = new CredentialStore();
  const providerName = config.cloudProvider ?? 'google-drive';

  if (providerName === 'google-drive') {
    return getGoogleDriveProvider(config, store);
  }

  if (providerName === 'icloud') {
    return getICloudProvider(store);
  }

  throw new Error(`Unknown provider "${providerName}". Run "loadout login" to set up a provider.`);
}

async function getGoogleDriveProvider(config: Config, store: CredentialStore): Promise<GoogleDriveProvider> {
  const creds = await store.load('google-drive');

  if (!creds || !creds['accessToken'] || !creds['refreshToken']) {
    throw new Error('Not authenticated with Google Drive. Run "loadout login" first.');
  }

  let accessToken = creds['accessToken'];

  // Auto-refresh if the access token has expired (or is about to)
  if (creds['expiresAt'] && GoogleOAuth.isExpired(creds['expiresAt'])) {
    const clientId = config.googleDrive.clientId;
    const clientSecret = config.googleDrive.clientSecret;

    if (!clientId || !clientSecret) {
      throw new Error(
        'Google Drive client ID/secret not configured. Set them with:\n' +
        '  loadout config googleDrive.clientId <your-client-id>\n' +
        '  loadout config googleDrive.clientSecret <your-client-secret>',
      );
    }

    const oauth = new GoogleOAuth({ clientId, clientSecret });
    const refreshed = await oauth.refreshAccessToken(creds['refreshToken']);

    // Persist the refreshed credentials
    await store.save('google-drive', {
      accessToken: refreshed.accessToken,
      refreshToken: refreshed.refreshToken,
      expiresAt: refreshed.expiresAt,
    });

    accessToken = refreshed.accessToken;
  }

  return new GoogleDriveProvider({
    accessToken,
    folderId: config.googleDrive.folderId,
  });
}

async function getICloudProvider(store: CredentialStore): Promise<ICloudProvider> {
  const creds = await store.load('icloud');

  if (!creds || !creds['icloudDrivePath']) {
    throw new Error('iCloud not set up. Run "loadout login" and select iCloud first.');
  }

  return new ICloudProvider(creds['icloudDrivePath']);
}
