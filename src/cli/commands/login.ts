import type { Command } from 'commander';
import select from '@inquirer/select';
import input from '@inquirer/input';
import chalk from 'chalk';

import { loadConfig, setConfigValue } from '../../lib/config/loader.js';
import { GoogleOAuth } from '../../lib/auth/google-oauth.js';
import { ICloudAuth } from '../../lib/auth/icloud-auth.js';
import { CredentialStore } from '../../lib/auth/credential-store.js';
import { createSpinner } from '../ui/spinner.js';

const PROVIDER_CHOICES = [
  {
    name: 'Google Drive',
    value: 'google-drive' as const,
    description: 'Sync via Google Drive (OAuth2, works on all platforms)',
  },
  {
    name: 'iCloud',
    value: 'icloud' as const,
    description: 'Sync via iCloud Drive (macOS only, no credentials needed)',
  },
];

export function registerLogin(program: Command): void {
  program
    .command('login')
    .description('Authenticate with a cloud provider')
    .action(async () => {
      try {
        const provider = await select({
          message: 'Which cloud provider do you want to log in to?',
          choices: PROVIDER_CHOICES,
        });

        if (provider === 'google-drive') {
          await loginGoogleDrive();
        } else {
          await loginICloud();
        }
      } catch (error) {
        if (error instanceof Error && error.message.includes('User force closed')) {
          console.log('\nCancelled.');
          return;
        }
        if (error instanceof Error) {
          console.error(error.message);
        }
        process.exit(1);
      }
    });
}

async function loginGoogleDrive(): Promise<void> {
  const config = await loadConfig();
  let clientId = config.googleDrive.clientId;
  let clientSecret = config.googleDrive.clientSecret;

  if (!clientId || !clientSecret) {
    console.log(
      '\nGoogle Drive OAuth credentials are not configured yet.\n' +
      'Follow the setup guide in README.md to create your OAuth credentials,\n' +
      'then enter them below.\n',
    );

    clientId = await input({
      message: 'Google OAuth Client ID:',
      validate: (v) => v.trim().length > 0 || 'Client ID is required',
    });

    clientSecret = await input({
      message: 'Google OAuth Client Secret:',
      validate: (v) => v.trim().length > 0 || 'Client Secret is required',
    });

    // Save so the user doesn't have to enter them again
    await setConfigValue('googleDrive.clientId', clientId.trim());
    await setConfigValue('googleDrive.clientSecret', clientSecret.trim());
  }

  const oauth = new GoogleOAuth({ clientId: clientId.trim(), clientSecret: clientSecret.trim() });

  // authenticate() prints the URL and opens the browser, then waits for callback.
  // Don't start a spinner here — it would obscure the URL output.
  const credentials = await oauth.authenticate();

  const spinner = createSpinner('Saving credentials...');
  spinner.start();

  const store = new CredentialStore();
  await store.save('google-drive', {
    accessToken: credentials.accessToken,
    refreshToken: credentials.refreshToken,
    expiresAt: credentials.expiresAt,
  });

  await setConfigValue('cloudProvider', 'google-drive');

  spinner.succeed(chalk.green('Authenticated with Google Drive'));
}

async function loginICloud(): Promise<void> {
  const spinner = createSpinner('Setting up iCloud Drive...');
  spinner.start();

  const auth = new ICloudAuth();
  const result = await auth.setup();

  const store = new CredentialStore();
  await store.save('icloud', {
    icloudDrivePath: result.icloudDrivePath,
  });

  await setConfigValue('cloudProvider', 'icloud');

  spinner.succeed(chalk.green(`Connected to iCloud Drive at ${result.icloudDrivePath}`));
}
