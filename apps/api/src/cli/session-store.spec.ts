import { mkdir, mkdtemp, readdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { ClientIdStore } from './client-id-store';
import { InvalidCliConfigError } from './invalid-cli-config.error';
import { CliSessionStore } from './session-store';

const CLIENT_ID = '3c9f2d1a-7b4e-4c8a-9e6f-1a2b3c4d5e6f';

describe('CliSessionStore', () => {
  let dir: string;
  let path: string;
  let store: CliSessionStore;

  beforeEach(async () => {
    dir = await mkdtemp(join(tmpdir(), 'ev-cli-'));
    path = join(dir, 'ev-cli', 'config.json');
    store = new CliSessionStore(path, new ClientIdStore(path));
  });

  afterEach(async () => {
    await rm(dir, { recursive: true, force: true });
  });

  const writeConfig = async (text: string) => {
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, text);
  };
  const readConfig = async (): Promise<unknown> => JSON.parse(await readFile(path, 'utf8'));

  it('has no token before the first sign-in, even without a file', async () => {
    expect(await store.read()).toBeUndefined();
  });

  it('saves the token next to the existing client id', async () => {
    await writeConfig(JSON.stringify({ clientId: CLIENT_ID }));

    await store.save('token-1');

    expect(await readConfig()).toEqual({ clientId: CLIENT_ID, sessionToken: 'token-1' });
    expect(await store.read()).toBe('token-1');
  });

  it('creates the file with a client id when there is none', async () => {
    await store.save('token-1');

    expect(await readConfig()).toEqual({
      clientId: expect.any(String) as unknown,
      sessionToken: 'token-1',
    });
  });

  it('replaces the token and leaves no temporary file behind', async () => {
    await store.save('token-1');
    await store.save('token-2');

    expect(await store.read()).toBe('token-2');
    expect(await readdir(dirname(path))).toEqual(['config.json']);
  });

  // POSIX permissions: Windows has no equivalent of mode 0600.
  it.skipIf(process.platform === 'win32')('makes the file readable by its owner only', async () => {
    await writeConfig(JSON.stringify({ clientId: CLIENT_ID }));

    await store.save('token-1');

    expect((await stat(path)).mode & 0o777).toBe(0o600);
  });

  it('clears the token and keeps the client id', async () => {
    await writeConfig(JSON.stringify({ clientId: CLIENT_ID, sessionToken: 'token-1' }));

    await store.clear();

    expect(await readConfig()).toEqual({ clientId: CLIENT_ID });
    expect(await store.read()).toBeUndefined();
  });

  it.each([
    ['not JSON', 'not json', 'it is not valid JSON'],
    ['an empty token', JSON.stringify({ clientId: CLIENT_ID, sessionToken: '' }), 'sessionToken'],
  ])('refuses a file that is %s and leaves it untouched', async (_case, text, reason) => {
    await writeConfig(text);

    await expect(store.read()).rejects.toThrow(InvalidCliConfigError);
    await expect(store.save('token-1')).rejects.toThrow(reason);
    expect(await readFile(path, 'utf8')).toBe(text);
  });
});
