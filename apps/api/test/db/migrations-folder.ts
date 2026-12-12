import { join } from 'node:path';

/** The SQL migrations shipped to production (D-142), applied by the integration tests too. */
export const MIGRATIONS_FOLDER = join(__dirname, '..', '..', 'src', 'database', 'migrations');
