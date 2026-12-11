import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { cliConfigPath } from './cli-config';

describe('cliConfigPath', () => {
  it('uses ~/.config by default', () => {
    expect(cliConfigPath({}, join('/home', 'ada'))).toBe(
      join('/home', 'ada', '.config', 'ev-cli', 'config.json'),
    );
  });

  it('follows XDG_CONFIG_HOME when it is set', () => {
    expect(cliConfigPath({ XDG_CONFIG_HOME: join('/xdg') }, join('/home', 'ada'))).toBe(
      join('/xdg', 'ev-cli', 'config.json'),
    );
  });

  it('ignores an empty XDG_CONFIG_HOME', () => {
    expect(cliConfigPath({ XDG_CONFIG_HOME: '' }, join('/home', 'ada'))).toBe(
      join('/home', 'ada', '.config', 'ev-cli', 'config.json'),
    );
  });
});
