import { ConfigSchema } from './types.js';
import type { Config } from './types.js';
import { CONFIG_FILE, DEFAULT_CONFIG } from './defaults.js';
import { readJson, writeJson, exists } from '../../utils/index.js';
import { ConfigError } from '../../utils/index.js';

/**
 * Load configuration from disk, merge with defaults, and apply
 * environment variable overrides.
 */
export async function loadConfig(): Promise<Config> {
  let fileConfig: Record<string, unknown> = {};

  if (await exists(CONFIG_FILE)) {
    try {
      fileConfig = await readJson<Record<string, unknown>>(CONFIG_FILE);
    } catch {
      throw new ConfigError(`Failed to parse config file: ${CONFIG_FILE}`);
    }
  }

  const merged = { ...DEFAULT_CONFIG, ...fileConfig };

  // Apply environment variable overrides
  const envSkillsDir = process.env['LOADOUT_SKILLS_DIR'];
  if (envSkillsDir !== undefined) {
    merged.skillsDir = envSkillsDir;
  }

  const envCloudProvider = process.env['LOADOUT_CLOUD_PROVIDER'];
  if (envCloudProvider !== undefined) {
    if (envCloudProvider === 'google-drive' || envCloudProvider === 'icloud') {
      merged.cloudProvider = envCloudProvider;
    } else {
      throw new ConfigError(
        `Invalid LOADOUT_CLOUD_PROVIDER value: "${envCloudProvider}". Must be "google-drive" or "icloud".`,
      );
    }
  }

  const envConflictStrategy = process.env['LOADOUT_CONFLICT_STRATEGY'];
  if (envConflictStrategy !== undefined) {
    if (
      envConflictStrategy === 'last-write-wins' ||
      envConflictStrategy === 'local-wins' ||
      envConflictStrategy === 'remote-wins' ||
      envConflictStrategy === 'manual'
    ) {
      merged.conflictStrategy = envConflictStrategy;
    } else {
      throw new ConfigError(
        `Invalid LOADOUT_CONFLICT_STRATEGY value: "${envConflictStrategy}". ` +
        `Must be "last-write-wins", "local-wins", "remote-wins", or "manual".`,
      );
    }
  }

  const result = ConfigSchema.safeParse(merged);
  if (!result.success) {
    const issues = result.error.issues.map((i) => i.message);
    throw new ConfigError(`Invalid configuration: ${issues.join(', ')}`);
  }

  return result.data;
}

/**
 * Persist the full configuration object to disk.
 */
export async function saveConfig(config: Config): Promise<void> {
  const result = ConfigSchema.safeParse(config);
  if (!result.success) {
    const issues = result.error.issues.map((i) => i.message);
    throw new ConfigError(`Invalid configuration: ${issues.join(', ')}`);
  }

  await writeJson(CONFIG_FILE, result.data);
}

/**
 * Retrieve a single configuration value using dot-notation.
 *
 * Example: `getConfigValue('googleDrive.clientId')`
 */
export async function getConfigValue(key: string): Promise<unknown> {
  const config = await loadConfig();
  const parts = key.split('.');

  let current: unknown = config;
  for (const part of parts) {
    if (current === null || current === undefined || typeof current !== 'object') {
      return undefined;
    }
    current = (current as Record<string, unknown>)[part];
  }

  return current;
}

/**
 * Set a single configuration value using dot-notation, then persist.
 *
 * Handles basic type coercion for booleans and leaves everything
 * else as a string so that Zod can validate it on the next load.
 *
 * Example: `setConfigValue('syncEnabled', 'true')`
 */
export async function setConfigValue(key: string, value: string): Promise<void> {
  const config = await loadConfig();
  const parts = key.split('.');
  const lastPart = parts.pop();

  if (!lastPart) {
    throw new ConfigError(`Invalid config key: "${key}"`);
  }

  let current: Record<string, unknown> = config as unknown as Record<string, unknown>;
  for (const part of parts) {
    if (current[part] === undefined || current[part] === null || typeof current[part] !== 'object') {
      current[part] = {};
    }
    current = current[part] as Record<string, unknown>;
  }

  // Coerce booleans so that `setConfigValue('syncEnabled', 'true')` works.
  let coerced: unknown = value;
  if (value === 'true') {
    coerced = true;
  } else if (value === 'false') {
    coerced = false;
  }

  current[lastPart] = coerced;

  // Validate the whole config after mutation
  const result = ConfigSchema.safeParse(config);
  if (!result.success) {
    const issues = result.error.issues.map((i) => i.message);
    throw new ConfigError(`Invalid configuration after setting "${key}": ${issues.join(', ')}`);
  }

  await saveConfig(result.data);
}
