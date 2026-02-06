import matter from 'gray-matter';

import type { SkillFrontmatter } from './types.js';

export function serializeSkillMd(frontmatter: SkillFrontmatter, instructions: string): string {
  // Filter out undefined optional fields for cleaner output
  const cleanData: Record<string, unknown> = { name: frontmatter.name };
  if (frontmatter.description) cleanData['description'] = frontmatter.description;
  cleanData['version'] = frontmatter.version;
  if (frontmatter.author) cleanData['author'] = frontmatter.author;
  if (frontmatter.tags.length > 0) cleanData['tags'] = frontmatter.tags;
  if (frontmatter.globs) cleanData['globs'] = frontmatter.globs;
  cleanData['alwaysApply'] = frontmatter.alwaysApply;
  if (frontmatter.tools) cleanData['tools'] = frontmatter.tools;
  if (frontmatter.dependencies) cleanData['dependencies'] = frontmatter.dependencies;

  return matter.stringify(instructions, cleanData);
}
