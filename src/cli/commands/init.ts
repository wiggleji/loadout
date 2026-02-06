import type { Command } from 'commander';

import { LOADOUT_DIR, SKILLS_DIR } from '../../lib/config/defaults.js';
import { ensureDir } from '../../utils/index.js';
import { saveConfig } from '../../lib/config/loader.js';
import { DEFAULT_CONFIG } from '../../lib/config/defaults.js';
import { createSpinner } from '../ui/spinner.js';

export function registerInit(program: Command): void {
  program
    .command('init')
    .description('Initialize ~/.loadout/ directory')
    .action(async () => {
      const spinner = createSpinner('Initializing loadout...');
      spinner.start();

      try {
        await ensureDir(LOADOUT_DIR);
        await ensureDir(SKILLS_DIR);
        await saveConfig(DEFAULT_CONFIG);
        spinner.succeed(`Initialized loadout at ${LOADOUT_DIR}`);
      } catch (error) {
        spinner.fail('Failed to initialize loadout');
        if (error instanceof Error) {
          console.error(error.message);
        }
        process.exit(1);
      }
    });
}
