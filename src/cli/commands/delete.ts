import type { Command } from 'commander';

import { SkillManager } from '../../lib/skill/index.js';
import { loadConfig } from '../../lib/config/loader.js';
import { createSpinner } from '../ui/spinner.js';

export function registerDelete(program: Command): void {
  program
    .command('delete <name>')
    .description('Delete a skill')
    .action(async (name: string) => {
      const spinner = createSpinner(`Deleting skill "${name}"...`);
      spinner.start();

      try {
        const config = await loadConfig();
        const manager = new SkillManager(config.skillsDir);
        await manager.delete(name);
        spinner.succeed(`Deleted skill "${name}"`);
      } catch (error) {
        spinner.fail(`Failed to delete skill "${name}"`);
        if (error instanceof Error) {
          console.error(error.message);
        }
        process.exit(1);
      }
    });
}
