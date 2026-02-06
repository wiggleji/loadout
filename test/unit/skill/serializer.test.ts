import { describe, it, expect } from 'vitest';

import { parseSkillMd } from '../../../src/lib/skill/parser.js';
import { serializeSkillMd } from '../../../src/lib/skill/serializer.js';
import type { SkillFrontmatter } from '../../../src/lib/skill/types.js';

describe('serializeSkillMd', () => {
  it('round-trips: parse then serialize produces equivalent content', () => {
    const original = `---
name: round-trip
description: Round trip test
version: 1.0.0
tags:
  - alpha
  - beta
globs:
  - "*.ts"
alwaysApply: true
---

# Round Trip

Test instructions here.
`;
    const parsed = parseSkillMd(original);
    const serialized = serializeSkillMd(parsed.frontmatter, parsed.instructions);
    const reparsed = parseSkillMd(serialized);

    expect(reparsed.frontmatter.name).toBe(parsed.frontmatter.name);
    expect(reparsed.frontmatter.description).toBe(parsed.frontmatter.description);
    expect(reparsed.frontmatter.version).toBe(parsed.frontmatter.version);
    expect(reparsed.frontmatter.tags).toEqual(parsed.frontmatter.tags);
    expect(reparsed.frontmatter.globs).toEqual(parsed.frontmatter.globs);
    expect(reparsed.frontmatter.alwaysApply).toBe(parsed.frontmatter.alwaysApply);
    expect(reparsed.instructions).toBe(parsed.instructions);
  });

  it('serializes frontmatter with all fields', () => {
    const fm: SkillFrontmatter = {
      name: 'full-skill',
      description: 'Full description',
      version: '2.0.0',
      author: 'Author Name',
      tags: ['tag1', 'tag2'],
      globs: ['*.ts', '*.js'],
      alwaysApply: true,
      tools: ['tool1'],
      dependencies: ['dep1'],
    };
    const instructions = '# Full Skill\n\nAll fields present.';
    const serialized = serializeSkillMd(fm, instructions);

    expect(serialized).toContain('name: full-skill');
    expect(serialized).toContain('description: Full description');
    expect(serialized).toContain('version: 2.0.0');
    expect(serialized).toContain('author: Author Name');
    expect(serialized).toContain('tag1');
    expect(serialized).toContain('tag2');
    expect(serialized).toContain('alwaysApply: true');
    expect(serialized).toContain('tool1');
    expect(serialized).toContain('dep1');
    expect(serialized).toContain('# Full Skill');
    expect(serialized).toContain('All fields present.');
  });

  it('omits undefined optional fields', () => {
    const fm: SkillFrontmatter = {
      name: 'minimal',
      version: '0.1.0',
      tags: [],
      alwaysApply: false,
    };
    const instructions = '# Minimal Skill';
    const serialized = serializeSkillMd(fm, instructions);

    expect(serialized).toContain('name: minimal');
    expect(serialized).not.toContain('description');
    expect(serialized).not.toContain('author');
    expect(serialized).not.toContain('globs');
    expect(serialized).not.toContain('tools');
    expect(serialized).not.toContain('dependencies');
    // tags should be omitted when empty array
    expect(serialized).not.toContain('tags');
  });

  it('includes alwaysApply even when false', () => {
    const fm: SkillFrontmatter = {
      name: 'test',
      version: '0.1.0',
      tags: [],
      alwaysApply: false,
    };
    const serialized = serializeSkillMd(fm, 'body');
    expect(serialized).toContain('alwaysApply: false');
  });

  it('preserves multiline instructions', () => {
    const fm: SkillFrontmatter = {
      name: 'multiline',
      version: '0.1.0',
      tags: [],
      alwaysApply: false,
    };
    const instructions = '# Title\n\nParagraph one.\n\nParagraph two.\n\n- Item 1\n- Item 2';
    const serialized = serializeSkillMd(fm, instructions);
    const reparsed = parseSkillMd(serialized);

    expect(reparsed.instructions).toBe(instructions);
  });
});
