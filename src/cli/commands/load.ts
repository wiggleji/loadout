import * as fs from 'node:fs/promises';
import * as path from 'node:path';
import type { Command } from 'commander';
import chalk from 'chalk';
import select from '@inquirer/select';

import { SkillManager } from '../../lib/skill/index.js';
import { loadConfig } from '../../lib/config/loader.js';
import { exportSkill } from '../../lib/export/index.js';
import type { ExportFormat } from '../../lib/export/types.js';
import { ensureDir } from '../../utils/index.js';
import { createSpinner } from '../ui/spinner.js';

const TOOL_CHOICES = [
  {
    name: 'Claude Code',
    value: 'claude-code' as ExportFormat,
    description: 'Generates CLAUDE.md in current directory',
  },
  {
    name: 'Codex (OpenAI)',
    value: 'codex' as ExportFormat,
    description: 'Generates AGENTS.md in current directory',
  },
  {
    name: 'Gemini CLI',
    value: 'gemini-cli' as ExportFormat,
    description: 'Generates GEMINI.md in current directory',
  },
  {
    name: 'Cursor',
    value: 'cursor' as ExportFormat,
    description: 'Generates .cursor/rules/{name}.mdc',
  },
  {
    name: 'GitHub Copilot',
    value: 'copilot' as ExportFormat,
    description: 'Generates .github/instructions/{name}.instructions.md',
  },
  {
    name: 'ChatGPT',
    value: 'chatgpt' as ExportFormat,
    description: 'Generates chatgpt-instructions/{name}.md',
  },
];

export function registerLoad(program: Command): void {
  program
    .command('load [names...]')
    .description('Load skills into an AI tool (interactive selection)')
    .option('-o, --output <dir>', 'Output directory', '.')
    .action(async (names: string[], opts: { output: string }) => {
      try {
        const config = await loadConfig();
        const manager = new SkillManager(config.skillsDir);

        let skillNames = names;
        if (skillNames.length === 0) {
          const skills = await manager.list();
          skillNames = skills.map((s) => s.name);
        }

        if (skillNames.length === 0) {
          console.log('No skills found. Use "loadout create <name>" to create one.');
          return;
        }

        console.log(chalk.cyan(`\nSkills to load: ${skillNames.join(', ')}\n`));

        const format = await select({
          message: 'Which AI tool do you want to load skills into?',
          choices: TOOL_CHOICES,
        });

        const spinner = createSpinner(`Loading into ${format}...`);
        spinner.start();

        const outputDir = path.resolve(opts.output);
        const writtenFiles: string[] = [];

        for (const skillName of skillNames) {
          const skill = await manager.get(skillName);
          const result = exportSkill(skill, format);

          for (const file of result.files) {
            const filePath = path.join(outputDir, file.path);
            await ensureDir(path.dirname(filePath));
            await fs.writeFile(filePath, file.content, 'utf-8');
            writtenFiles.push(file.path);
          }
        }

        spinner.succeed(`Loaded ${skillNames.length} skill(s) into ${format}`);
        for (const f of writtenFiles) {
          console.log(chalk.gray(`  ${f}`));
        }
        console.log();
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
