import { Global, Inject, Module, type OnApplicationShutdown } from '@nestjs/common';
import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';

import { DATABASE_CONFIG, type DatabaseConfig } from '../common/config/app-config';
import { DRIZZLE, PG_POOL, type Database } from './database.tokens';
import * as schema from './schema';

@Global()
@Module({
  providers: [
    {
      provide: PG_POOL,
      inject: [DATABASE_CONFIG],
      // The pool connects lazily, on the first query. Without a connection timeout pg waits
      // forever, so an unreachable database would hang requests (e.g. the health check).
      useFactory: (config: DatabaseConfig) =>
        new Pool({ connectionString: config.DATABASE_URL, connectionTimeoutMillis: 5_000 }),
    },
    {
      provide: DRIZZLE,
      inject: [PG_POOL],
      useFactory: (pool: Pool): Database => drizzle(pool, { schema }),
    },
  ],
  exports: [PG_POOL, DRIZZLE],
})
export class DatabaseModule implements OnApplicationShutdown {
  constructor(@Inject(PG_POOL) private readonly pool: Pool) {}

  // Closing the pool lets the process (server, CLI, tests) exit without hanging connections.
  async onApplicationShutdown(): Promise<void> {
    await this.pool.end();
  }
}
