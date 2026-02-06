import * as fs from 'node:fs/promises';
import * as path from 'node:path';

import { SkillFrontmatterSchema } from './types.js';
import type { Skill } from './types.js';
import { parseSkillMd } from './parser.js';
import { exists } from '../../utils/index.js';

export interface ValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
}

export function validateSkill(skill: Skill): ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  // Check frontmatter name matches directory name
  const dirName = path.basename(skill.dirPath);
  if (skill.frontmatter.name !== dirName) {
    errors.push(`Skill name "${skill.frontmatter.name}" does not match directory name "${dirName}"`);
  }

  // Validate frontmatter
  const fmResult = SkillFrontmatterSchema.safeParse(skill.frontmatter);
  if (!fmResult.success) {
    for (const issue of fmResult.error.issues) {
      errors.push(`Frontmatter: ${issue.path.join('.')}: ${issue.message}`);
    }
  }

  // Check for empty instructions
  if (!skill.instructions || skill.instructions.trim().length === 0) {
    warnings.push('SKILL.md has no instructions (empty body)');
  }

  // Check for description
  if (!skill.frontmatter.description) {
    warnings.push('No description provided in frontmatter');
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
  };
}

export async function validateSkillDir(dirPath: string): Promise<ValidationResult> {
  const errors: string[] = [];
  const warnings: string[] = [];

  const skillMdPath = path.join(dirPath, 'SKILL.md');
  const skillMdExists = await exists(skillMdPath);

  if (!skillMdExists) {
    return {
      valid: false,
      errors: ['SKILL.md not found in skill directory'],
      warnings: [],
    };
  }

  try {
    const content = await fs.readFile(skillMdPath, 'utf-8');
    const { frontmatter, instructions } = parseSkillMd(content);
    const name = path.basename(dirPath);

    const skill: Skill = {
      name,
      frontmatter,
      instructions,
      files: [],
      dirPath,
    };

    const result = validateSkill(skill);
    errors.push(...result.errors);
    warnings.push(...result.warnings);
  } catch (error) {
    if (error instanceof Error) {
      errors.push(`Failed to parse SKILL.md: ${error.message}`);
    } else {
      errors.push('Failed to parse SKILL.md: unknown error');
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
  };
}
