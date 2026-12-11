import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

import { ClientIdSchema } from '@ev/shared';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { ClientIdStore } from './client-id-store';
import { InvalidCliConfigError } from './invalid-cli-config.error';

describe('ClientIdStore', () => {
  let dir: string;
  let path: string;

  beforeEach(async () => {
    dir = await mkdtemp(join(tmpdir(), 'ev-cli-'));
    path = join(dir, 'nested', 'ev-cli', 'config.json');
  });

  afterEach(async () => {
    await rm(dir, { recursive: true, force: true });
  });

  const writeConfig = async (text: string) => {
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, text);
  };

  it('creates the file with a new UUID v4 on first use', async () => {
    const clientId = await new ClientIdStore(path).getOrCreate();

    expect(ClientIdSchema.safeParse(clientId).success).toBe(true);
    expect(JSON.parse(await readFile(path, 'utf8'))).toEqual({ clientId });
  });

  it('returns the same id on later uses', async () => {
    const first = await new ClientIdStore(path).getOrCreate();

    expect(await new ClientIdStore(path).getOrCreate()).toBe(first);
  });

  it('reads an existing id in lower case', async () => {
    await writeConfig('{ "clientId": "3C9F2D1A-7B4E-4C8A-9E6F-1A2B3C4D5E6F" }');

    expect(await new ClientIdStore(path).getOrCreate()).toBe(
      '3c9f2d1a-7b4e-4c8a-9e6f-1a2b3c4d5e6f',
    );
  });

  it.each([
    ['not JSON', '{ clientId', 'it is not valid JSON'],
    ['without a client id', '{}', '"clientId" must be a UUID v4'],
    [
      'with a UUID v7',
      '{ "clientId": "0190a6e0-7b4e-7c8a-9e6f-1a2b3c4d5e6f" }',
      '"clientId" must be a UUID v4',
    ],
  ])('refuses a file %s and leaves it untouched', async (_case, text, reason) => {
    await writeConfig(text);

    const error = await new ClientIdStore(path).getOrCreate().catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(InvalidCliConfigError);
    expect((error as InvalidCliConfigError).message).toContain(`${path}: ${reason}`);
    expect(await readFile(path, 'utf8')).toBe(text);
  });
});
