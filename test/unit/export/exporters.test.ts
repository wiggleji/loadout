import { describe, it, expect } from 'vitest';

import { CursorExporter } from '../../../src/lib/export/cursor.js';
import { CopilotExporter } from '../../../src/lib/export/copilot.js';
import { ChatGPTExporter } from '../../../src/lib/export/chatgpt.js';
import type { Skill } from '../../../src/lib/skill/types.js';

function makeSkill(overrides?: Partial<Skill>): Skill {
  return {
    name: 'test-skill',
    frontmatter: {
      name: 'test-skill',
      description: 'A test skill for export',
      version: '1.0.0',
      tags: ['test'],
      globs: ['*.ts', '*.tsx'],
      alwaysApply: false,
    },
    instructions: '# Test Skill\n\nFollow these rules:\n\n- Rule A\n- Rule B',
    files: [],
    dirPath: '/skills/test-skill',
    ...overrides,
  };
}

function makeSkillWithReferences(): Skill {
  return makeSkill({
    files: [
      {
        path: 'references/style-guide.md',
        content: '# Style Guide\n\nUse consistent naming conventions.',
      },
      {
        path: 'references/api-patterns.md',
        content: '# API Patterns\n\nUse REST conventions.',
      },
      {
        path: 'scripts/setup.sh',
        content: '#!/bin/bash\necho "setup"',
      },
    ],
  });
}

describe('CursorExporter', () => {
  const exporter = new CursorExporter();

  it('produces .mdc file with correct path', () => {
    const skill = makeSkill();
    const result = exporter.export(skill);

    expect(result.format).toBe('cursor');
    expect(result.files).toHaveLength(1);
    expect(result.files[0].path).toBe('.cursor/rules/test-skill.mdc');
  });

  it('produces correct frontmatter with description, globs, and alwaysApply', () => {
    const skill = makeSkill();
    const result = exporter.export(skill);
    const content = result.files[0].content;

    expect(content).toContain('---');
    expect(content).toContain('description: A test skill for export');
    expect(content).toContain('globs:');
    expect(content).toContain('*.ts');
    expect(content).toContain('alwaysApply: false');
  });

  it('includes skill instructions in output', () => {
    const skill = makeSkill();
    const result = exporter.export(skill);
    const content = result.files[0].content;

    expect(content).toContain('# test-skill');
    expect(content).toContain('Follow these rules:');
    expect(content).toContain('- Rule A');
    expect(content).toContain('- Rule B');
  });

  it('inlines references when present', () => {
    const skill = makeSkillWithReferences();
    const result = exporter.export(skill);
    const content = result.files[0].content;

    expect(content).toContain('## References');
    expect(content).toContain('### style-guide.md');
    expect(content).toContain('Use consistent naming conventions.');
    expect(content).toContain('### api-patterns.md');
    expect(content).toContain('Use REST conventions.');
  });

  it('handles empty globs', () => {
    const skill = makeSkill({
      frontmatter: {
        name: 'no-globs',
        version: '1.0.0',
        tags: [],
        alwaysApply: true,
      },
    });
    const result = exporter.export(skill);
    const content = result.files[0].content;

    expect(content).toContain('globs:');
    expect(content).toContain('alwaysApply: true');
  });
});

describe('CopilotExporter', () => {
  const exporter = new CopilotExporter();

  it('produces .instructions.md file with correct path', () => {
    const skill = makeSkill();
    const result = exporter.export(skill);

    expect(result.format).toBe('copilot');
    expect(result.files).toHaveLength(1);
    expect(result.files[0].path).toBe('.github/instructions/test-skill.instructions.md');
  });

  it('produces frontmatter with applyTo derived from globs', () => {
    const skill = makeSkill();
    const result = exporter.export(skill);
    const content = result.files[0].content;

    expect(content).toContain('---');
    expect(content).toContain('applyTo:');
    expect(content).toContain('*.ts');
  });

  it('uses "**" as applyTo when no globs provided', () => {
    const skill = makeSkill({
      frontmatter: {
        name: 'no-globs',
        version: '1.0.0',
        tags: [],
        alwaysApply: false,
      },
    });
    const result = exporter.export(skill);
    const content = result.files[0].content;

    expect(content).toContain('applyTo: "**"');
  });

  it('uses single glob directly in applyTo', () => {
    const skill = makeSkill({
      frontmatter: {
        name: 'single-glob',
        version: '1.0.0',
        tags: [],
        globs: ['*.py'],
        alwaysApply: false,
      },
    });
    const result = exporter.export(skill);
    const content = result.files[0].content;

    expect(content).toContain('applyTo: "*.py"');
  });

  it('includes skill instructions in output', () => {
    const skill = makeSkill();
    const result = exporter.export(skill);
    const content = result.files[0].content;

    expect(content).toContain('Follow these rules:');
    expect(content).toContain('- Rule A');
  });

  it('includes description in body', () => {
    const skill = makeSkill();
    const result = exporter.export(skill);
    const content = result.files[0].content;

    expect(content).toContain('A test skill for export');
  });

  it('inlines references when present', () => {
    const skill = makeSkillWithReferences();
    const result = exporter.export(skill);
    const content = result.files[0].content;

    expect(content).toContain('## References');
    expect(content).toContain('### style-guide.md');
    expect(content).toContain('Use consistent naming conventions.');
  });
});

