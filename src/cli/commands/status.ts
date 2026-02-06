import type { Command } from 'commander';
import chalk from 'chalk';

import { loadConfig } from '../../lib/config/loader.js';
import { MANIFEST_FILE, SYNC_LOCK_FILE } from '../../lib/config/defaults.js';
import { SyncEngine } from '../../lib/sync/engine.js';
import { getCloudProvider } from '../helpers/get-provider.js';
import { createTable } from '../ui/table.js';

export function registerStatus(program: Command): void {
  program
    .command('status')
    .description('Show sync status and conflicts')
    .action(async () => {
      try {
        const config = await loadConfig();
        const provider = await getCloudProvider(config);

        const engine = new SyncEngine({
          skillsDir: config.skillsDir,
          manifestFile: MANIFEST_FILE,
          lockFile: SYNC_LOCK_FILE,
          conflictStrategy: config.conflictStrategy,
        });

        const statusMap = await engine.getStatus(provider);

        if (statusMap.size === 0) {
          console.log('No skills found.');
          return;
        }

        const colorize = (status: string): string => {
          switch (status) {
            case 'push': return chalk.green(status);
            case 'pull': return chalk.blue(status);
            case 'conflict': return chalk.red(status);
            case 'new-local': return chalk.green(status);
            case 'new-remote': return chalk.blue(status);
            case 'deleted-local': return chalk.yellow(status);
            case 'deleted-remote': return chalk.yellow(status);
            default: return chalk.gray(status);
          }
        };

        const rows = [...statusMap.entries()].map(([name, status]) => [name, colorize(status)]);
        console.log(createTable(['Skill', 'Status'], rows));
      } catch (error) {
        if (error instanceof Error) {
          console.error(error.message);
        }
        process.exit(1);
      }
    });
}
