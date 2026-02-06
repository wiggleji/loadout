import type { Command } from 'commander';

import { loadConfig, getConfigValue, setConfigValue } from '../../lib/config/loader.js';

export function registerConfig(program: Command): void {
  program
    .command('config [key] [value]')
    .description('Get or set configuration values')
    .action(async (key?: string, value?: string) => {
      try {
        if (!key) {
          // Show all config
          const config = await loadConfig();
          console.log(JSON.stringify(config, null, 2));
          return;
        }

        if (value === undefined) {
          // Get single value
          const val = await getConfigValue(key);
          if (val === undefined) {
            console.error(`Config key "${key}" not found.`);
            process.exit(1);
          }
          console.log(typeof val === 'object' ? JSON.stringify(val, null, 2) : String(val));
        } else {
          // Set value
          await setConfigValue(key, value);
          console.log(`Set ${key} = ${value}`);
        }
      } catch (error) {
        if (error instanceof Error) {
          console.error(error.message);
        }
        process.exit(1);
      }
    });
}
