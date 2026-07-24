import { Injectable, CanActivate, ExecutionContext, ForbiddenException, Inject } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import Redis from 'ioredis';
import { PERMISSIONS_KEY } from '../decorators/permissions.decorator';
import { REDIS_CLIENT } from '../redis/redis.module';

@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    @Inject(REDIS_CLIENT)
    private readonly redis: Redis,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const requiredPermissions = this.reflector.getAllAndOverride<string[]>(
      PERMISSIONS_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (!requiredPermissions || requiredPermissions.length === 0) {
      return true;
    }

    const request = context.switchToHttp().getRequest();
    const user = request.user;

    if (!user) {
      throw new ForbiddenException({ code: 40301, message: '未授权访问' });
    }

    // super_admin 旁路（R11）：不依赖 Redis 可用性，直接放行
    if (user.roleCode === 'super_admin') {
      return true;
    }

    const cacheKey = `user_permissions:${user.userId}`;
    const cached = await this.redis.get(cacheKey);
    let userPermissions: string[];

    if (cached) {
      userPermissions = (JSON.parse(cached) as any[]).map(
        (p) => (typeof p === 'string' ? p : (p as { code: string }).code),
      );
    } else {
      userPermissions = [];
    }

    const hasAll = requiredPermissions.every((perm) =>
      userPermissions.includes(perm),
    );

    if (!hasAll) {
      throw new ForbiddenException({ code: 40302, message: '权限不足' });
    }

    return true;
  }
}
