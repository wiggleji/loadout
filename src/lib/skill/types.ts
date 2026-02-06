import { z } from 'zod';

export const SkillFrontmatterSchema = z.object({
  name: z.string().min(1),
  description: z.string().optional(),
  version: z.string().default('0.1.0'),
  author: z.string().optional(),
  tags: z.array(z.string()).default([]),
  globs: z.array(z.string()).optional(),
  alwaysApply: z.boolean().default(false),
  tools: z.array(z.string()).optional(),
  dependencies: z.array(z.string()).optional(),
});

export type SkillFrontmatter = z.infer<typeof SkillFrontmatterSchema>;

export interface SkillFile {
  path: string;
  content: string;
}

export interface Skill {
  name: string;
  frontmatter: SkillFrontmatter;
  instructions: string;
  files: SkillFile[];
  dirPath: string;
}

export interface SkillSummary {
  name: string;
  description?: string;
  version: string;
  tags: string[];
  dirPath: string;
}
