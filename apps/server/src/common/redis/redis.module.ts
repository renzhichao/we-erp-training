import { Module, Global } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';

export const REDIS_CLIENT = 'REDIS_CLIENT';

@Global()
@Module({
  providers: [
    {
      provide: REDIS_CLIENT,
      useFactory: (configService: ConfigService) => {
        const host = configService.get('REDIS_HOST', 'localhost') as string;
        const port = configService.get('REDIS_PORT', 6379) as number;
        const password = configService.get('REDIS_PASSWORD') as string | undefined;
        const db = configService.get('REDIS_DB', 0) as number;

        return new Redis({
          host,
          port,
          ...(password ? { password } : {}),
          db,
        });
      },
      inject: [ConfigService],
    },
  ],
  exports: [REDIS_CLIENT],
})
export class RedisModule {}
