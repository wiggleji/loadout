import type { Skill } from '../skill/types.js';
import type { Exporter, ExportResult } from './types.js';

/**
 * Cursor .mdc rule exporter.
 *
 * Generates `.cursor/rules/{skill-name}.mdc` files with YAML frontmatter
 * containing `description`, `globs`, and `alwaysApply` fields followed by
 * a markdown body.  Reference files from the skill's `references/` directory
 * are inlined as additional sections at the end of the body.
 */
export class CursorExporter implements Exporter {
  readonly format = 'cursor' as const;

  export(skill: Skill): ExportResult {
    const frontmatter = this.buildFrontmatter(skill);
    const body = this.buildBody(skill);
    const content = `${frontmatter}\n${body}`;

    return {
      format: this.format,
      files: [
        {
          path: `.cursor/rules/${skill.name}.mdc`,
          content,
        },
      ],
    };
  }

  private buildFrontmatter(skill: Skill): string {
    const lines: string[] = ['---'];

    const description = skill.frontmatter.description ?? '';
    lines.push(`description: ${description}`);

    if (skill.frontmatter.globs && skill.frontmatter.globs.length > 0) {
      const globsJson = JSON.stringify(skill.frontmatter.globs);
      lines.push(`globs: ${globsJson}`);
    } else {
      lines.push('globs:');
    }

    lines.push(`alwaysApply: ${skill.frontmatter.alwaysApply}`);
    lines.push('---');

    return lines.join('\n');
  }

  private buildBody(skill: Skill): string {
    const sections: string[] = [];

    sections.push(`# ${skill.frontmatter.name}\n`);
    sections.push(skill.instructions.trim());

    const references = this.getReferences(skill);
    if (references.length > 0) {
      sections.push('\n## References\n');
      for (const ref of references) {
        sections.push(`### ${ref.name}\n`);
        sections.push(ref.content.trim());
      }
    }

    return sections.join('\n');
  }

  private getReferences(skill: Skill): Array<{ name: string; content: string }> {
    return skill.files
      .filter((f) => {
        const normalized = f.path.replace(/\\/g, '/');
        return normalized.startsWith('references/') || normalized.includes('/references/');
      })
      .map((f) => {
        const normalized = f.path.replace(/\\/g, '/');
        const refIndex = normalized.indexOf('references/');
        const name = normalized.slice(refIndex + 'references/'.length);
        return { name, content: f.content };
      });
  }
}
