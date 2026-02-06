import matter from 'gray-matter';

import { SkillFrontmatterSchema } from './types.js';
import type { SkillFrontmatter } from './types.js';
import { ValidationError } from '../../utils/errors.js';

export function parseSkillMd(content: string): { frontmatter: SkillFrontmatter; instructions: string } {
  const { data, content: body } = matter(content);

  const result = SkillFrontmatterSchema.safeParse(data);
  if (!result.success) {
    const issues = result.error.issues.map(
      (i) => `${i.path.join('.')}: ${i.message}`,
    );
    throw new ValidationError(`Invalid SKILL.md frontmatter: ${issues.join(', ')}`, issues);
  }

  return {
    frontmatter: result.data,
    instructions: body.trim(),
  };
}
