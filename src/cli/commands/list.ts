import type { Command } from 'commander';

import { SkillManager } from '../../lib/skill/index.js';
import { loadConfig } from '../../lib/config/loader.js';
import { createTable } from '../ui/table.js';

export function registerList(program: Command): void {
  program
    .command('list')
    .description('List local skills')
    .action(async () => {
      try {
        const config = await loadConfig();
        const manager = new SkillManager(config.skillsDir);
        const skills = await manager.list();

        if (skills.length === 0) {
          console.log('No skills found. Use "loadout create <name>" to create one.');
          return;
        }

        const table = createTable(
          ['Name', 'Version', 'Description', 'Tags'],
          skills.map((s) => [
            s.name,
            s.version,
            s.description ?? '',
            s.tags.join(', '),
          ]),
        );

        console.log(table);
      } catch (error) {
        if (error instanceof Error) {
          console.error(error.message);
        }
        process.exit(1);
      }
    });
}
