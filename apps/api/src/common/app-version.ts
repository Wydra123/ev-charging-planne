import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { z } from 'zod';

// The same relative path works from src/common (tests) and dist/common (compiled server).
const packageJsonPath = join(__dirname, '..', '..', 'package.json');

/** Version of the API package, reported by `GET /api/health`. */
export const APP_VERSION = z
  .object({ version: z.string() })
  .parse(JSON.parse(readFileSync(packageJsonPath, 'utf8'))).version;
