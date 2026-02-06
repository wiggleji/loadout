import chalk from 'chalk';

export class Logger {
  private verbose = false;

  setVerbose(v: boolean): void {
    this.verbose = v;
  }

  info(message: string, ...args: unknown[]): void {
    console.log(chalk.blue('[info]'), message, ...args);
  }

  warn(message: string, ...args: unknown[]): void {
    console.log(chalk.yellow('[warn]'), message, ...args);
  }

  error(message: string, ...args: unknown[]): void {
    console.error(chalk.red('[error]'), message, ...args);
  }

  debug(message: string, ...args: unknown[]): void {
    if (process.env['LOADOUT_DEBUG'] || this.verbose) {
      console.log(chalk.gray('[debug]'), message, ...args);
    }
  }

  success(message: string, ...args: unknown[]): void {
    console.log(chalk.green('[success]'), message, ...args);
  }
}

export const logger = new Logger();
