import type { Skill } from '../skill/types.js';

export type ExportFormat = 'cursor' | 'copilot' | 'chatgpt' | 'claude-code' | 'codex' | 'gemini-cli';

export interface ExportResult {
  format: ExportFormat;
  files: ExportedFile[];
}

export interface ExportedFile {
  path: string;
  content: string;
}

export interface Exporter {
  format: ExportFormat;
  export(skill: Skill): ExportResult;
}
