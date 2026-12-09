import { Global, Module } from '@nestjs/common';

import { APP_CONFIG, parseEnv } from './app-config';

/** The only place that reads `process.env`; everything else injects {@link APP_CONFIG}. */
@Global()
@Module({
  providers: [{ provide: APP_CONFIG, useFactory: () => parseEnv(process.env) }],
  exports: [APP_CONFIG],
})
export class ConfigModule {}
