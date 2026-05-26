import { Injectable, Inject, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import Redis from 'ioredis';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { REDIS_CLIENT } from '../../../common/redis/redis.module';
import { JwtPayload } from '../auth.service';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    configService: ConfigService,
    @Inject(REDIS_CLIENT)
    private readonly redis: Redis,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: configService.get<string>(
        'JWT_SECRET',
        'your-jwt-secret-change-in-production',
      ),
      passReqToCallback: false,
    });
  }

  async validate(payload: JwtPayload & { jti?: string }): Promise<{
    userId: string;
    orgId: string | null;
    roleCode: string;
    openid?: string;
  }> {
    // Check if access token is blacklisted (access tokens may not have jti,
    // but we still validate the payload)
    if (payload.jti) {
      const isBlacklisted = await this.redis.get(
        `token_blacklist:${payload.jti}`,
      );
      if (isBlacklisted) {
        throw new UnauthorizedException({
          code: 40104,
          message: 'Token 已失效',
        });
      }
    }

    return {
      userId: payload.sub,
      orgId: payload.org,
      roleCode: payload.role,
      openid: payload.openid,
    };
  }
}