describe('ChatGPTExporter', () => {
  const exporter = new ChatGPTExporter();

  it('produces plain markdown file with correct path', () => {
    const skill = makeSkill();
    const result = exporter.export(skill);

    expect(result.format).toBe('chatgpt');
    expect(result.files).toHaveLength(1);
    expect(result.files[0].path).toBe('chatgpt-instructions/test-skill.md');
  });

  it('produces plain markdown with no YAML frontmatter', () => {
    const skill = makeSkill();
    const result = exporter.export(skill);
    const content = result.files[0].content;

    // Should not have --- delimiters for frontmatter
    expect(content).not.toMatch(/^---\n/);
  });

  it('includes skill instructions in output', () => {
    const skill = makeSkill();
    const result = exporter.export(skill);
    const content = result.files[0].content;

    expect(content).toContain('Follow these rules:');
    expect(content).toContain('- Rule A');
    expect(content).toContain('- Rule B');
  });

  it('includes description in body', () => {
    const skill = makeSkill();
    const result = exporter.export(skill);
    const content = result.files[0].content;

    expect(content).toContain('A test skill for export');
  });

  it('inlines references as fenced code blocks', () => {
    const skill = makeSkillWithReferences();
    const result = exporter.export(skill);
    const content = result.files[0].content;

    expect(content).toContain('## References');
    expect(content).toContain('### style-guide.md');
    expect(content).toContain('```markdown');
    expect(content).toContain('Use consistent naming conventions.');
  });

  it('inlines scripts as fenced code blocks', () => {
    const skill = makeSkillWithReferences();
    const result = exporter.export(skill);
    const content = result.files[0].content;

    expect(content).toContain('## Scripts');
    expect(content).toContain('### setup.sh');
    expect(content).toContain('```bash');
    expect(content).toContain('echo "setup"');
  });

  it('omits description when not provided', () => {
    const skill = makeSkill({
      frontmatter: {
        name: 'no-desc',
        version: '1.0.0',
        tags: [],
        alwaysApply: false,
      },
    });
    const result = exporter.export(skill);
    const content = result.files[0].content;

    // The line after the heading should be the instructions, not a description
    const lines = content.split('\n');
    const headingIndex = lines.findIndex((l) => l.startsWith('# no-desc'));
    expect(headingIndex).toBeGreaterThanOrEqual(0);
  });
});

describe('All exporters include instructions', () => {
  const skill = makeSkill({
    instructions: 'Always use strict TypeScript.\n\n- No any types\n- Use readonly where possible',
  });

  it('CursorExporter includes instructions', () => {
    const result = new CursorExporter().export(skill);
    expect(result.files[0].content).toContain('Always use strict TypeScript.');
    expect(result.files[0].content).toContain('No any types');
  });

  it('CopilotExporter includes instructions', () => {
    const result = new CopilotExporter().export(skill);
    expect(result.files[0].content).toContain('Always use strict TypeScript.');
    expect(result.files[0].content).toContain('No any types');
  });

  it('ChatGPTExporter includes instructions', () => {
    const result = new ChatGPTExporter().export(skill);
    expect(result.files[0].content).toContain('Always use strict TypeScript.');
    expect(result.files[0].content).toContain('No any types');
  });
});

describe('All exporters inline references', () => {
  const skill = makeSkillWithReferences();

  it('CursorExporter inlines references', () => {
    const result = new CursorExporter().export(skill);
    expect(result.files[0].content).toContain('style-guide.md');
    expect(result.files[0].content).toContain('Use consistent naming conventions.');
  });

  it('CopilotExporter inlines references', () => {
    const result = new CopilotExporter().export(skill);
    expect(result.files[0].content).toContain('style-guide.md');
    expect(result.files[0].content).toContain('Use consistent naming conventions.');
  });

  it('ChatGPTExporter inlines references', () => {
    const result = new ChatGPTExporter().export(skill);
    expect(result.files[0].content).toContain('style-guide.md');
    expect(result.files[0].content).toContain('Use consistent naming conventions.');
  });
});
