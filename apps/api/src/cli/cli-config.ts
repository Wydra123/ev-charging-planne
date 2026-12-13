import { join } from 'node:path';

export const CLI_CONFIG_PATH = Symbol('CLI_CONFIG_PATH');

export function cliConfigPath(env: Record<string, string | undefined>, homeDir: string): string {
  return join(env.XDG_CONFIG_HOME || join(homeDir, '.config'), 'ev-cli', 'config.json');
}

export const CLI_INTERACTIVE = Symbol('CLI_INTERACTIVE');

export const CLI_PASSWORD = Symbol('CLI_PASSWORD');
