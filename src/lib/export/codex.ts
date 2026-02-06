import type { Skill } from '../skill/types.js';
import type { Exporter, ExportResult } from './types.js';

/**
 * OpenAI Codex CLI exporter.
 *
 * Generates an `AGENTS.md` file for use with OpenAI Codex CLI.
 * Codex reads project-level `AGENTS.md` for agent instructions.
 * Plain markdown — no YAML frontmatter.
 */
export class CodexExporter implements Exporter {
  readonly format = 'codex' as const;

  export(skill: Skill): ExportResult {
    const body = this.buildBody(skill);

    return {
      format: this.format,
      files: [
        {
          path: `AGENTS.md`,
          content: body,
        },
      ],
    };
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

    return sections.join('\n') + '\n';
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
