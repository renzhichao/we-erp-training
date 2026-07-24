import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PermissionsGuard } from '@/common/guards/permissions.guard';
import { PERMISSIONS_KEY } from '@/common/decorators/permissions.decorator';

describe('PermissionsGuard', () => {
  let guard: PermissionsGuard;
  let reflector: jest.Mocked<Reflector>;
  let redis: { get: jest.Mock };

  beforeEach(() => {
    reflector = {
      getAllAndOverride: jest.fn(),
    } as unknown as jest.Mocked<Reflector>;

    redis = {
      get: jest.fn(),
    };

    guard = new PermissionsGuard(reflector, redis as any);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  /**
   * Build a minimal ExecutionContext with the given `user` value on the request.
   */
  const buildContext = (user: any): ExecutionContext => {
    const request = { user };
    return {
      switchToHttp: () => ({
        getRequest: () => request,
      }),
      getHandler: () => ({}),
      getClass: () => ({}),
    } as unknown as ExecutionContext;
  };

  it('无 @RequirePermissions 装饰器时直接放行', async () => {
    reflector.getAllAndOverride.mockReturnValue(undefined);

    const ctx = buildContext(null);
    const result = await guard.canActivate(ctx);

    expect(result).toBe(true);
    expect(redis.get).not.toHaveBeenCalled();
  });

  it('user 为 null 时抛 ForbiddenException 40301', async () => {
    reflector.getAllAndOverride.mockReturnValue(['purchase:order:create']);

    const ctx = buildContext(null);

    await expect(guard.canActivate(ctx)).rejects.toThrow(ForbiddenException);
    await expect(guard.canActivate(ctx)).rejects.toMatchObject({
      response: { code: 40301, message: '未授权访问' },
    });
    expect(redis.get).not.toHaveBeenCalled();
  });

  it('super_admin 短路放行（不读 Redis）', async () => {
    reflector.getAllAndOverride.mockReturnValue(['purchase:order:create']);

    const ctx = buildContext({
      userId: 'u-super',
      roleCode: 'super_admin',
    });

    const result = await guard.canActivate(ctx);

    expect(result).toBe(true);
    expect(redis.get).not.toHaveBeenCalled();
  });

  it('缓存命中且权限码 ⊇ required 时放行', async () => {
    const required = ['purchase:order:create', 'sale:view'];
    reflector.getAllAndOverride.mockReturnValue(required);

    redis.get.mockResolvedValue(
      JSON.stringify([
        { id: 'p1', code: 'purchase:order:create', name: '采购建单', module: 'purchase', type: 'action' },
        { id: 'p2', code: 'sale:view', name: '销售查看', module: 'sale', type: 'view' },
        { id: 'p3', code: 'inventory:view', name: '库存查看', module: 'inventory', type: 'view' },
      ]),
    );

    const ctx = buildContext({ userId: 'u-001', roleCode: 'staff' });

    const result = await guard.canActivate(ctx);

    expect(result).toBe(true);
    expect(redis.get).toHaveBeenCalledWith('user_permissions:u-001');
  });

  it('缓存命中但权限码不足时抛 ForbiddenException 40302', async () => {
    const required = ['purchase:order:create', 'sale:view'];
    reflector.getAllAndOverride.mockReturnValue(required);

    redis.get.mockResolvedValue(
      JSON.stringify([
        { id: 'p1', code: 'purchase:order:create', name: '采购建单', module: 'purchase', type: 'action' },
      ]),
    );

    const ctx = buildContext({ userId: 'u-002', roleCode: 'staff' });

    await expect(guard.canActivate(ctx)).rejects.toThrow(ForbiddenException);
    await expect(guard.canActivate(ctx)).rejects.toMatchObject({
      response: { code: 40302, message: '权限不足' },
    });
    expect(redis.get).toHaveBeenCalledWith('user_permissions:u-002');
  });
});
