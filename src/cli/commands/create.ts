import type { Command } from 'commander';

import { SkillManager } from '../../lib/skill/index.js';
import { loadConfig } from '../../lib/config/loader.js';
import { createSpinner } from '../ui/spinner.js';

export function registerCreate(program: Command): void {
  program
    .command('create <name>')
    .description('Scaffold a new skill from template')
    .option('-d, --description <desc>', 'Skill description')
    .option('-t, --tags <tags>', 'Comma-separated tags', (val: string) => val.split(','))
    .action(async (name: string, opts: { description?: string; tags?: string[] }) => {
      const spinner = createSpinner(`Creating skill "${name}"...`);
      spinner.start();

      try {
        const config = await loadConfig();
        const manager = new SkillManager(config.skillsDir);
        await manager.init();

        const skill = await manager.create(name, {
          description: opts.description,
          tags: opts.tags,
        });

        spinner.succeed(`Created skill "${name}" at ${skill.dirPath}`);
      } catch (error) {
        spinner.fail(`Failed to create skill "${name}"`);
        if (error instanceof Error) {
          console.error(error.message);
        }
        process.exit(1);
      }
    });
}
