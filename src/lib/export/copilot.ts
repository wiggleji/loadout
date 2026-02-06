import type { Skill } from '../skill/types.js';
import type { Exporter, ExportResult } from './types.js';

/**
 * GitHub Copilot `.instructions.md` exporter.
 *
 * Generates `.github/instructions/{skill-name}.instructions.md` files with
 * YAML frontmatter containing an `applyTo` field derived from the skill's
 * globs, followed by a markdown body.  Reference files are inlined as
 * additional sections.
 */
export class CopilotExporter implements Exporter {
  readonly format = 'copilot' as const;

  export(skill: Skill): ExportResult {
    const frontmatter = this.buildFrontmatter(skill);
    const body = this.buildBody(skill);
    const content = `${frontmatter}\n${body}`;

    return {
      format: this.format,
      files: [
        {
          path: `.github/instructions/${skill.name}.instructions.md`,
          content,
        },
      ],
    };
  }

  private buildFrontmatter(skill: Skill): string {
    const lines: string[] = ['---'];

    const globs = skill.frontmatter.globs;
    if (globs && globs.length === 1) {
      lines.push(`applyTo: "${globs[0]}"`);
    } else if (globs && globs.length > 1) {
      lines.push(`applyTo: "${globs.join(', ')}"`);
    } else {
      lines.push('applyTo: "**"');
    }

    lines.push('---');
    return lines.join('\n');
  }

  private buildBody(skill: Skill): string {
    const sections: string[] = [];

    sections.push(`# ${skill.frontmatter.name}\n`);

    if (skill.frontmatter.description) {
      sections.push(`${skill.frontmatter.description}\n`);
    }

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
