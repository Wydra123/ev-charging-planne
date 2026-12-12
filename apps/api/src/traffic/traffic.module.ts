import { type MiddlewareConsumer, Module, type NestModule } from '@nestjs/common';

import { TrafficRecorder } from './traffic-recorder';
import { TrafficMiddleware } from './traffic.middleware';
import { TrafficRepository } from './traffic.repository';

/** Counts the API's requests for the admin panel (D-204), on every route of the app. */
@Module({
  providers: [TrafficRepository, TrafficRecorder],
  exports: [TrafficRecorder, TrafficRepository],
})
export class TrafficModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(TrafficMiddleware).forRoutes('{*path}');
  }
}
