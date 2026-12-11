import { join } from 'node:path';

/** Injection token for the path of the CLI's own config file (holds the client id, D-24). */
export const CLI_CONFIG_PATH = Symbol('CLI_CONFIG_PATH');

/** `$XDG_CONFIG_HOME/ev-cli/config.json`, by default `~/.config/ev-cli/config.json`. */
export function cliConfigPath(env: Record<string, string | undefined>, homeDir: string): string {
  return join(env.XDG_CONFIG_HOME || join(homeDir, '.config'), 'ev-cli', 'config.json');
}
