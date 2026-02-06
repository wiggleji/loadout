import type { Command } from 'commander';
import chalk from 'chalk';

import { loadConfig } from '../../lib/config/loader.js';
import { MANIFEST_FILE, SYNC_LOCK_FILE } from '../../lib/config/defaults.js';
import { SyncEngine } from '../../lib/sync/engine.js';
import { getCloudProvider } from '../helpers/get-provider.js';
import { createSpinner } from '../ui/spinner.js';

export function registerSync(program: Command): void {
  program
    .command('sync')
    .description('Bidirectional sync with cloud')
    .action(async () => {
      const spinner = createSpinner('Syncing...');
      spinner.start();

      try {
        const config = await loadConfig();
        const provider = await getCloudProvider(config);
        const engine = new SyncEngine({
          skillsDir: config.skillsDir,
          manifestFile: MANIFEST_FILE,
          lockFile: SYNC_LOCK_FILE,
          conflictStrategy: config.conflictStrategy,
        });

        const result = await engine.sync(provider);

        spinner.succeed('Sync complete');
        if (result.pushed.length > 0) console.log(chalk.green(`  Pushed: ${result.pushed.join(', ')}`));
        if (result.pulled.length > 0) console.log(chalk.blue(`  Pulled: ${result.pulled.join(', ')}`));
        if (result.conflicts.length > 0) console.log(chalk.yellow(`  Conflicts: ${result.conflicts.map(c => c.skillName).join(', ')}`));
        if (result.errors.length > 0) console.log(chalk.red(`  Errors: ${result.errors.map(e => `${e.skillName}: ${e.error}`).join(', ')}`));
      } catch (error) {
        spinner.fail('Sync failed');
        if (error instanceof Error) {
          console.error(error.message);
        }
        process.exit(1);
      }
    });
}

export function registerPush(program: Command): void {
  program
    .command('push [names...]')
    .description('Push skills to cloud')
    .action(async (names: string[]) => {
      const spinner = createSpinner('Pushing...');
      spinner.start();

      try {
        const config = await loadConfig();
        const provider = await getCloudProvider(config);
        const engine = new SyncEngine({
          skillsDir: config.skillsDir,
          manifestFile: MANIFEST_FILE,
          lockFile: SYNC_LOCK_FILE,
          conflictStrategy: config.conflictStrategy,
        });

        const result = await engine.push(provider, names.length > 0 ? names : undefined);
        spinner.succeed(`Pushed: ${result.pushed.join(', ') || 'nothing to push'}`);
      } catch (error) {
        spinner.fail('Push failed');
        if (error instanceof Error) {
          console.error(error.message);
        }
        process.exit(1);
      }
    });
}

export function registerPull(program: Command): void {
  program
    .command('pull [names...]')
    .description('Pull skills from cloud')
    .action(async (names: string[]) => {
      const spinner = createSpinner('Pulling...');
      spinner.start();

      try {
        const config = await loadConfig();
        const provider = await getCloudProvider(config);
        const engine = new SyncEngine({
          skillsDir: config.skillsDir,
          manifestFile: MANIFEST_FILE,
          lockFile: SYNC_LOCK_FILE,
          conflictStrategy: config.conflictStrategy,
        });

        const result = await engine.pull(provider, names.length > 0 ? names : undefined);
        spinner.succeed(`Pulled: ${result.pulled.join(', ') || 'nothing to pull'}`);
      } catch (error) {
        spinner.fail('Pull failed');
        if (error instanceof Error) {
          console.error(error.message);
        }
        process.exit(1);
      }
    });
}
