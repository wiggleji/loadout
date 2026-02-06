import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import * as fs from 'node:fs/promises';
import * as path from 'node:path';

import { validateSkill, validateSkillDir } from '../../../src/lib/skill/validator.js';
import type { Skill } from '../../../src/lib/skill/types.js';
import { createTempDir, cleanTempDir } from '../../helpers/index.js';

describe('validateSkill', () => {
  it('valid skill passes validation', () => {
    const skill: Skill = {
      name: 'my-skill',
      frontmatter: {
        name: 'my-skill',
        description: 'A valid skill',
        version: '1.0.0',
        tags: ['test'],
        alwaysApply: false,
      },
      instructions: '# My Skill\n\nDo things.',
      files: [],
      dirPath: '/some/path/my-skill',
    };

    const result = validateSkill(skill);
    expect(result.valid).toBe(true);
    expect(result.errors).toHaveLength(0);
    expect(result.warnings).toHaveLength(0);
  });

  it('warns on missing description', () => {
    const skill: Skill = {
      name: 'no-desc',
      frontmatter: {
        name: 'no-desc',
        version: '1.0.0',
        tags: [],
        alwaysApply: false,
      },
      instructions: '# Some instructions',
      files: [],
      dirPath: '/some/path/no-desc',
    };

    const result = validateSkill(skill);
    expect(result.valid).toBe(true);
    expect(result.warnings).toContain('No description provided in frontmatter');
  });

  it('warns on empty instructions', () => {
    const skill: Skill = {
      name: 'empty-body',
      frontmatter: {
        name: 'empty-body',
        description: 'Has description',
        version: '1.0.0',
        tags: [],
        alwaysApply: false,
      },
      instructions: '',
      files: [],
      dirPath: '/some/path/empty-body',
    };

    const result = validateSkill(skill);
    expect(result.valid).toBe(true);
    expect(result.warnings).toContain('SKILL.md has no instructions (empty body)');
  });

  it('warns on whitespace-only instructions', () => {
    const skill: Skill = {
      name: 'ws-body',
      frontmatter: {
        name: 'ws-body',
        description: 'Has description',
        version: '1.0.0',
        tags: [],
        alwaysApply: false,
      },
      instructions: '   \n  \n  ',
      files: [],
      dirPath: '/some/path/ws-body',
    };

    const result = validateSkill(skill);
    expect(result.warnings).toContain('SKILL.md has no instructions (empty body)');
  });

  it('fails when name does not match directory name', () => {
    const skill: Skill = {
      name: 'actual-name',
      frontmatter: {
        name: 'actual-name',
        description: 'Mismatched',
        version: '1.0.0',
        tags: [],
        alwaysApply: false,
      },
      instructions: '# Instructions',
      files: [],
      dirPath: '/some/path/different-dir',
    };

    const result = validateSkill(skill);
    expect(result.valid).toBe(false);
    expect(result.errors.length).toBeGreaterThan(0);
    expect(result.errors[0]).toContain('does not match directory name');
  });

  it('reports both errors and warnings together', () => {
    const skill: Skill = {
      name: 'wrong-name',
      frontmatter: {
        name: 'wrong-name',
        version: '1.0.0',
        tags: [],
        alwaysApply: false,
      },
      instructions: '',
      files: [],
      dirPath: '/some/path/correct-dir',
    };

    const result = validateSkill(skill);
    expect(result.valid).toBe(false);
    expect(result.errors.length).toBeGreaterThan(0);
    expect(result.warnings.length).toBeGreaterThan(0);
  });
});

describe('validateSkillDir', () => {
  let tempDir: string;

  beforeEach(async () => {
    tempDir = await createTempDir();
  });

  afterEach(async () => {
    await cleanTempDir(tempDir);
  });

  it('fails when SKILL.md is missing', async () => {
    const skillDir = path.join(tempDir, 'no-skillmd');
    await fs.mkdir(skillDir, { recursive: true });

    const result = await validateSkillDir(skillDir);
    expect(result.valid).toBe(false);
    expect(result.errors).toContain('SKILL.md not found in skill directory');
  });

  it('validates a proper skill directory', async () => {
    const skillDir = path.join(tempDir, 'good-skill');
    await fs.mkdir(skillDir, { recursive: true });
    await fs.writeFile(
      path.join(skillDir, 'SKILL.md'),
      `---
name: good-skill
description: A good skill
version: 1.0.0
tags: []
alwaysApply: false
---

# Good Skill

Instructions here.
`,
      'utf-8',
    );

    const result = await validateSkillDir(skillDir);
    expect(result.valid).toBe(true);
    expect(result.errors).toHaveLength(0);
  });

  it('detects name mismatch in directory', async () => {
    const skillDir = path.join(tempDir, 'dir-name');
    await fs.mkdir(skillDir, { recursive: true });
    await fs.writeFile(
      path.join(skillDir, 'SKILL.md'),
      `---
name: different-name
version: 1.0.0
---

# Different Name
`,
      'utf-8',
    );

    const result = await validateSkillDir(skillDir);
    expect(result.valid).toBe(false);
    expect(result.errors.some((e) => e.includes('does not match directory name'))).toBe(true);
  });

  it('handles invalid SKILL.md frontmatter', async () => {
    const skillDir = path.join(tempDir, 'bad-yaml');
    await fs.mkdir(skillDir, { recursive: true });
    await fs.writeFile(
      path.join(skillDir, 'SKILL.md'),
      `---
description: missing name
---

# No Name
`,
      'utf-8',
    );

    const result = await validateSkillDir(skillDir);
    expect(result.valid).toBe(false);
    expect(result.errors.some((e) => e.includes('Failed to parse SKILL.md'))).toBe(true);
  });
});
