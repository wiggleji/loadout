import type { Skill } from '../skill/types.js';
import type { Exporter, ExportResult } from './types.js';

/**
 * ChatGPT plain-markdown exporter.
 *
 * Generates `chatgpt-instructions/{skill-name}.md` files as plain markdown
 * (no YAML frontmatter).  Starts with a heading, optional description,
 * instructions body, then inlines all reference files and script files as
 * fenced code blocks.
 */
export class ChatGPTExporter implements Exporter {
  readonly format = 'chatgpt' as const;

  export(skill: Skill): ExportResult {
    const body = this.buildBody(skill);

    return {
      format: this.format,
      files: [
        {
          path: `chatgpt-instructions/${skill.name}.md`,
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
    const scripts = this.getScripts(skill);

    if (references.length > 0) {
      sections.push('\n## References\n');
      for (const ref of references) {
        const lang = this.inferLanguage(ref.name);
        sections.push(`### ${ref.name}\n`);
        sections.push(`\`\`\`${lang}\n${ref.content.trim()}\n\`\`\``);
      }
    }

    if (scripts.length > 0) {
      sections.push('\n## Scripts\n');
      for (const script of scripts) {
        const lang = this.inferLanguage(script.name);
        sections.push(`### ${script.name}\n`);
        sections.push(`\`\`\`${lang}\n${script.content.trim()}\n\`\`\``);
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

  private getScripts(skill: Skill): Array<{ name: string; content: string }> {
    return skill.files
      .filter((f) => {
        const normalized = f.path.replace(/\\/g, '/');
        return normalized.startsWith('scripts/') || normalized.includes('/scripts/');
      })
      .map((f) => {
        const normalized = f.path.replace(/\\/g, '/');
        const scriptIndex = normalized.indexOf('scripts/');
        const name = normalized.slice(scriptIndex + 'scripts/'.length);
        return { name, content: f.content };
      });
  }

  private inferLanguage(filename: string): string {
    const ext = filename.split('.').pop()?.toLowerCase() ?? '';
    const langMap: Record<string, string> = {
      ts: 'typescript',
      tsx: 'typescript',
      js: 'javascript',
      jsx: 'javascript',
      py: 'python',
      rb: 'ruby',
      rs: 'rust',
      go: 'go',
      java: 'java',
      sh: 'bash',
      bash: 'bash',
      zsh: 'bash',
      json: 'json',
      yaml: 'yaml',
      yml: 'yaml',
      toml: 'toml',
      md: 'markdown',
      sql: 'sql',
      css: 'css',
      html: 'html',
      xml: 'xml',
      dockerfile: 'dockerfile',
    };
    return langMap[ext] ?? '';
  }
}
