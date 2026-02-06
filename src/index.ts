// Skill management
export { SkillManager, SkillFrontmatterSchema, parseSkillMd, serializeSkillMd, validateSkill, validateSkillDir } from './lib/skill/index.js';
export type { Skill, SkillFrontmatter, SkillFile, SkillSummary, ValidationResult } from './lib/skill/index.js';

// Config
export { loadConfig, saveConfig, getConfigValue, setConfigValue } from './lib/config/index.js';
export type { Config, ConflictStrategy, CloudProviderName } from './lib/config/index.js';
export { LOADOUT_DIR, SKILLS_DIR, CONFIG_FILE, MANIFEST_FILE, DEFAULT_CONFIG } from './lib/config/index.js';

// Export
export { exportSkill, getExporter } from './lib/export/index.js';
export type { ExportFormat, ExportResult, ExportedFile, Exporter } from './lib/export/index.js';

// Sync
export { SyncEngine } from './lib/sync/engine.js';
export type { SyncManifest, ManifestEntry, SyncResult, SyncStatus, ConflictInfo } from './lib/sync/types.js';

// Providers
export type { CloudProvider } from './lib/providers/index.js';

// CLI
export { run } from './cli/index.js';
