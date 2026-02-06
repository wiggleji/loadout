import * as fs from 'node:fs/promises';
import * as path from 'node:path';
import type { Command } from 'commander';

import { SkillManager } from '../../lib/skill/index.js';
import { loadConfig } from '../../lib/config/loader.js';
import { exists, copyDir } from '../../utils/index.js';
import { createSpinner } from '../ui/spinner.js';

export function registerImport(program: Command): void {
  program
    .command('import <path>')
    .description('Import a skill from a directory')
    .action(async (importPath: string) => {
      const resolvedPath = path.resolve(importPath);
      const skillName = path.basename(resolvedPath);
      const spinner = createSpinner(`Importing skill "${skillName}"...`);
      spinner.start();

      try {
        // Verify source exists and has SKILL.md
        if (!(await exists(resolvedPath))) {
          throw new Error(`Directory not found: ${resolvedPath}`);
        }

        const skillMdPath = path.join(resolvedPath, 'SKILL.md');
        if (!(await exists(skillMdPath))) {
          throw new Error(`SKILL.md not found in ${resolvedPath}`);
        }

        const config = await loadConfig();
        const manager = new SkillManager(config.skillsDir);
        await manager.init();

        const destDir = path.join(config.skillsDir, skillName);
        if (await exists(destDir)) {
          throw new Error(`Skill "${skillName}" already exists. Delete it first.`);
        }

        await copyDir(resolvedPath, destDir);
        spinner.succeed(`Imported skill "${skillName}" from ${resolvedPath}`);
      } catch (error) {
        spinner.fail(`Failed to import skill "${skillName}"`);
        if (error instanceof Error) {
          console.error(error.message);
        }
        process.exit(1);
      }
    });
}
