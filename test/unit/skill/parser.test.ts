import { describe, it, expect } from 'vitest';

import { parseSkillMd } from '../../../src/lib/skill/parser.js';
import { ValidationError } from '../../../src/utils/errors.js';

const VALID_SKILL_MD = `---
name: my-skill
description: A useful skill
version: 1.0.0
author: Test Author
tags:
  - testing
  - sample
globs:
  - "*.ts"
  - "*.tsx"
alwaysApply: false
---

# My Skill

This is the instructions body.

## Rules

- Rule one
- Rule two
`;

describe('parseSkillMd', () => {
  it('parses valid SKILL.md content correctly', () => {
    const result = parseSkillMd(VALID_SKILL_MD);
    expect(result).toBeDefined();
    expect(result.frontmatter).toBeDefined();
    expect(result.instructions).toBeDefined();
  });

  it('returns correct frontmatter fields', () => {
    const { frontmatter } = parseSkillMd(VALID_SKILL_MD);
    expect(frontmatter.name).toBe('my-skill');
    expect(frontmatter.description).toBe('A useful skill');
    expect(frontmatter.version).toBe('1.0.0');
    expect(frontmatter.author).toBe('Test Author');
    expect(frontmatter.tags).toEqual(['testing', 'sample']);
    expect(frontmatter.globs).toEqual(['*.ts', '*.tsx']);
    expect(frontmatter.alwaysApply).toBe(false);
  });

  it('returns correct instructions body', () => {
    const { instructions } = parseSkillMd(VALID_SKILL_MD);
    expect(instructions).toContain('# My Skill');
    expect(instructions).toContain('This is the instructions body.');
    expect(instructions).toContain('- Rule one');
    expect(instructions).toContain('- Rule two');
  });

  it('trims whitespace from instructions body', () => {
    const md = `---
name: trim-test
---

   Some content with whitespace

`;
    const { instructions } = parseSkillMd(md);
    expect(instructions).toBe('Some content with whitespace');
  });

  it('throws ValidationError for missing name', () => {
    const md = `---
description: No name here
---

# No Name
`;
    expect(() => parseSkillMd(md)).toThrow(ValidationError);
  });

  it('throws ValidationError with issues for empty name', () => {
    const md = `---
name: ""
---

# Empty Name
`;
    try {
      parseSkillMd(md);
      expect.fail('Should have thrown');
    } catch (error) {
      expect(error).toBeInstanceOf(ValidationError);
      const ve = error as ValidationError;
      expect(ve.issues.length).toBeGreaterThan(0);
      expect(ve.code).toBe('VALIDATION_ERROR');
    }
  });

  it('handles optional fields being absent', () => {
    const md = `---
name: minimal-skill
---

# Minimal
`;
    const { frontmatter } = parseSkillMd(md);
    expect(frontmatter.name).toBe('minimal-skill');
    expect(frontmatter.description).toBeUndefined();
    expect(frontmatter.author).toBeUndefined();
    expect(frontmatter.globs).toBeUndefined();
    expect(frontmatter.tools).toBeUndefined();
    expect(frontmatter.dependencies).toBeUndefined();
  });

  it('defaults version to 0.1.0 if missing', () => {
    const md = `---
name: no-version
---

# No Version
`;
    const { frontmatter } = parseSkillMd(md);
    expect(frontmatter.version).toBe('0.1.0');
  });

  it('defaults tags to empty array if missing', () => {
    const md = `---
name: no-tags
---

# No Tags
`;
    const { frontmatter } = parseSkillMd(md);
    expect(frontmatter.tags).toEqual([]);
  });

  it('defaults alwaysApply to false if missing', () => {
    const md = `---
name: no-always-apply
---

# No AlwaysApply
`;
    const { frontmatter } = parseSkillMd(md);
    expect(frontmatter.alwaysApply).toBe(false);
  });

  it('parses alwaysApply when set to true', () => {
    const md = `---
name: always-apply
alwaysApply: true
---

# Always Apply
`;
    const { frontmatter } = parseSkillMd(md);
    expect(frontmatter.alwaysApply).toBe(true);
  });
});
