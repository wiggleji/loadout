import type { Command } from 'commander';
import chalk from 'chalk';
import * as path from 'node:path';

import { SkillManager, validateSkillDir } from '../../lib/skill/index.js';
import { loadConfig } from '../../lib/config/loader.js';

export function registerValidate(program: Command): void {
  program
    .command('validate [name]')
    .description('Validate skill(s) against Agent Skills spec')
    .action(async (name?: string) => {
      try {
        const config = await loadConfig();
        const manager = new SkillManager(config.skillsDir);

        const skillsToValidate: string[] = [];

        if (name) {
          skillsToValidate.push(name);
        } else {
          const skills = await manager.list();
          skillsToValidate.push(...skills.map((s) => s.name));
        }

        if (skillsToValidate.length === 0) {
          console.log('No skills found to validate.');
          return;
        }

        let allValid = true;

        for (const skillName of skillsToValidate) {
          const dirPath = path.join(config.skillsDir, skillName);
          const result = await validateSkillDir(dirPath);

          if (result.valid) {
            console.log(chalk.green(`✓ ${skillName}`));
          } else {
            console.log(chalk.red(`✗ ${skillName}`));
            allValid = false;
          }

          for (const err of result.errors) {
            console.log(chalk.red(`  error: ${err}`));
          }
          for (const warn of result.warnings) {
            console.log(chalk.yellow(`  warning: ${warn}`));
          }
        }

        if (!allValid) {
          process.exit(1);
        }
      } catch (error) {
        if (error instanceof Error) {
          console.error(error.message);
        }
        process.exit(1);
      }
    });
}
