import {
  Injectable,
  UnauthorizedException,
  BadRequestException,
  Inject,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcrypt';
import Redis from 'ioredis';
import * as jwt from 'jsonwebtoken';
import { Repository } from 'typeorm';
import { v4 as uuidv4 } from 'uuid';
import { REDIS_CLIENT } from '../../common/redis/redis.module';
import { LoginLogEntity } from '../system/entities/login-log.entity';
import { UserEntity } from '../system/entities/user.entity';
import { LoginDto } from './dto/login.dto';

export interface JwtPayload {
  sub: string;
  org: string | null;
  role: string;
  openid?: string;
  type?: string;
}

interface TokenPair {
  accessToken: string;
  refreshToken: string;
}

@Injectable()
export class AuthService {
  private readonly jwtSecret: string;
  private readonly accessExpiry: string;
  private readonly refreshExpiry: string;
  private readonly maxRefreshTokens = 5;
  private readonly maxLoginFailCount = 5;
  private readonly lockDurationMinutes = 30;

  constructor(
    @InjectRepository(UserEntity)
    private readonly userRepo: Repository<UserEntity>,
    @InjectRepository(LoginLogEntity)
    private readonly loginLogRepo: Repository<LoginLogEntity>,
    @Inject(REDIS_CLIENT)
    private readonly redis: Redis,
    private readonly configService: ConfigService,
  ) {
    this.jwtSecret = this.configService.get<string>(
      'JWT_SECRET',
      'your-jwt-secret-change-in-production',
    ) as string;
    this.accessExpiry = this.configService.get<string>(
      'JWT_ACCESS_EXPIRY',
      '15m',
    ) as string;
    this.refreshExpiry = this.configService.get<string>(
      'JWT_REFRESH_EXPIRY',
      '7d',
    ) as string;
  }

  async login(
    dto: LoginDto,
    ip: string,
    userAgent: string,
  ): Promise<{ accessToken: string; refreshToken: string }> {
    // Find user by username
    const user = await this.userRepo.findOne({
      where: { username: dto.username },
      relations: ['roles', 'roles.permissions'],
    });

    if (!user) {
      await this.recordLoginLog(null, dto.username, ip, userAgent, 'fail', '用户不存在');
      throw new UnauthorizedException({
        code: 40101,
        message: '用户名或密码错误',
      });
    }

    // Check account status
    if (user.status !== 'active') {
      await this.recordLoginLog(user.id, dto.username, ip, userAgent, 'fail', '账号已禁用');
      throw new UnauthorizedException({
        code: 40101,
        message: '账号已被禁用',
      });
    }

    // Check if account is locked
    if (user.lockedUntil && new Date() < new Date(user.lockedUntil)) {
      await this.recordLoginLog(user.id, dto.username, ip, userAgent, 'fail', '账号已锁定');
      throw new BadRequestException({
        code: 40001,
        message: `账号已锁定，请于 ${new Date(user.lockedUntil).toLocaleString('zh-CN')} 后重试`,
      });
    }

    // If lockout period has passed, reset the fail count
    if (user.lockedUntil && new Date() >= new Date(user.lockedUntil)) {
      user.loginFailCount = 0;
      (user as any).lockedUntil = null;
    }

    // Compare password
    const passwordValid = await bcrypt.compare(dto.password, user.password);
    if (!passwordValid) {
      user.loginFailCount += 1;

      // Check lockout threshold
      if (user.loginFailCount >= this.maxLoginFailCount) {
        user.lockedUntil = new Date(
          Date.now() + this.lockDurationMinutes * 60 * 1000,
        );
        await this.userRepo.save(user);
        await this.recordLoginLog(user.id, dto.username, ip, userAgent, 'fail', `连续登录失败${user.loginFailCount}次，账号锁定30分钟`);
        throw new BadRequestException({
          code: 40001,
          message: `连续登录失败${this.maxLoginFailCount}次，账号锁定30分钟`,
        });
      }

      await this.userRepo.save(user);
      await this.recordLoginLog(user.id, dto.username, ip, userAgent, 'fail', `密码错误(${user.loginFailCount}/${this.maxLoginFailCount})`);
      throw new UnauthorizedException({
        code: 40101,
        message: '用户名或密码错误',
      });
    }

    // Login success: reset fail count, update last login info
    user.loginFailCount = 0;
    (user as any).lockedUntil = null;
    user.lastLoginAt = new Date();
    user.lastLoginIp = ip;
    await this.userRepo.save(user);

    await this.recordLoginLog(user.id, dto.username, ip, userAgent, 'success', null);

    // Generate token pair
    const primaryRole = user.roles?.[0];
    const payload: JwtPayload = {
      sub: user.id,
      org: user.orgId ?? null,
      role: primaryRole?.code ?? '',
    };

    const tokens = this.generateTokenPair(payload);

    // Store refresh token in Redis
    await this.storeRefreshToken(user.id, tokens.refreshToken);

    // 写入权限缓存（三路径统一调用 loadUserPermissions）
    await this.loadUserPermissions(user.id);

    return tokens;
  }

  async refreshToken(
    refreshToken: string,
  ): Promise<{ accessToken: string }> {
    // Verify refresh token JWT
    let decoded: JwtPayload & { jti: string };
    try {
      decoded = jwt.verify(refreshToken, this.jwtSecret) as JwtPayload & {
        jti: string;
      };
    } catch {
      throw new UnauthorizedException({
        code: 40103,
        message: 'Refresh token 已过期',
      });
    }

    // Check if token is blacklisted
    const isBlacklisted = await this.redis.get(
      `token_blacklist:${decoded.jti}`,
    );
    if (isBlacklisted) {
      throw new UnauthorizedException({
        code: 40104,
        message: 'Refresh token 已失效',
      });
    }

    // Check if token exists in Redis (valid refresh token)
    const storedToken = await this.redis.get(
      `refresh_token:${decoded.sub}:${decoded.jti}`,
    );
    if (!storedToken) {
      throw new UnauthorizedException({
        code: 40102,
        message: '无效的 Refresh Token',
      });
    }

    // Verify user still exists and is active
    const user = await this.userRepo.findOne({
      where: { id: decoded.sub, status: 'active' },
      relations: ['roles', 'roles.permissions'],
    });
    if (!user) {
      throw new UnauthorizedException({
        code: 40101,
        message: '用户不存在或已禁用',
      });
    }

    // Generate new access token
    const primaryRole = user.roles?.[0];
    const payload: JwtPayload = {
      sub: user.id,
      org: user.orgId ?? null,
      role: primaryRole?.code ?? '',
    };
    const accessToken = this.generateAccessToken(payload);

    // 写入权限缓存（避免 access token 15m 过期后 guard 读到空缓存导致 40302）
    await this.loadUserPermissions(user.id);

    return { accessToken };
  }

  async logout(userId: string, refreshToken?: string): Promise<void> {
    if (refreshToken) {
      try {
        const decoded = jwt.verify(refreshToken, this.jwtSecret) as JwtPayload & {
          jti: string;
        };

        // Blacklist the refresh token
        const remainingMs = (decoded as any).exp * 1000 - Date.now();
        if (remainingMs > 0) {
          await this.redis.set(
            `token_blacklist:${decoded.jti}`,
            '1',
            'PX',
            remainingMs,
          );
        }

        // Remove from active refresh tokens
        await this.redis.del(`refresh_token:${userId}:${decoded.jti}`);
      } catch {
        // Token may be expired/invalid, still proceed with logout
      }
    }

    // Invalidate cached permissions
    await this.redis.del(`user_permissions:${userId}`);
  }

  async getProfile(userId: string): Promise<any> {
    const user = await this.userRepo.findOne({
      where: { id: userId },
      relations: ['roles', 'roles.permissions', 'organization'],
    });

    if (!user) {
      throw new UnauthorizedException({
        code: 40101,
        message: '用户不存在',
      });
    }

    // 写入权限缓存（三路径统一调用 loadUserPermissions）
    await this.loadUserPermissions(user.id);

    // Collect all unique permission codes across all roles
    const permissionSet = new Set<string>();
    const permissionDetails: any[] = [];
    for (const role of user.roles ?? []) {
      for (const perm of role.permissions ?? []) {
        if (!permissionSet.has(perm.code)) {
          permissionSet.add(perm.code);
          permissionDetails.push({
            id: perm.id,
            code: perm.code,
            name: perm.name,
            module: perm.module,
            type: perm.type,
          });
        }
      }
    }

    return {
      id: user.id,
      username: user.username,
      realName: user.realName,
      phone: user.phone,
      email: user.email,
      avatar: user.avatar,
      status: user.status,
      orgId: user.orgId,
      organization: user.organization
        ? {
            id: user.organization.id,
            name: user.organization.name,
            code: user.organization.code,
          }
        : null,
      roles: (user.roles ?? []).map((r) => ({
        id: r.id,
        code: r.code,
        name: r.name,
      })),
      permissions: permissionDetails,
      lastLoginAt: user.lastLoginAt,
    };
  }

  // --- Private helpers ---

  private generateAccessToken(payload: JwtPayload): string {
    return jwt.sign(payload, this.jwtSecret, {
      expiresIn: this.accessExpiry as any,
    });
  }

  private generateRefreshToken(payload: JwtPayload & { jti: string }): string {
    return jwt.sign(payload, this.jwtSecret, {
      expiresIn: this.refreshExpiry as any,
    });
  }

  private generateTokenPair(payload: JwtPayload): TokenPair {
    const jti = uuidv4();
    const accessToken = this.generateAccessToken(payload);
    const refreshToken = this.generateRefreshToken({ ...payload, jti });
    return { accessToken, refreshToken };
  }

  private async storeRefreshToken(
    userId: string,
    refreshToken: string,
  ): Promise<void> {
    const decoded = jwt.decode(refreshToken) as any;
    const jti = decoded.jti;
    const ttlSeconds = 7 * 24 * 60 * 60; // 7 days

    // Store this refresh token
    await this.redis.set(
      `refresh_token:${userId}:${jti}`,
      JSON.stringify({ createdAt: Date.now() }),
      'EX',
      ttlSeconds,
    );

    // Enforce FIFO: scan for existing tokens and remove oldest if > max
    const pattern = `refresh_token:${userId}:*`;
    const keys = await this.redis.keys(pattern);

    if (keys.length > this.maxRefreshTokens) {
      // Get all tokens with their creation times
      const tokenData: { key: string; createdAt: number }[] = [];
      for (const key of keys) {
        const data = await this.redis.get(key);
        if (data) {
          try {
            const parsed = JSON.parse(data);
            tokenData.push({ key, createdAt: parsed.createdAt });
          } catch {
            tokenData.push({ key, createdAt: 0 });
          }
        }
      }

      // Sort by createdAt ascending (oldest first)
      tokenData.sort((a, b) => a.createdAt - b.createdAt);

      // Remove oldest tokens until we're at max
      const toRemove = tokenData.length - this.maxRefreshTokens;
      for (let i = 0; i < toRemove; i++) {
        await this.redis.del(tokenData[i].key);
      }
    }
  }

  private async recordLoginLog(
    userId: string | null,
    username: string,
    ip: string,
    userAgent: string,
    status: string,
    failReason: string | null,
  ): Promise<void> {
    const log = new LoginLogEntity();
    (log as any).userId = userId;
    log.username = username;
    log.ip = ip;
    log.userAgent = userAgent;
    log.status = status;
    (log as any).failReason = failReason;
    await this.loginLogRepo.save(log);
  }

  /**
   * 加载用户权限并写入 Redis 缓存。
   * 三路径（login/getProfile/refreshToken）统一调用。
   *
   * 设计决策（R11）：super_admin 旁路由 PermissionsGuard 短路实现
   * （if user.roleCode === 'super_admin' return true），本方法对
   * super_admin 仍写入真实权限码（非 ['*'] 标记），便于审计与未来
   * 移除旁路。guard 短路保证 super_admin 不依赖 Redis 可用性。
   *
   * @param userId 用户 ID
   * @returns 权限码数组
   */
  private async loadUserPermissions(userId: string): Promise<string[]> {
    const user = await this.userRepo.findOne({
      where: { id: userId },
      relations: ['roles', 'roles.permissions'],
    });

    if (!user) {
      return [];
    }

    // 收集所有角色的权限码（去重）；super_admin 同样写入真实码（便于审计）
    const permissionSet = new Set<string>();
    for (const role of user.roles ?? []) {
      for (const perm of role.permissions ?? []) {
        permissionSet.add(perm.code);
      }
    }
    const permissions = Array.from(permissionSet);

    try {
      await this.redis.set(
        `user_permissions:${userId}`,
        JSON.stringify(permissions),
        'EX',
        900,
      );
    } catch {
      // Redis 写入失败不阻断登录/刷新；guard 读空缓存 → 40302 → 前端 refresh 重写
    }

    return permissions;
  }
}
