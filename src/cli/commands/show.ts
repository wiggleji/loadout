import type { Command } from 'commander';
import chalk from 'chalk';

import { SkillManager } from '../../lib/skill/index.js';
import { loadConfig } from '../../lib/config/loader.js';

export function registerShow(program: Command): void {
  program
    .command('show <name>')
    .description('Show skill details')
    .action(async (name: string) => {
      try {
        const config = await loadConfig();
        const manager = new SkillManager(config.skillsDir);
        const skill = await manager.get(name);

        console.log(chalk.bold(`\n${skill.name}`));
        console.log(chalk.gray('─'.repeat(40)));

        if (skill.frontmatter.description) {
          console.log(`${chalk.cyan('Description:')} ${skill.frontmatter.description}`);
        }
        console.log(`${chalk.cyan('Version:')}     ${skill.frontmatter.version}`);
        if (skill.frontmatter.author) {
          console.log(`${chalk.cyan('Author:')}      ${skill.frontmatter.author}`);
        }
        if (skill.frontmatter.tags.length > 0) {
          console.log(`${chalk.cyan('Tags:')}        ${skill.frontmatter.tags.join(', ')}`);
        }
        if (skill.frontmatter.globs) {
          console.log(`${chalk.cyan('Globs:')}       ${skill.frontmatter.globs.join(', ')}`);
        }
        console.log(`${chalk.cyan('Always Apply:')} ${skill.frontmatter.alwaysApply}`);
        console.log(`${chalk.cyan('Path:')}        ${skill.dirPath}`);

        if (skill.files.length > 0) {
          console.log(`\n${chalk.cyan('Files:')}`);
          for (const f of skill.files) {
            console.log(`  ${f.path}`);
          }
        }

        console.log(`\n${chalk.cyan('Instructions:')}`);
        console.log(skill.instructions);
        console.log();
      } catch (error) {
        if (error instanceof Error) {
          console.error(error.message);
        }
        process.exit(1);
      }
    });
}
