import * as fs from 'node:fs/promises';
import * as path from 'node:path';
import type { Command } from 'commander';
import chalk from 'chalk';

import { SkillManager } from '../../lib/skill/index.js';
import { loadConfig } from '../../lib/config/loader.js';
import { exportSkill } from '../../lib/export/index.js';
import type { ExportFormat } from '../../lib/export/types.js';
import { ensureDir } from '../../utils/index.js';
import { createSpinner } from '../ui/spinner.js';

export function registerExport(program: Command): void {
  program
    .command('export <format> [names...]')
    .description('Export skills to cursor | copilot | chatgpt | claude-code | codex | gemini-cli')
    .option('-o, --output <dir>', 'Output directory', '.')
    .action(async (format: string, names: string[], opts: { output: string }) => {
      const validFormats: ExportFormat[] = ['cursor', 'copilot', 'chatgpt', 'claude-code', 'codex', 'gemini-cli'];
      if (!validFormats.includes(format as ExportFormat)) {
        console.error(`Invalid format "${format}". Use: ${validFormats.join(', ')}`);
        process.exit(1);
      }

      const spinner = createSpinner(`Exporting to ${format}...`);
      spinner.start();

      try {
        const config = await loadConfig();
        const manager = new SkillManager(config.skillsDir);

        let skillNames = names;
        if (skillNames.length === 0) {
          const skills = await manager.list();
          skillNames = skills.map((s) => s.name);
        }

        if (skillNames.length === 0) {
          spinner.warn('No skills found to export.');
          return;
        }

        const outputDir = path.resolve(opts.output);
        let exported = 0;

        for (const skillName of skillNames) {
          const skill = await manager.get(skillName);
          const result = exportSkill(skill, format as ExportFormat);

          for (const file of result.files) {
            const filePath = path.join(outputDir, file.path);
            await ensureDir(path.dirname(filePath));
            await fs.writeFile(filePath, file.content, 'utf-8');
          }

          exported++;
        }

        spinner.succeed(`Exported ${exported} skill(s) to ${format} format in ${outputDir}`);
      } catch (error) {
        spinner.fail(`Export to ${format} failed`);
        if (error instanceof Error) {
          console.error(error.message);
        }
        process.exit(1);
      }
    });
}
