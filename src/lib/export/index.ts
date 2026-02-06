import type { Skill } from '../skill/types.js';
import type { ExportFormat, ExportResult, Exporter } from './types.js';
import { CursorExporter } from './cursor.js';
import { CopilotExporter } from './copilot.js';
import { ChatGPTExporter } from './chatgpt.js';
import { ClaudeCodeExporter } from './claude-code.js';
import { CodexExporter } from './codex.js';
import { GeminiCliExporter } from './gemini-cli.js';

export type { ExportFormat, ExportResult, ExportedFile, Exporter } from './types.js';
export { CursorExporter } from './cursor.js';
export { CopilotExporter } from './copilot.js';
export { ChatGPTExporter } from './chatgpt.js';
export { ClaudeCodeExporter } from './claude-code.js';
export { CodexExporter } from './codex.js';
export { GeminiCliExporter } from './gemini-cli.js';

/**
 * Factory function that returns the appropriate exporter for a given format.
 */
export function getExporter(format: ExportFormat): Exporter {
  switch (format) {
    case 'cursor':
      return new CursorExporter();
    case 'copilot':
      return new CopilotExporter();
    case 'chatgpt':
      return new ChatGPTExporter();
    case 'claude-code':
      return new ClaudeCodeExporter();
    case 'codex':
      return new CodexExporter();
    case 'gemini-cli':
      return new GeminiCliExporter();
    default: {
      const _exhaustive: never = format;
      throw new Error(`Unknown export format: ${_exhaustive}`);
    }
  }
}

/**
 * Convenience function that exports a skill to the specified format in one call.
 */
export function exportSkill(skill: Skill, format: ExportFormat): ExportResult {
  const exporter = getExporter(format);
  return exporter.export(skill);
}
