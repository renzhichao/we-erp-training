import { UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';
import { Repository } from 'typeorm';
import * as jwt from 'jsonwebtoken';
import { AuthService } from '@/modules/auth/auth.service';
import { UserEntity } from '@/modules/system/entities/user.entity';
import { LoginLogEntity } from '@/modules/system/entities/login-log.entity';

jest.mock('bcrypt', () => ({
  hashSync: jest.fn(),
  compare: jest.fn(),
  hash: jest.fn(),
}));

import * as bcrypt from 'bcrypt';

describe('AuthService', () => {
  let authService: AuthService;
  let userRepo: jest.Mocked<Repository<UserEntity>>;
  let loginLogRepo: jest.Mocked<Repository<LoginLogEntity>>;
  let redis: jest.Mocked<Redis>;
  let configService: jest.Mocked<ConfigService>;

  const USER_ID = 'user-t109-1';
  const USERNAME = 'admin';
  const PASSWORD = 'Admin@123';
  const HASHED_PASSWORD = 'hashed_admin_123';
  const JWT_SECRET = 'test-secret-t109';

  const PERM_PURCHASE_CREATE: any = {
    id: 'perm-pc',
    code: 'purchase:create',
    name: '采购创建',
    module: 'purchase',
    type: 'write',
  };
  const PERM_SALE_VIEW: any = {
    id: 'perm-sv',
    code: 'sale:view',
    name: '销售查看',
    module: 'sale',
    type: 'read',
  };

  const roleState: any = {
    id: 'role-t109-1',
    name: '采购主管',
    code: 'purchase_mgr',
    status: 'active',
    description: '',
    permissions: [PERM_PURCHASE_CREATE, PERM_SALE_VIEW],
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  const baseUser: any = {
    id: USER_ID,
    username: USERNAME,
    password: HASHED_PASSWORD,
    realName: '管理员',
    phone: '13800000000',
    email: 'admin@we-erp.com',
    avatar: null,
    status: 'active',
    orgId: null,
    organization: null,
    roles: [roleState],
    lastLoginAt: null,
    lastLoginIp: null,
    loginFailCount: 0,
    lockedUntil: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  beforeEach(() => {
    jest.clearAllMocks();

    (bcrypt.compare as jest.Mock).mockImplementation(
      (pass: string, hash: string) => Promise.resolve(pass === PASSWORD && hash === HASHED_PASSWORD),
    );
    (bcrypt.hash as jest.Mock).mockImplementation((pass: string) =>
      Promise.resolve(`hashed_${pass}`),
    );

    userRepo = {
      findOne: jest.fn(),
      save: jest.fn().mockImplementation((e: any) => Promise.resolve(e)),
      create: jest.fn(),
      createQueryBuilder: jest.fn(),
    } as any;

    loginLogRepo = {
      save: jest.fn(),
    } as any;

    redis = {
      set: jest.fn().mockResolvedValue('OK'),
      get: jest.fn().mockResolvedValue(null),
      del: jest.fn().mockResolvedValue(1),
      keys: jest.fn().mockResolvedValue([]),
      ttl: jest.fn(),
    } as any;

    configService = {
      get: jest.fn((key: string, defaultValue?: string) => {
        const map: Record<string, string> = {
          JWT_SECRET: JWT_SECRET,
          JWT_ACCESS_EXPIRY: '15m',
          JWT_REFRESH_EXPIRY: '7d',
        };
        return map[key] ?? defaultValue;
      }),
    } as any;

    authService = new AuthService(
      userRepo as any,
      loginLogRepo as any,
      redis as any,
      configService as any,
    );
  });

  /**
   * Helper: issue a real refresh token (signed with the same secret the service uses)
   * so jwt.verify inside `refreshToken` passes.
   */
  const issueRefreshToken = (sub: string, jti: string): string => {
    return jwt.sign({ sub, org: null, role: 'purchase_mgr', jti }, JWT_SECRET, {
      expiresIn: '7d',
    });
  };

  describe('T-109: three-path loadUserPermissions cache writing', () => {
    it('AC2: login 成功后 redis.set 被调用且 key 正确 (user_permissions:${userId}, TTL 900)', async () => {
      userRepo.findOne.mockResolvedValue(baseUser);

      const result = await authService.login(
        { username: USERNAME, password: PASSWORD },
        '127.0.0.1',
        'jest-test',
      );

      // Tokens returned
      expect(result.accessToken).toBeDefined();
      expect(result.refreshToken).toBeDefined();

      // loadUserPermissions wrote to Redis with correct key + TTL 900
      const expectedKey = `user_permissions:${USER_ID}`;
      expect(redis.set).toHaveBeenCalledWith(
        expectedKey,
        expect.any(String),
        'EX',
        900,
      );

      // The payload written should be the JSON array of permission codes
      const setCalls = (redis.set as jest.Mock).mock.calls.filter(
        (c) => c[0] === expectedKey,
      );
      expect(setCalls).toHaveLength(1);
      const written = JSON.parse(setCalls[0][1] as string);
      expect(written).toEqual(
        expect.arrayContaining(['purchase:create', 'sale:view']),
      );
      expect(written).toHaveLength(2);
    });

    it('AC3-a: getProfile 调用 loadUserPermissions 写缓存 + 返回 permissions 字段', async () => {
      userRepo.findOne.mockResolvedValue(baseUser);

      const profile = await authService.getProfile(USER_ID);

      // Permissions field present on returned object
      expect(profile).toHaveProperty('permissions');
      expect(Array.isArray(profile.permissions)).toBe(true);
      expect(profile.permissions.map((p: any) => p.code)).toEqual(
        expect.arrayContaining(['purchase:create', 'sale:view']),
      );
      expect(profile.permissions).toHaveLength(2);

      // loadUserPermissions wrote to Redis
      expect(redis.set).toHaveBeenCalledWith(
        `user_permissions:${USER_ID}`,
        expect.any(String),
        'EX',
        900,
      );
    });

    it('AC3-b: refreshToken 用 decoded.sub + status:"active" 查询并调用 loadUserPermissions', async () => {
      const jti = 'jti-t109-refresh';
      const refreshToken = issueRefreshToken(USER_ID, jti);

      // First findOne in refreshToken path is the user lookup; there's only ONE
      // findOne call inside refreshToken (line ~200) plus one inside
      // loadUserPermissions (line ~413). We want the FIRST (refreshToken's own)
      // to receive { id: decoded.sub, status: 'active' }.
      userRepo.findOne.mockResolvedValue(baseUser);
      // Pretend the refresh token is stored in Redis (not blacklisted, valid)
      (redis.get as jest.Mock).mockImplementation((key: string) => {
        if (key === `token_blacklist:${jti}`) return null;
        if (key === `refresh_token:${USER_ID}:${jti}`)
          return JSON.stringify({ createdAt: Date.now() });
        return null;
      });

      const result = await authService.refreshToken(refreshToken);

      expect(result.accessToken).toBeDefined();

      // The first findOne call must be the refreshToken user lookup with
      // where: { id: decoded.sub, status: 'active' } and relations including
      // roles.permissions.
      const firstCallArgs = (userRepo.findOne as jest.Mock).mock.calls[0][0];
      expect(firstCallArgs).toEqual(
        expect.objectContaining({
          where: { id: USER_ID, status: 'active' },
          relations: ['roles', 'roles.permissions'],
        }),
      );

      // loadUserPermissions wrote to Redis
      expect(redis.set).toHaveBeenCalledWith(
        `user_permissions:${USER_ID}`,
        expect.any(String),
        'EX',
        900,
      );
    });

    it('AC4: refreshToken 时 user 为 null 抛 40101 UnauthorizedException', async () => {
      const jti = 'jti-t109-null';
      const refreshToken = issueRefreshToken(USER_ID, jti);

      (redis.get as jest.Mock).mockImplementation((key: string) => {
        if (key === `token_blacklist:${jti}`) return null;
        if (key === `refresh_token:${USER_ID}:${jti}`)
          return JSON.stringify({ createdAt: Date.now() });
        return null;
      });

      // refreshToken's own findOne returns null → user not found / disabled
      userRepo.findOne.mockResolvedValueOnce(null);

      let caught: unknown;
      try {
        await authService.refreshToken(refreshToken);
      } catch (e) {
        caught = e;
      }

      expect(caught).toBeInstanceOf(UnauthorizedException);
      const response = (caught as UnauthorizedException).getResponse() as any;
      expect(response.code).toBe(40101);

      // loadUserPermissions must NOT have written to Redis (user not loaded)
      expect(redis.set).not.toHaveBeenCalled();
    });

    it('AC5: loadUserPermissions 内 redis.set 失败不抛错 (login 仍成功)', async () => {
      userRepo.findOne.mockResolvedValue(baseUser);
      (redis.set as jest.Mock).mockImplementation((key: string) => {
        // refresh_token storage succeeds; only user_permissions write fails
        if (key.startsWith('user_permissions:')) {
          return Promise.reject(new Error('redis connection lost'));
        }
        return Promise.resolve('OK');
      });

      // login should NOT throw despite the user_permissions write failing
      const result = await authService.login(
        { username: USERNAME, password: PASSWORD },
        '127.0.0.1',
        'jest-test',
      );

      expect(result.accessToken).toBeDefined();
      expect(result.refreshToken).toBeDefined();

      // Confirm the user_permissions key was attempted (and rejected silently)
      const attempted = (redis.set as jest.Mock).mock.calls.some(
        (c) => c[0] === `user_permissions:${USER_ID}`,
      );
      expect(attempted).toBe(true);
    });
  });
});
