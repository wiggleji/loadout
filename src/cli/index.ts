import { Command } from 'commander';

import { registerInit } from './commands/init.js';
import { registerCreate } from './commands/create.js';
import { registerList } from './commands/list.js';
import { registerShow } from './commands/show.js';
import { registerValidate } from './commands/validate.js';
import { registerDelete } from './commands/delete.js';
import { registerLogin } from './commands/login.js';
import { registerLogout } from './commands/logout.js';
import { registerSync, registerPush, registerPull } from './commands/sync.js';
import { registerStatus } from './commands/status.js';
import { registerExport } from './commands/export.js';
import { registerImport } from './commands/import.js';
import { registerConfig } from './commands/config.js';
import { registerLoad } from './commands/load.js';

export function run(argv: string[]): void {
  const program = new Command();

  program
    .name('loadout')
    .description('AI Skill Sharing & Cloud Sync Tool')
    .version('0.1.0');

  registerInit(program);
  registerCreate(program);
  registerList(program);
  registerShow(program);
  registerValidate(program);
  registerDelete(program);
  registerLogin(program);
  registerLogout(program);
  registerSync(program);
  registerPush(program);
  registerPull(program);
  registerStatus(program);
  registerExport(program);
  registerImport(program);
  registerConfig(program);
  registerLoad(program);

  program.parse(argv);
}
