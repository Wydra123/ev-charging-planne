import { randomUUID } from 'node:crypto';
import { readFile, rename, rm, writeFile } from 'node:fs/promises';

import { Inject, Injectable } from '@nestjs/common';
import { z } from 'zod';

import { CLI_CONFIG_PATH } from './cli-config';
import { ClientIdStore } from './client-id-store';
import { InvalidCliConfigError } from './invalid-cli-config.error';

// Other keys (the client id) are kept as they are: this store only owns `sessionToken`.
const ConfigFileSchema = z.looseObject({ sessionToken: z.string().min(1).optional() });
type ConfigFile = z.infer<typeof ConfigFileSchema>;

/**
 * The token of the CLI's session (D-145), kept in the CLI config file next to the client id.
 * The file is written with mode 0600, because the token signs in as its user.
 */
@Injectable()
export class CliSessionStore {
  constructor(
    @Inject(CLI_CONFIG_PATH) readonly path: string,
    private readonly clientIds: ClientIdStore,
  ) {}

  /** The saved token, or `undefined` when not signed in (also when there is no file yet). */
  async read(): Promise<string | undefined> {
    const text = await readFile(this.path, 'utf8').catch((error: unknown) => {
      if (error instanceof Error && 'code' in error && error.code === 'ENOENT') {
        return undefined;
      }
      throw error;
    });
    return text === undefined ? undefined : this.parse(text).sessionToken;
  }

  async save(token: string): Promise<void> {
    // Creates the folder and the file on first use. Nothing reads the client id it adds any more;
    // the id and its store go away in T3.20c.
    await this.clientIds.getOrCreate();
    await this.write({ ...(await this.load()), sessionToken: token });
  }

  async clear(): Promise<void> {
    const { sessionToken: _removed, ...rest } = await this.load();
    await this.write(rest);
  }

  private async load(): Promise<ConfigFile> {
    return this.parse(await readFile(this.path, 'utf8'));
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
    const temporary = `${this.path}.${randomUUID()}.tmp`;
    try {
      await writeFile(temporary, `${JSON.stringify(config, null, 2)}\n`, { mode: 0o600 });
      await rename(temporary, this.path);
    } finally {
      await rm(temporary, { force: true });
    }
  }
}
