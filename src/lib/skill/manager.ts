import * as fs from 'node:fs/promises';
import * as path from 'node:path';

import type { Skill, SkillFrontmatter, SkillSummary, SkillFile } from './types.js';
import { parseSkillMd } from './parser.js';
import { serializeSkillMd } from './serializer.js';
import { ensureDir, exists, removeDir, listFiles } from '../../utils/index.js';
import { SkillNotFoundError, SkillExistsError } from '../../utils/errors.js';
import { SKILLS_DIR } from '../config/defaults.js';

export class SkillManager {
  private skillsDir: string;

  constructor(skillsDir: string = SKILLS_DIR) {
    this.skillsDir = skillsDir;
  }

  async init(): Promise<void> {
    await ensureDir(this.skillsDir);
  }

  async create(
    name: string,
    options?: { description?: string; tags?: string[] },
  ): Promise<Skill> {
    const skillDir = path.join(this.skillsDir, name);

    if (await exists(skillDir)) {
      throw new SkillExistsError(`Skill "${name}" already exists`);
    }

    // Create directory structure
    await ensureDir(skillDir);
    await ensureDir(path.join(skillDir, 'scripts'));
    await ensureDir(path.join(skillDir, 'references'));
    await ensureDir(path.join(skillDir, 'assets'));

    const frontmatter: SkillFrontmatter = {
      name,
      description: options?.description ?? `${name} skill`,
      version: '0.1.0',
      tags: options?.tags ?? [],
      alwaysApply: false,
    };

    const instructions = `# ${name}\n\nAdd your skill instructions here.\n`;
    const content = serializeSkillMd(frontmatter, instructions);

    await fs.writeFile(path.join(skillDir, 'SKILL.md'), content, 'utf-8');

    return {
      name,
      frontmatter,
      instructions,
      files: [],
      dirPath: skillDir,
    };
  }

  async list(): Promise<SkillSummary[]> {
    const dirExists = await exists(this.skillsDir);
    if (!dirExists) return [];

    const entries = await fs.readdir(this.skillsDir, { withFileTypes: true });
    const summaries: SkillSummary[] = [];

    for (const entry of entries) {
      if (!entry.isDirectory()) continue;

      const skillDir = path.join(this.skillsDir, entry.name);
      const skillMdPath = path.join(skillDir, 'SKILL.md');

      if (!(await exists(skillMdPath))) continue;

      try {
        const content = await fs.readFile(skillMdPath, 'utf-8');
        const { frontmatter } = parseSkillMd(content);
        summaries.push({
          name: entry.name,
          description: frontmatter.description,
          version: frontmatter.version,
          tags: frontmatter.tags,
          dirPath: skillDir,
        });
      } catch {
        // Skip skills that fail to parse
        summaries.push({
          name: entry.name,
          version: 'unknown',
          tags: [],
          dirPath: skillDir,
        });
      }
    }

    return summaries.sort((a, b) => a.name.localeCompare(b.name));
  }

  async get(name: string): Promise<Skill> {
    const skillDir = path.join(this.skillsDir, name);

    if (!(await exists(skillDir))) {
      throw new SkillNotFoundError(`Skill "${name}" not found`);
    }

    const skillMdPath = path.join(skillDir, 'SKILL.md');
    if (!(await exists(skillMdPath))) {
      throw new SkillNotFoundError(`SKILL.md not found for skill "${name}"`);
    }

    const content = await fs.readFile(skillMdPath, 'utf-8');
    const { frontmatter, instructions } = parseSkillMd(content);

    // Collect all files in the skill directory
    const allFiles = await listFiles(skillDir);
    const files: SkillFile[] = [];

    for (const relPath of allFiles) {
      if (relPath === 'SKILL.md') continue;
      const filePath = path.join(skillDir, relPath);
      const fileContent = await fs.readFile(filePath, 'utf-8');
      files.push({ path: relPath, content: fileContent });
    }

    return {
      name,
      frontmatter,
      instructions,
      files,
      dirPath: skillDir,
    };
  }

  async delete(name: string): Promise<void> {
    const skillDir = path.join(this.skillsDir, name);

    if (!(await exists(skillDir))) {
      throw new SkillNotFoundError(`Skill "${name}" not found`);
    }

    await removeDir(skillDir);
  }

  async exists(name: string): Promise<boolean> {
    const skillDir = path.join(this.skillsDir, name);
    return exists(skillDir);
  }

  async update(
    name: string,
    frontmatterUpdate: Partial<SkillFrontmatter>,
    instructions?: string,
  ): Promise<Skill> {
    const skill = await this.get(name);

    const updatedFrontmatter: SkillFrontmatter = {
      ...skill.frontmatter,
      ...frontmatterUpdate,
    };

    const updatedInstructions = instructions ?? skill.instructions;
    const content = serializeSkillMd(updatedFrontmatter, updatedInstructions);

    const skillMdPath = path.join(skill.dirPath, 'SKILL.md');
    await fs.writeFile(skillMdPath, content, 'utf-8');

    return {
      ...skill,
      frontmatter: updatedFrontmatter,
      instructions: updatedInstructions,
    };
  }
}
