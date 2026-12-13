import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { z } from 'zod';

const packageJsonPath = join(__dirname, '..', '..', 'package.json');

export const APP_VERSION = z
  .object({ version: z.string() })
  .parse(JSON.parse(readFileSync(packageJsonPath, 'utf8'))).version;
