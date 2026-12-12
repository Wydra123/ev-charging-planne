import { join } from 'node:path';

/** Injection token for the path of the CLI's own config file (client id and session token, D-145). */
export const CLI_CONFIG_PATH = Symbol('CLI_CONFIG_PATH');

/** `$XDG_CONFIG_HOME/ev-cli/config.json`, by default `~/.config/ev-cli/config.json`. */
export function cliConfigPath(env: Record<string, string | undefined>, homeDir: string): string {
  return join(env.XDG_CONFIG_HOME || join(homeDir, '.config'), 'ev-cli', 'config.json');
}

/**
 * Injection token: whether the CLI may ask questions (stdin is a terminal). Without one, a prompt
 * would wait for input that never comes, so commands fail instead (D-141).
 */
export const CLI_INTERACTIVE = Symbol('CLI_INTERACTIVE');

/**
 * Injection token: the password from `EV_PASSWORD`, or `null` when unset, so `ev login` works in scripts without
 * a prompt. There is no `--password` flag: it would stay in the shell history (D-153).
 */
export const CLI_PASSWORD = Symbol('CLI_PASSWORD');
