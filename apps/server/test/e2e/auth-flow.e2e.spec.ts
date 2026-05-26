import { Repository } from 'typeorm';
import Redis from 'ioredis';
import { ConfigService } from '@nestjs/config';
import { AuthService } from '@/modules/auth/auth.service';
import { RoleService } from '@/modules/system/role/role.service';
import { UserService } from '@/modules/system/user/user.service';
import { UserEntity } from '@/modules/system/entities/user.entity';
import { LoginLogEntity } from '@/modules/system/entities/login-log.entity';
import { RoleEntity } from '@/modules/system/entities/role.entity';
import { PermissionEntity } from '@/modules/system/entities/permission.entity';

jest.mock('bcrypt', () => ({
  hashSync: jest.fn(),
  compare: jest.fn(),
  hash: jest.fn(),
}));

import * as bcrypt from 'bcrypt';

describe('Auth Flow (E2E)', () => {
  let authService: AuthService;
  let roleService: RoleService;
  let userService: UserService;
  let userRepo: jest.Mocked<Repository<UserEntity>>;
  let loginLogRepo: jest.Mocked<Repository<LoginLogEntity>>;
  let roleRepo: jest.Mocked<Repository<RoleEntity>>;
  let permissionRepo: jest.Mocked<Repository<PermissionEntity>>;
  let redis: jest.Mocked<Redis>;
  let configService: jest.Mocked<ConfigService>;

  const ADMIN_USERNAME = 'admin';
  const ADMIN_PASSWORD = 'admin123';
  const ADMIN_ID = 'auth-e2e-admin';
  const ADMIN_HASHED_PASSWORD = 'hashed_admin_123';

  const PERM_PURCHASE_CREATE: any = {
    id: 'perm-purchase-create', code: 'purchase:create', name: '采购创建', module: 'purchase', type: 'write',
  };
  const PERM_PURCHASE_VIEW: any = {
    id: 'perm-purchase-view', code: 'purchase:view', name: '采购查看', module: 'purchase', type: 'read',
  };
  const PERM_SALE_CREATE: any = {
    id: 'perm-sale-create', code: 'sale:create', name: '销售创建', module: 'sale', type: 'write',
  };

  const roleState: any = { id: 'role-e2e-1', name: '采购主管', code: 'purchase_mgr', status: 'active', description: '', permissions: [PERM_PURCHASE_CREATE, PERM_PURCHASE_VIEW], createdAt: new Date(), updatedAt: new Date() };

  const userState: any = {
    id: 'user-e2e-1', username: 'purchaser1', password: ADMIN_HASHED_PASSWORD,
    realName: '采购员', phone: '13800000000', email: 'buyer@we-erp.com',
    status: 'active', orgId: null, roles: [roleState],
    lastLoginAt: null, lastLoginIp: null, loginFailCount: 0, lockedUntil: null,
    createdAt: new Date(), updatedAt: new Date(),
  };

  beforeEach(() => {
    jest.clearAllMocks();

    (bcrypt.compare as jest.Mock).mockImplementation((pass: string, hash: string) =>
      Promise.resolve(pass === ADMIN_PASSWORD),
    );
    (bcrypt.hash as jest.Mock).mockImplementation((pass: string) =>
      Promise.resolve(`hashed_${pass}`),
    );

    userRepo = {
      create: jest.fn(),
      findOne: jest.fn(),
      save: jest.fn(),
      createQueryBuilder: jest.fn(),
    } as any;

    loginLogRepo = {
      save: jest.fn(),
    } as any;

    roleRepo = {
      create: jest.fn(),
      save: jest.fn(),
      findOne: jest.fn(),
      find: jest.fn(),
      findAndCount: jest.fn(),
      softRemove: jest.fn(),
      createQueryBuilder: jest.fn(),
    } as any;

    permissionRepo = {
      find: jest.fn(),
    } as any;

    redis = {
      set: jest.fn(),
      get: jest.fn(),
      del: jest.fn().mockResolvedValue(1),
      keys: jest.fn().mockResolvedValue([]),
      ttl: jest.fn(),
    } as any;

    configService = {
      get: jest.fn((key: string, defaultValue?: string) => {
        const map: Record<string, string> = { JWT_SECRET: 'test-secret', JWT_ACCESS_EXPIRY: '15m', JWT_REFRESH_EXPIRY: '7d' };
        return map[key] ?? defaultValue;
      }),
    } as any;

    authService = new AuthService(
      userRepo as any, loginLogRepo as any, redis as any, configService as any,
    );

    roleService = new RoleService(
      roleRepo as any, permissionRepo as any, userRepo as any, redis as any,
    );

    userService = new UserService(
      userRepo as any, roleRepo as any, redis as any,
    );
  });

  const mockAdminUser = () => {
    const adminUser: any = {
      ...userState,
      id: ADMIN_ID,
      username: ADMIN_USERNAME,
      password: ADMIN_HASHED_PASSWORD,
      roles: [{ ...roleState, permissions: [PERM_PURCHASE_CREATE, PERM_PURCHASE_VIEW, PERM_SALE_CREATE] }],
    };
    userRepo.findOne.mockResolvedValue(adminUser);
    userRepo.save.mockImplementation((e: any) => Promise.resolve(e));
  };

  describe('Flow 1: Login as admin and verify profile', () => {
    it('should login admin and return token pair', async () => {
      mockAdminUser();

      const result = await authService.login(
        { username: ADMIN_USERNAME, password: ADMIN_PASSWORD },
        '127.0.0.1',
        'jest-test',
      );

      expect(result.accessToken).toBeDefined();
      expect(result.refreshToken).toBeDefined();
      expect(typeof result.accessToken).toBe('string');
      expect(typeof result.refreshToken).toBe('string');
      expect(redis.set).toHaveBeenCalledWith(
        expect.stringContaining(`refresh_token:${ADMIN_ID}`),
        expect.any(String),
        'EX',
        604800,
      );
    });

    it('should get admin profile with permissions', async () => {
      userRepo.findOne.mockResolvedValue({
        ...userState,
        id: ADMIN_ID,
        username: ADMIN_USERNAME,
        roles: [{ ...roleState, permissions: [PERM_PURCHASE_CREATE, PERM_PURCHASE_VIEW, PERM_SALE_CREATE] }],
      });

      const profile = await authService.getProfile(ADMIN_ID);

      expect(profile.username).toBe(ADMIN_USERNAME);
      expect(profile.permissions).toHaveLength(3);
      expect(profile.permissions.map((p: any) => p.code)).toEqual(
        expect.arrayContaining(['purchase:create', 'purchase:view', 'sale:create']),
      );
    });
  });

  describe('Flow 2: Create role → assign permissions', () => {
    it('should create a new role', async () => {
      roleRepo.findOne.mockResolvedValue(null);
      roleRepo.create.mockReturnValue(roleState);
      roleRepo.save.mockImplementation((e: any) => Promise.resolve(e));

      const role = await roleService.create({
        name: '采购主管',
        code: 'purchase_mgr',
        description: '',
      });

      expect(role).toBeDefined();
      expect(role.name).toBe('采购主管');
      expect(role.code).toBe('purchase_mgr');
    });

    it('should assign permissions to role', async () => {
      roleRepo.findOne.mockResolvedValue(roleState);
      permissionRepo.find.mockResolvedValue([PERM_PURCHASE_CREATE, PERM_PURCHASE_VIEW]);
      roleRepo.save.mockImplementation((e: any) => {
        Object.assign(roleState, e);
        return Promise.resolve(roleState);
      });

      const updated = await roleService.assignPermissions(roleState.id, {
        permissionIds: ['perm-purchase-create', 'perm-purchase-view'],
      });

      expect(updated.permissions).toHaveLength(2);
      expect(redis.keys).toHaveBeenCalledWith('user_permissions:*');
    });
  });

  describe('Flow 3: Create user → login → verify permissions', () => {
    it('should create a new user with role', async () => {
      userRepo.findOne.mockResolvedValue(null);
      roleRepo.find.mockResolvedValue([roleState]);
      userRepo.create.mockReturnValue(userState);
      userRepo.save.mockImplementation((e: any) => Promise.resolve(e));

      const created = await userService.create({
        username: 'purchaser1',
        password: ADMIN_PASSWORD,
        realName: '采购员',
        phone: '13800000000',
        email: 'buyer@we-erp.com',
        roleIds: ['role-e2e-1'],
      });

      expect(created.username).toBe('purchaser1');
      expect((created as any)._tempPassword).toBeDefined();
    });

    it('should login as new user', async () => {
      const userWithRole: any = { ...userState, roles: [roleState] };
      userRepo.findOne.mockResolvedValue(userWithRole);
      userRepo.save.mockImplementation((e: any) => Promise.resolve(e));

      const result = await authService.login(
        { username: 'purchaser1', password: ADMIN_PASSWORD },
        '127.0.0.1',
        'jest-test',
      );

      expect(result.accessToken).toBeDefined();
      expect(result.refreshToken).toBeDefined();
    });

    it('should verify new user has correct permissions', async () => {
      userRepo.findOne.mockResolvedValue({
        ...userState,
        roles: [{ ...roleState, permissions: [PERM_PURCHASE_CREATE, PERM_PURCHASE_VIEW] }],
      });

      const profile = await authService.getProfile('user-e2e-1');

      expect(profile.roles).toHaveLength(1);
      expect(profile.roles[0].code).toBe('purchase_mgr');
      expect(profile.permissions).toHaveLength(2);
      expect(profile.permissions.map((p: any) => p.code)).toEqual(
        expect.arrayContaining(['purchase:create', 'purchase:view']),
      );
      expect(profile.permissions.find((p: any) => p.code === 'sale:create')).toBeUndefined();
    });
  });

  describe('Error handling', () => {
    it('should throw on wrong password', async () => {
      const user: any = { ...userState, password: ADMIN_HASHED_PASSWORD, roles: [] };
      userRepo.findOne.mockResolvedValue(user);
      userRepo.save.mockImplementation((e: any) => Promise.resolve(e));

      await expect(
        authService.login({ username: ADMIN_USERNAME, password: 'wrongpass' }, '127.0.0.1', 'jest-test'),
      ).rejects.toThrow();
    });

    it('should throw on non-existent user', async () => {
      userRepo.findOne.mockResolvedValue(null);

      await expect(
        authService.login({ username: 'ghost', password: 'anypass' }, '127.0.0.1', 'jest-test'),
      ).rejects.toThrow();
    });
  });
});
