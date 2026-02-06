import type { Command } from 'commander';
import select from '@inquirer/select';

import { CredentialStore } from '../../lib/auth/credential-store.js';
import { createSpinner } from '../ui/spinner.js';

const PROVIDER_CHOICES = [
  {
    name: 'Google Drive',
    value: 'google-drive' as const,
    description: 'Remove Google Drive OAuth credentials',
  },
  {
    name: 'iCloud',
    value: 'icloud' as const,
    description: 'Remove iCloud Drive configuration',
  },
];

export function registerLogout(program: Command): void {
  program
    .command('logout')
    .description('Remove credentials for a cloud provider')
    .action(async () => {
      try {
        const provider = await select({
          message: 'Which cloud provider do you want to log out from?',
          choices: PROVIDER_CHOICES,
        });

        const spinner = createSpinner(`Removing ${provider} credentials...`);
        spinner.start();

        const store = new CredentialStore();
        await store.delete(provider);
        spinner.succeed(`Logged out from ${provider === 'google-drive' ? 'Google Drive' : 'iCloud'}`);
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
