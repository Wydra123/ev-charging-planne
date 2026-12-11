import { randomUUID } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';

import { ClientIdSchema } from '@ev/shared';
import { Inject, Injectable } from '@nestjs/common';
import { z } from 'zod';

import { CLI_CONFIG_PATH } from './cli-config';
import { InvalidCliConfigError } from './invalid-cli-config.error';

const CliConfigFileSchema = z.object({ clientId: ClientIdSchema });

/**
 * The CLI's anonymous client id (D-24), kept in its config file. Created on first use, then reused,
 * so `ev reservations` keeps listing what `ev reserve` booked.
 */
@Injectable()
export class ClientIdStore {
  constructor(@Inject(CLI_CONFIG_PATH) readonly path: string) {}

  /**
   * @throws InvalidCliConfigError when the file is not JSON or has no valid `clientId`; the file is
   *   left as it is, because a new id would lose access to the existing reservations.
   */
  async getOrCreate(): Promise<string> {
    const text = await this.read();
    if (text === undefined) {
      return this.create();
    }

    let json: unknown;
    try {
      json = JSON.parse(text);
    } catch {
      throw new InvalidCliConfigError(this.path, 'it is not valid JSON');
    }
    const config = CliConfigFileSchema.safeParse(json);
    if (!config.success) {
      throw new InvalidCliConfigError(this.path, '"clientId" must be a UUID v4');
    }
    // Lower-cased like the X-Client-Id header (D-134).
    return config.data.clientId.toLowerCase();
  }

  private async read(): Promise<string | undefined> {
    try {
      return await readFile(this.path, 'utf8');
    } catch (error) {
      if (errorCode(error) === 'ENOENT') {
        return undefined;
      }
      throw error;
    }
  }

  private async create(): Promise<string> {
    const clientId = randomUUID();
    await mkdir(dirname(this.path), { recursive: true });
    try {
      // `wx` fails if the file appeared meanwhile (another `ev` running), instead of overwriting it.
      await writeFile(this.path, `${JSON.stringify({ clientId }, null, 2)}\n`, { flag: 'wx' });
    } catch (error) {
      if (errorCode(error) === 'EEXIST') {
        return this.getOrCreate();
      }
      throw error;
    }
    return clientId;
  }
}

function errorCode(error: unknown): unknown {
  return error instanceof Error && 'code' in error ? error.code : undefined;
}
