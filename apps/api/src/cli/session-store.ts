import { randomUUID } from 'node:crypto';
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';

import { Inject, Injectable } from '@nestjs/common';
import { z } from 'zod';

import { CLI_CONFIG_PATH } from './cli-config';
import { InvalidCliConfigError } from './invalid-cli-config.error';

// Unknown keys are dropped, so the `clientId` of older versions disappears on the next write
// (D-155) instead of making the file invalid.
const ConfigFileSchema = z.object({ sessionToken: z.string().min(1).optional() });
type ConfigFile = z.infer<typeof ConfigFileSchema>;

/**
 * The token of the CLI's session (D-145), kept in the CLI config file. The file is written with
 * mode 0600, because the token signs in as its user.
 */
@Injectable()
export class CliSessionStore {
  constructor(@Inject(CLI_CONFIG_PATH) readonly path: string) {}

  /** The saved token, or `undefined` when not signed in (also when there is no file yet). */
  async read(): Promise<string | undefined> {
    return (await this.load()).sessionToken;
  }

  async save(token: string): Promise<void> {
    await this.write({ ...(await this.load()), sessionToken: token });
  }

  async clear(): Promise<void> {
    const { sessionToken: _removed, ...rest } = await this.load();
    await this.write(rest);
  }

  /** The file's contents; an empty config when there is no file yet. */
  private async load(): Promise<ConfigFile> {
    const text = await readFile(this.path, 'utf8').catch((error: unknown) => {
      if (error instanceof Error && 'code' in error && error.code === 'ENOENT') {
        return undefined;
      }
      throw error;
    });
    return text === undefined ? {} : this.parse(text);
  }

  /** @throws InvalidCliConfigError for a broken file, which is left as it is (D-140). */
  private parse(text: string): ConfigFile {
    let json: unknown;
    try {
      json = JSON.parse(text);
    } catch {
      throw new InvalidCliConfigError(this.path, 'it is not valid JSON');
    }
    const config = ConfigFileSchema.safeParse(json);
    if (!config.success) {
      throw new InvalidCliConfigError(this.path, '"sessionToken" must be a non-empty string');
    }
    return config.data;
  }

  /** Writes a temporary file and renames it over the config, so a crash never leaves half a file. */
  private async write(config: ConfigFile): Promise<void> {
    await mkdir(dirname(this.path), { recursive: true });
    const temporary = `${this.path}.${randomUUID()}.tmp`;
    try {
      await writeFile(temporary, `${JSON.stringify(config, null, 2)}\n`, { mode: 0o600 });
      await rename(temporary, this.path);
    } finally {
      await rm(temporary, { force: true });
    }
  }
}
