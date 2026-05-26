# FIP-005: 安全实现方案

> 珠宝行业 ERP 系统安全架构设计与实现指南。本文档覆盖认证、授权、数据保护、输入校验、传输安全、审计日志等全部安全层面，并提供 NestJS 代码示例。

---

## 目录

1. [安全架构概览](#1-安全架构概览)
2. [JWT 认证实现](#2-jwt-认证实现)
3. [RBAC 权限模型](#3-rbac-权限模型)
4. [密码安全](#4-密码安全)
5. [输入校验与防护](#5-输入校验与防护)
6. [CORS 配置](#6-cors-配置)
7. [限流策略](#7-限流策略)
8. [HTTPS 配置](#8-https-配置)
9. [审计日志](#9-审计日志)
10. [敏感数据保护](#10-敏感数据保护)
11. [Docker Secrets](#11-docker-secrets)
12. [安全检查清单](#12-安全检查清单)

---

## 1. 安全架构概览

### 1.1 安全分层模型

系统采用四层纵深防御架构，每一层独立承担安全职责，上层失效时下层继续提供保护：

```
┌─────────────────────────────────────────────────────┐
│                  第四层：审计安全                      │
│    操作日志 · 变更追踪 · 合规审计 · 安全事件告警       │
├─────────────────────────────────────────────────────┤
│                  第三层：数据安全                      │
│    数据加密 · 脱敏展示 · 字段级权限 · 备份恢复         │
├─────────────────────────────────────────────────────┤
│                  第二层：应用安全                      │
│    认证授权 · 输入校验 · XSS/CSRF防护 · 限流熔断      │
├─────────────────────────────────────────────────────┤
│                  第一层：网络安全                      │
│    HTTPS · CORS · 防火墙 · 传输加密 · 反向代理        │
└─────────────────────────────────────────────────────┘
```

各层职责说明：

| 层级 | 职责 | 关键控制点 |
|------|------|-----------|
| 网络安全 | 保护传输通道，阻止未授权网络访问 | TLS 1.2+、CORS 白名单、Nginx 安全头、防火墙规则 |
| 应用安全 | 验证身份、校验输入、防止应用层攻击 | JWT 认证、RBAC 授权、输入校验、限流、CSRF Token |
| 数据安全 | 保护存储数据的机密性和完整性 | 密码哈希、字段加密、数据脱敏、字段级权限控制 |
| 审计安全 | 记录所有操作，支持事后追溯和合规审查 | 操作日志、变更追踪、不可篡改、定期归档 |

### 1.2 OWASP Top 10 (2021) 覆盖策略

| OWASP 编号 | 风险 | 本系统对策 | 实现章节 |
|------------|------|-----------|---------|
| A01 | 权限控制失效 | RBAC 三层权限 + 数据权限范围 + 字段级控制 | S3 |
| A02 | 加密机制失效 | bcrypt + HTTPS + 敏感字段脱敏 | S4, S8, S10 |
| A03 | 注入攻击 | TypeORM 参数化查询 + class-validator + 白名单 | S5 |
| A04 | 不安全设计 | 安全分层 + 威胁建模 + 最小权限原则 | S1, S3 |
| A05 | 安全配置错误 | CORS 白名单 + 安全响应头 + 禁用多余特性 | S6, S8 |
| A06 | 脆弱过时组件 | npm audit + Dependabot + 定期更新 | S12 |
| A07 | 身份认证失败 | JWT + Refresh Token + 锁定策略 + 黑名单 | S2, S4 |
| A08 | 软件和数据完整性失败 | Docker 镜像签名 + CI 校验 + 审计日志 | S9, S11 |
| A09 | 安全日志和监控失效 | TypeORM Subscriber 审计 + 操作追踪 + 告警 | S9 |
| A10 | 服务端请求伪造 | 无 SSRF 场景 + URL 白名单 + 文件上传校验 | S5 |

---

## 2. JWT 认证实现

### 2.1 Token 设计

系统采用双 Token 方案：Access Token 用于接口认证，Refresh Token 用于无感续期。

| 属性 | Access Token | Refresh Token |
|------|-------------|---------------|
| 有效期 | 15 分钟 | 7 天 |
| 存储位置 | 前端内存（不存 localStorage） | httpOnly + Secure + SameSite=Strict Cookie |
| 传输方式 | Authorization: Bearer 头 | Cookie 自动携带 |
| 签名算法 | RS256（非对称，公钥可分发） | RS256 |
| 用途 | 接口请求认证 | 续签 Access Token |
| 吊销机制 | 短有效期自然过期 | Redis 黑名单 |

JWT Payload 设计（精简原则，遵循 ADR-003）：

```json
{
  "sub": "0192a3b4-c5d6-7e8f-9a0b-1c2d3e4f5a6b",
  "org": "0192a3b4-c5d6-7e8f-9a0b-1c2d3e4f5a7c",
  "role": "0192a3b4-c5d6-7e8f-9a0b-1c2d3e4f5a8d",
  "iat": 1716633600,
  "exp": 1716634500
}
```

权限列表不在 JWT 中，通过 Redis 缓存 `perm:user:{userId}` 获取，角色变更时主动刷新缓存。

### 2.2 Token 刷新流程

```
前端请求 → 401 (token expired)
  ↓
前端拦截器：用 Refresh Token 调用 POST /auth/refresh
  ↓
后端验证 Refresh Token
  ├─ 有效 → 返回新 Access Token
  └─ 无效/黑名单 → 前端跳转登录页

同一用户最多 5 个活跃 Refresh Token (FIFO 淘汰)
```

FIFO 淘汰机制：Redis 有序集合按时间戳排序，新 Token 入队时检查数量，超过 5 个则淘汰最早的。

### 2.3 Token 黑名单

| 场景 | 操作 | TTL |
|------|------|-----|
| 用户登出 | 将当前 Refresh Token 加入黑名单 | 7 天（等于 Refresh Token 有效期） |
| 修改密码 | 将该用户所有 Refresh Token 加入黑名单 | 7 天 |
| 管理员禁用用户 | 将该用户所有 Refresh Token 加入黑名单 | 7 天 |
| 角色权限变更 | 清除用户权限缓存，不吊销 Token | - |

Redis 黑名单 Key 设计：

```
# 单个 Refresh Token 黑名单
blk:rt:{jti}    → "1"    TTL = 剩余有效期

# 用户全部 Refresh Token 黑名单（通过 Refresh Token 注册表实现）
rt:registry:{userId}  → ZSET of {jti: timestamp}
```

### 2.4 NestJS 实现

#### 2.4.1 JWT 配置

```typescript
// apps/server/src/config/jwt.config.ts
import { registerAs } from '@nestjs/config';

export default registerAs('jwt', () => ({
  accessToken: {
    privateKey: process.env.JWT_ACCESS_PRIVATE_KEY,
    publicKey: process.env.JWT_ACCESS_PUBLIC_KEY,
    expiresIn: '15m',
    algorithm: 'RS256' as const,
  },
  refreshToken: {
    privateKey: process.env.JWT_REFRESH_PRIVATE_KEY,
    publicKey: process.env.JWT_REFRESH_PUBLIC_KEY,
    expiresIn: '7d',
    algorithm: 'RS256' as const,
    cookieName: 'refresh_token',
    cookieOptions: {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict' as const,
      path: '/api/v1/auth/refresh',
      maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days in ms
    },
  },
  maxRefreshTokensPerUser: 5,
}));
```

#### 2.4.2 Auth Module

```typescript
// apps/server/src/modules/auth/auth.module.ts
import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { RedisModule } from '@liaoliaots/nestjs-redis';
import jwtConfig from '../../config/jwt.config';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { JwtStrategy } from './strategies/jwt.strategy';
import { RtStrategy } from './strategies/rt.strategy';
import { TokenBlacklistService } from './token-blacklist.service';
import { UserModule } from '../system/user.module';

@Module({
  imports: [
    UserModule,
    PassportModule.register({ defaultStrategy: 'jwt' }),
    JwtModule.registerAsync({
      useFactory: (config: typeof jwtConfig) => ({
        signOptions: {
          algorithm: config().accessToken.algorithm,
        },
      }),
      inject: [jwtConfig.KEY],
    }),
  ],
  controllers: [AuthController],
  providers: [AuthService, JwtStrategy, RtStrategy, TokenBlacklistService],
  exports: [AuthService],
})
export class AuthModule {}
```

#### 2.4.3 Auth Service

```typescript
// apps/server/src/modules/auth/auth.service.ts
import { Injectable, UnauthorizedException, Inject } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigType } from '@nestjs/config';
import { Redis } from 'ioredis';
import { InjectRedis } from '@liaoliaots/nestjs-redis';
import * as bcrypt from 'bcrypt';
import jwtConfig from '../../config/jwt.config';
import { UsersService } from '../system/users.service';
import { TokenBlacklistService } from './token-blacklist.service';
import { LoginDto } from './dto/login.dto';
import { TokenPayload } from './interfaces/token-payload.interface';

@Injectable()
export class AuthService {
  constructor(
    private readonly usersService: UsersService,
    private readonly jwtService: JwtService,
    private readonly blacklistService: TokenBlacklistService,
    @InjectRedis() private readonly redis: Redis,
    @Inject(jwtConfig.KEY)
    private readonly config: ConfigType<typeof jwtConfig>,
  ) {}

  async login(dto: LoginDto, ip: string) {
    const user = await this.usersService.findByUsername(dto.username);
    if (!user) {
      throw new UnauthorizedException('用户名或密码错误');
    }

    // Check account lock
    const lockKey = `lock:login:${user.id}`;
    const failCount = await this.redis.get(lockKey);
    if (failCount && parseInt(failCount, 10) >= 5) {
      throw new UnauthorizedException('账户已锁定，请30分钟后重试');
    }

    const passwordValid = await bcrypt.compare(dto.password, user.password);
    if (!passwordValid) {
      // Increment failure count
      const newCount = await this.redis.incr(lockKey);
      if (newCount === 1) {
        await this.redis.expire(lockKey, 30 * 60); // 30 minutes TTL
      }
      throw new UnauthorizedException('用户名或密码错误');
    }

    // Clear failure count on success
    await this.redis.del(lockKey);

    if (user.status !== 'ACTIVE') {
      throw new UnauthorizedException('账户已被禁用');
    }

    const payload: TokenPayload = {
      sub: user.id,
      org: user.orgId,
      role: user.roleId,
    };

    const accessToken = this.jwtService.sign(payload, {
      privateKey: this.config.accessToken.privateKey,
      expiresIn: this.config.accessToken.expiresIn,
    });

    const refreshToken = this.jwtService.sign(payload, {
      privateKey: this.config.refreshToken.privateKey,
      expiresIn: this.config.refreshToken.expiresIn,
      // Add jti for blacklisting
    });

    // Register refresh token (FIFO enforcement)
    await this.blacklistService.registerRefreshToken(
      user.id,
      refreshToken,
      this.config.maxRefreshTokensPerUser,
    );

    // Cache user permissions
    await this.cacheUserPermissions(user.id, user.roleId);

    return {
      accessToken,
      refreshToken, // Will be set as cookie in controller
      user: {
        id: user.id,
        username: user.username,
        realName: user.realName,
        orgId: user.orgId,
        roleId: user.roleId,
      },
    };
  }

  async refresh(userId: string, rt: string) {
    // Check if refresh token is blacklisted
    const isBlacklisted = await this.blacklistService.isBlacklisted(rt);
    if (isBlacklisted) {
      throw new UnauthorizedException('Refresh Token 已失效');
    }

    const user = await this.usersService.findById(userId);
    if (!user || user.status !== 'ACTIVE') {
      throw new UnauthorizedException('用户不存在或已被禁用');
    }

    const payload: TokenPayload = {
      sub: user.id,
      org: user.orgId,
      role: user.roleId,
    };

    const accessToken = this.jwtService.sign(payload, {
      privateKey: this.config.accessToken.privateKey,
      expiresIn: this.config.accessToken.expiresIn,
    });

    return { accessToken };
  }

  async logout(userId: string, rt: string) {
    if (rt) {
      await this.blacklistService.blacklistToken(rt);
    }
    // Clear permission cache
    await this.redis.del(`perm:user:${userId}`);
  }

  private async cacheUserPermissions(userId: string, roleId: string) {
    const permissions = await this.usersService.getPermissionCodes(roleId);
    const key = `perm:user:${userId}`;
    await this.redis.sadd(key, ...permissions);
    await this.redis.expire(key, 30 * 60); // 30 minutes TTL
  }
}
```

#### 2.4.4 Token Blacklist Service

```typescript
// apps/server/src/modules/auth/token-blacklist.service.ts
import { Injectable, Inject } from '@nestjs/common';
import { Redis } from 'ioredis';
import { InjectRedis } from '@liaoliaots/nestjs-redis';
import * as jwt from 'jsonwebtoken';

@Injectable()
export class TokenBlacklistService {
  constructor(@InjectRedis() private readonly redis: Redis) {}

  /**
   * Register a refresh token for a user with FIFO eviction.
   * Maintains a sorted set of active refresh tokens per user.
   */
  async registerRefreshToken(
    userId: string,
    token: string,
    maxTokens: number,
  ): Promise<void> {
    const decoded = jwt.decode(token) as { jti?: string; exp?: number };
    const jti = decoded.jti || this.generateJti();
    const now = Date.now();

    const registryKey = `rt:registry:${userId}`;

    // Add new token to sorted set (score = timestamp)
    await this.redis.zadd(registryKey, now, jti);

    // Check count and evict oldest if over limit
    const count = await this.redis.zcard(registryKey);
    if (count > maxTokens) {
      // Remove oldest entries (lowest scores)
      const removed = await this.redis.zpopmin(registryKey, count - maxTokens);
      // Blacklist evicted tokens
      for (let i = 0; i < removed.length; i += 2) {
        const evictedJti = removed[i];
        await this.redis.set(
          `blk:rt:${evictedJti}`,
          '1',
          'EX',
          7 * 24 * 60 * 60,
        );
      }
    }
  }

  /**
   * Add a single refresh token to the blacklist.
   */
  async blacklistToken(token: string): Promise<void> {
    const decoded = jwt.decode(token) as { jti?: string; exp?: number };
    const jti = decoded.jti || token;
    const ttl = decoded.exp
      ? decoded.exp - Math.floor(Date.now() / 1000)
      : 7 * 24 * 60 * 60;

    if (ttl > 0) {
      await this.redis.set(`blk:rt:${jti}`, '1', 'EX', ttl);
    }
  }

  /**
   * Blacklist all refresh tokens for a user (used on password change / user disable).
   */
  async blacklistAllUserTokens(userId: string): Promise<void> {
    const registryKey = `rt:registry:${userId}`;
    const allJtis = await this.redis.zrange(registryKey, 0, -1);

    const pipeline = this.redis.pipeline();
    for (const jti of allJtis) {
      pipeline.set(`blk:rt:${jti}`, '1', 'EX', 7 * 24 * 60 * 60);
    }
    await pipeline.exec();

    // Clear the registry
    await this.redis.del(registryKey);
  }

  /**
   * Check if a token is blacklisted.
   */
  async isBlacklisted(token: string): Promise<boolean> {
    const decoded = jwt.decode(token) as { jti?: string };
    const jti = decoded.jti || token;
    const result = await this.redis.get(`blk:rt:${jti}`);
    return result === '1';
  }

  private generateJti(): string {
    return `rt_${Date.now()}_${Math.random().toString(36).substring(2, 15)}`;
  }
}
```

#### 2.4.5 Auth Controller

```typescript
// apps/server/src/modules/auth/auth.controller.ts
import {
  Controller,
  Post,
  Body,
  Res,
  UseGuards,
  HttpCode,
  HttpStatus,
  Req,
} from '@nestjs/common';
import { Response, Request } from 'express';
import { AuthService } from './auth.service';
import { LoginDto } from './dto/login.dto';
import { RtGuard } from './guards/rt.guard';
import { Public } from '../../common/decorators/public.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import jwtConfig from '../../config/jwt.config';
import { ConfigType } from '@nestjs/config';
import { Inject } from '@nestjs/common';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    @Inject(jwtConfig.KEY)
    private readonly config: ConfigType<typeof jwtConfig>,
  ) {}

  @Public()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  async login(
    @Body() dto: LoginDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.authService.login(dto, req.ip);

    // Set refresh token as httpOnly cookie
    res.cookie(
      this.config.refreshToken.cookieName,
      result.refreshToken,
      this.config.refreshToken.cookieOptions,
    );

    return {
      accessToken: result.accessToken,
      user: result.user,
    };
  }

  @Public()
  @UseGuards(RtGuard)
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  async refresh(
    @CurrentUser('sub') userId: string,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const rt = req.cookies[this.config.refreshToken.cookieName];
    const result = await this.authService.refresh(userId, rt);
    return { accessToken: result.accessToken };
  }

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  async logout(
    @CurrentUser('sub') userId: string,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const rt = req.cookies[this.config.refreshToken.cookieName];
    await this.authService.logout(userId, rt);

    // Clear the cookie
    res.clearCookie(this.config.refreshToken.cookieName, {
      path: this.config.refreshToken.cookieOptions.path,
    });

    return { message: '登出成功' };
  }
}
```

#### 2.4.6 JWT Strategy (Access Token)

```typescript
// apps/server/src/modules/auth/strategies/jwt.strategy.ts
import { Injectable, Inject } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { ConfigType } from '@nestjs/config';
import jwtConfig from '../../../config/jwt.config';
import { TokenPayload } from '../interfaces/token-payload.interface';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy, 'jwt') {
  constructor(
    @Inject(jwtConfig.KEY)
    private readonly config: ConfigType<typeof jwtConfig>,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: config.accessToken.publicKey,
      algorithms: ['RS256'],
    });
  }

  async validate(payload: TokenPayload) {
    // payload = { sub, org, role, iat, exp }
    // Permissions are fetched from Redis cache in the guard
    return {
      userId: payload.sub,
      orgId: payload.org,
      roleId: payload.role,
    };
  }
}
```

#### 2.4.7 RT Strategy (Refresh Token)

```typescript
// apps/server/src/modules/auth/strategies/rt.strategy.ts
import { Injectable, Inject } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { ConfigType } from '@nestjs/config';
import { Request } from 'express';
import jwtConfig from '../../../config/jwt.config';
import { TokenPayload } from '../interfaces/token-payload.interface';
import { TokenBlacklistService } from '../token-blacklist.service';

@Injectable()
export class RtStrategy extends PassportStrategy(Strategy, 'jwt-rt') {
  constructor(
    @Inject(jwtConfig.KEY)
    private readonly config: ConfigType<typeof jwtConfig>,
    private readonly blacklistService: TokenBlacklistService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromExtractors([
        (request: Request) => {
          return request?.cookies?.[config.refreshToken.cookieName] || null;
        },
      ]),
      secretOrKey: config.refreshToken.publicKey,
      algorithms: ['RS256'],
      passReqToCallback: true,
    });
  }

  async validate(req: Request, payload: TokenPayload) {
    const rt = req.cookies[this.config.refreshToken.cookieName];
    const isBlacklisted = await this.blacklistService.isBlacklisted(rt);
    if (isBlacklisted) {
      return null;
    }
    return {
      userId: payload.sub,
      orgId: payload.org,
      roleId: payload.role,
    };
  }
}
```

#### 2.4.8 JwtAuthGuard (全局守卫)

```typescript
// apps/server/src/modules/auth/guards/jwt-auth.guard.ts
import { ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthGuard } from '@nestjs/passport';
import { IS_PUBLIC_KEY } from '../../../common/decorators/public.decorator';

@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {
  constructor(private reflector: Reflector) {
    super();
  }

  canActivate(context: ExecutionContext) {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) {
      return true;
    }
    return super.canActivate(context);
  }
}
```

#### 2.4.9 @Public() 装饰器

```typescript
// apps/server/src/common/decorators/public.decorator.ts
import { SetMetadata } from '@nestjs/common';

export const IS_PUBLIC_KEY = 'isPublic';
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);
```

#### 2.4.10 全局守卫注册

```typescript
// apps/server/src/main.ts (excerpt)
import { NestFactory, Reflector } from '@nestjs/core';
import { AppModule } from './app.module';
import { JwtAuthGuard } from './modules/auth/guards/jwt-auth.guard';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  // Register JwtAuthGuard as global
  const reflector = app.get(Reflector);
  app.useGlobalGuards(new JwtAuthGuard(reflector));

  await app.listen(3000);
}
bootstrap();
```

---

## 3. RBAC 权限模型

### 3.1 三层权限

```
用户(User) → 角色(Role) → 权限(Permission)
                         ├── 菜单权限(MENU): 控制页面可见性
                         ├── 操作权限(OPERATION): 控制按钮/API可见性
                         └── 数据权限(DATA): 控制数据可见范围
```

| 权限类型 | 编码格式 | 说明 | 示例 |
|---------|---------|------|------|
| MENU | `menu:{module}` | 控制前端菜单/页面是否渲染 | `menu:sale`, `menu:report` |
| OPERATION | `{module}:{action}` | 控制按钮/API接口调用权限 | `sale:create`, `sale:delete` |
| DATA | 角色属性 `data_scope` | 控制查询数据范围 | ALL / ORG / SELF |

### 3.2 数据权限范围

| 范围 | 枚举值 | 说明 | SQL 过滤效果 |
|------|-------|------|-------------|
| 全部数据 | `ALL` | 查看所有组织数据 | 无额外条件 |
| 本组织 | `ORG` | 仅查看本组织数据 | `WHERE org_id = :userOrgId` |
| 仅本人 | `SELF` | 仅查看自己创建的数据 | `WHERE created_by = :userId` |
| 本组织及下级 | `SELF_AND_SUB` | 查看本组织及下级组织数据 | `WHERE org_id IN (:orgIds)` |

数据权限通过 `DataScopeInterceptor` 自动注入查询条件，业务代码无需关心。

### 3.3 角色互斥规则

| 规则 | 实现 |
|------|------|
| 系统管理员角色不能被删除或禁用 | Service 层硬编码校验 `role.code === 'SUPER_ADMIN'` 时拒绝 |
| 至少保留一个活跃的系统管理员 | 删除/禁用前查询活跃管理员数量 |
| 角色分配时检查互斥关系 | 互斥角色配置表 `role_exclusions` |
| 同一用户不能同时拥有冲突角色 | 分配时查询已有角色并校验 |

### 3.4 权限缓存

| 项目 | 值 |
|------|-----|
| Redis Key | `perm:user:{userId}` |
| Value | Redis SET，元素为权限编码字符串 |
| TTL | 30 分钟 |
| 更新时机 | 角色权限变更时主动清除相关用户缓存 |
| 清除时机 | 用户登出、用户角色变更、角色权限变更 |

缓存清除策略：

```typescript
// On role permission change
async onRolePermissionsChanged(roleId: string) {
  // Find all users with this role
  const userIds = await this.usersService.findIdsByRole(roleId);
  // Batch delete permission cache
  const pipeline = this.redis.pipeline();
  for (const userId of userIds) {
    pipeline.del(`perm:user:${userId}`);
  }
  await pipeline.exec();
}

// On user logout
await this.redis.del(`perm:user:${userId}`);
```

### 3.5 NestJS 实现

#### 3.5.1 权限实体定义

```typescript
// apps/server/src/modules/system/entities/permission.entity.ts
import {
  Entity,
  PrimaryColumn,
  Column,
  CreateDateColumn,
} from 'typeorm';

export enum PermissionType {
  MENU = 'MENU',
  OPERATION = 'OPERATION',
  DATA = 'DATA',
}

@Entity('permissions')
export class Permission {
  @PrimaryColumn({ type: 'varchar', length: 100 })
  code: string; // e.g., 'sale:create', 'menu:sale'

  @Column({ length: 100 })
  name: string; // e.g., '创建销售单'

  @Column({ type: 'enum', enum: PermissionType })
  type: PermissionType;

  @Column({ length: 50, nullable: true })
  module: string; // e.g., 'sale', 'purchase'

  @Column({ nullable: true })
  description: string;

  @Column({ default: 0 })
  sortOrder: number;

  @CreateDateColumn()
  createdAt: Date;
}
```

#### 3.5.2 @RequirePermissions() 装饰器

```typescript
// apps/server/src/common/decorators/require-permissions.decorator.ts
import { SetMetadata } from '@nestjs/common';

export const PERMISSIONS_KEY = 'permissions';

/**
 * Mark an endpoint with required permission codes.
 * The PermissionsGuard will check the current user's cached permissions.
 *
 * @example
 * @RequirePermissions('sale:create')
 * @Post()
 * async createSale() { ... }
 *
 * @example
 * @RequirePermissions('sale:delete', 'sale:update')
 * @Delete(':id')
 * async deleteSale() { ... }
 */
export const RequirePermissions = (...permissions: string[]) =>
  SetMetadata(PERMISSIONS_KEY, permissions);
```

#### 3.5.3 PermissionsGuard

```typescript
// apps/server/src/common/guards/permissions.guard.ts
import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Inject,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Redis } from 'ioredis';
import { InjectRedis } from '@liaoliaots/nestjs-redis';
import { PERMISSIONS_KEY } from '../decorators/require-permissions.decorator';
import { CurrentUser } from '../decorators/current-user.decorator';

@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(
    private reflector: Reflector,
    @InjectRedis() private readonly redis: Redis,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const requiredPermissions = this.reflector.getAllAndOverride<string[]>(
      PERMISSIONS_KEY,
      [context.getHandler(), context.getClass()],
    );

    // If no permissions required, allow access (auth already checked by JwtAuthGuard)
    if (!requiredPermissions || requiredPermissions.length === 0) {
      return true;
    }

    const request = context.switchToHttp().getRequest();
    const user: CurrentUser = request.user;

    if (!user) {
      throw new ForbiddenException('用户未认证');
    }

    // Fetch permissions from Redis cache
    const cacheKey = `perm:user:${user.userId}`;
    let userPermissions = await this.redis.smembers(cacheKey);

    // Cache miss: load from database and cache
    if (userPermissions.length === 0) {
      // This is a fallback; normally cached on login
      // Triggered if cache expired mid-session
      const permissions = await this.loadPermissionsFromDb(user.roleId);
      if (permissions.length > 0) {
        await this.redis.sadd(cacheKey, ...permissions);
        await this.redis.expire(cacheKey, 30 * 60);
        userPermissions = permissions;
      }
    }

    // Check: user must have ALL required permissions
    const hasPermission = requiredPermissions.every((perm) =>
      userPermissions.includes(perm),
    );

    if (!hasPermission) {
      throw new ForbiddenException(
        `缺少权限: ${requiredPermissions.join(', ')}`,
      );
    }

    return true;
  }

  private async loadPermissionsFromDb(roleId: string): Promise<string[]> {
    // This would inject RolePermissionsRepository in production
    // Simplified for illustration
    return [];
  }
}
```

#### 3.5.4 DataScopeInterceptor

```typescript
// apps/server/src/common/interceptors/data-scope.interceptor.ts
import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
  Inject,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { Redis } from 'ioredis';
import { InjectRedis } from '@liaoliaots/nestjs-redis';

export enum DataScope {
  ALL = 'ALL',
  ORG = 'ORG',
  SELF = 'SELF',
  SELF_AND_SUB = 'SELF_AND_SUB',
}

@Injectable()
export class DataScopeInterceptor implements NestInterceptor {
  constructor(@InjectRedis() private readonly redis: Redis) {}

  async intercept(
    context: ExecutionContext,
    next: CallHandler,
  ): Promise<Observable<any>> {
    const request = context.switchToHttp().getRequest();
    const user = request.user;

    if (!user) {
      return next.handle();
    }

    // Get role's data_scope from cache
    const roleScope = await this.redis.get(`role:scope:${user.roleId}`);
    const dataScope: DataScope = (roleScope as DataScope) || DataScope.SELF;

    // Inject data scope conditions into request for service layer to use
    request.dataScope = {
      scope: dataScope,
      userId: user.userId,
      orgId: user.orgId,
      allowedOrgIds: [], // Populated for SELF_AND_SUB
    };

    // For SELF_AND_SUB, load sub-orgs
    if (dataScope === DataScope.SELF_AND_SUB) {
      const subOrgIds = await this.redis.smembers(
        `org:children:${user.orgId}`,
      );
      request.dataScope.allowedOrgIds = [user.orgId, ...subOrgIds];
    }

    return next.handle();
  }
}
```

#### 3.5.5 数据过滤混入（Service 层使用）

```typescript
// apps/server/src/common/helpers/data-scope-filter.ts
import { SelectQueryBuilder } from 'typeorm';
import { DataScope } from '../interceptors/data-scope.interceptor';

interface DataScopeContext {
  scope: DataScope;
  userId: string;
  orgId: string;
  allowedOrgIds: string[];
}

/**
 * Apply data scope filter to a TypeORM query builder.
 * Automatically injects WHERE conditions based on the user's data scope.
 */
export function applyDataScopeFilter<T>(
  qb: SelectQueryBuilder<T>,
  alias: string,
  scope: DataScopeContext,
): SelectQueryBuilder<T> {
  switch (scope.scope) {
    case DataScope.ALL:
      // No filter needed
      break;
    case DataScope.ORG:
      qb.andWhere(`${alias}.org_id = :dataScopeOrgId`, {
        dataScopeOrgId: scope.orgId,
      });
      break;
    case DataScope.SELF:
      qb.andWhere(`${alias}.created_by = :dataScopeUserId`, {
        dataScopeUserId: scope.userId,
      });
      break;
    case DataScope.SELF_AND_SUB:
      qb.andWhere(`${alias}.org_id IN (:...dataScopeOrgIds)`, {
        dataScopeOrgIds: scope.allowedOrgIds,
      });
      break;
  }
  return qb;
}
```

#### 3.5.6 使用示例

```typescript
// apps/server/src/modules/sale/sale.controller.ts
import { Controller, Get, Post, Body, Query, Req } from '@nestjs/common';
import { Request } from 'express';
import { RequirePermissions } from '../../common/decorators/require-permissions.decorator';
import { DataScopeContext } from '../../common/interceptors/data-scope.interceptor';
import { SalesService } from './sales.service';

@Controller('sales')
export class SalesController {
  constructor(private readonly salesService: SalesService) {}

  @Get()
  @RequirePermissions('sale:list')
  async findAll(@Req() req: Request) {
    return this.salesService.findAll(req.dataScope as DataScopeContext);
  }

  @Post()
  @RequirePermissions('sale:create')
  async create(@Body() dto: CreateSaleDto, @Req() req: Request) {
    dto.createdBy = req.user.userId;
    dto.orgId = req.user.orgId;
    return this.salesService.create(dto);
  }

  @Delete(':id')
  @RequirePermissions('sale:delete')
  async remove(@Req() req: Request) {
    return this.salesService.remove(req.params.id);
  }
}
```

#### 3.5.7 全局守卫注册（完整版）

```typescript
// apps/server/src/main.ts (complete)
import { NestFactory, Reflector } from '@nestjs/core';
import { AppModule } from './app.module';
import { JwtAuthGuard } from './modules/auth/guards/jwt-auth.guard';
import { PermissionsGuard } from './common/guards/permissions.guard';
import { DataScopeInterceptor } from './common/interceptors/data-scope.interceptor';
import { ValidationPipe } from '@nestjs/common';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  const reflector = app.get(Reflector);

  // Global guards: JwtAuthGuard -> PermissionsGuard (order matters)
  app.useGlobalGuards(
    new JwtAuthGuard(reflector),
    new PermissionsGuard(reflector), // Needs Redis injection in module
  );

  // Global interceptor: DataScope
  app.useGlobalInterceptors(app.get(DataScopeInterceptor));

  // Global validation pipe
  app.useGlobalPipes(
    new ValidationPipe({
      transform: true,
      whitelist: true,
      forbidNonWhitelisted: true,
    }),
  );

  await app.listen(3000);
}
bootstrap();
```

---

## 4. 密码安全

### 4.1 密码哈希

| 参数 | 值 | 说明 |
|------|-----|------|
| 算法 | bcrypt | 业界标准，自带盐值 |
| salt rounds | 12 | 平衡安全性和性能（约 250ms/次） |
| 明文存储 | 绝对禁止 | 数据库只存储哈希值 |
| 传输 | 仅通过 HTTPS | 密码不以明文出现在日志中 |

```typescript
// apps/server/src/modules/auth/helpers/password.helper.ts
import * as bcrypt from 'bcrypt';

const SALT_ROUNDS = 12;

export async function hashPassword(plain: string): Promise<string> {
  return bcrypt.hash(plain, SALT_ROUNDS);
}

export async function verifyPassword(
  plain: string,
  hash: string,
): Promise<boolean> {
  return bcrypt.compare(plain, hash);
}
```

### 4.2 密码策略

```typescript
// apps/server/src/modules/auth/dto/change-password.dto.ts
import {
  IsString,
  MinLength,
  MaxLength,
  Matches,
} from 'class-validator';

export class ChangePasswordDto {
  @IsString()
  @MinLength(8)
  @MaxLength(128)
  @Matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]).*$/, {
    message: '密码必须包含大小写字母、数字和特殊字符',
  })
  newPassword: string;

  @IsString()
  oldPassword: string;
}
```

### 4.3 密码历史与初始密码

```typescript
// apps/server/src/modules/auth/helpers/password-history.helper.ts
import { InjectRedis } from '@liaoliaots/nestjs-redis';
import { Redis } from 'ioredis';
import * as bcrypt from 'bcrypt';

const PASSWORD_HISTORY_LIMIT = 3;

export class PasswordHistoryHelper {
  constructor(@InjectRedis() private readonly redis: Redis) {}

  /**
   * Check if the new password was recently used.
   * Stores the last N password hashes in Redis list.
   */
  async isPasswordReused(
    userId: string,
    newPlainPassword: string,
  ): Promise<boolean> {
    const key = `pwd:history:${userId}`;
    const historyHashes = await this.redis.lrange(key, 0, PASSWORD_HISTORY_LIMIT - 1);

    for (const hash of historyHashes) {
      const match = await bcrypt.compare(newPlainPassword, hash);
      if (match) {
        return true; // Password was recently used
      }
    }
    return false;
  }

  /**
   * Record a new password in history.
   */
  async recordPassword(userId: string, newHash: string): Promise<void> {
    const key = `pwd:history:${userId}`;
    const pipeline = this.redis.pipeline();
    pipeline.lpush(key, newHash);
    pipeline.ltrim(key, 0, PASSWORD_HISTORY_LIMIT - 1);
    await pipeline.exec();
  }
}
```

### 4.4 初始密码与强制修改

```typescript
// apps/server/src/modules/system/users.service.ts (excerpt)
async createUser(dto: CreateUserDto): Promise<User> {
  const initialPassword = this.generateInitialPassword();
  const hashedPassword = await hashPassword(initialPassword);

  const user = this.userRepo.create({
    ...dto,
    password: hashedPassword,
    mustChangePassword: true, // Force change on first login
  });

  return this.userRepo.save(user);
}

async login(dto: LoginDto) {
  // ... after successful authentication ...

  if (user.mustChangePassword) {
    return {
      accessToken,
      user,
      requirePasswordChange: true, // Frontend shows change password dialog
    };
  }
}
```

### 4.5 登录失败锁定

已在 [2.4.3 AuthService](#243-auth-service) 中实现。核心逻辑：

- Redis Key: `lock:login:{userId}`
- 失败次数 >= 5 时锁定
- 锁定 TTL: 30 分钟
- 登录成功时清除计数

---

## 5. 输入校验与防护

### 5.1 后端校验 (class-validator)

#### 5.1.1 全局 ValidationPipe

```typescript
// apps/server/src/main.ts (excerpt)
import { ValidationPipe } from '@nestjs/common';

app.useGlobalPipes(
  new ValidationPipe({
    transform: true,           // Auto-transform types (string -> number etc.)
    whitelist: true,           // Strip unknown properties
    forbidNonWhitelisted: true, // Throw error on unknown properties
    transformOptions: {
      enableImplicitConversion: true,
    },
  }),
);
```

#### 5.1.2 DTO 校验示例

```typescript
// apps/server/src/modules/purchase/dto/create-purchase-order.dto.ts
import {
  IsString,
  IsDateString,
  IsUUID,
  IsOptional,
  IsArray,
  ValidateNested,
  IsNumber,
  Min,
  MaxLength,
  IsEnum,
} from 'class-validator';
import { Type } from 'class-transformer';

export class PurchaseOrderItemDto {
  @IsUUID('4')
  materId: string;

  @IsNumber({ maxDecimalPlaces: 3 })
  @Min(0.001)
  weight: number;

  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  costPrice: number;

  @IsNumber()
  @Min(1)
  quantity: number;
}

export class CreatePurchaseOrderDto {
  @IsDateString()
  billDate: string;

  @IsUUID('4')
  vendorId: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  remark?: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => PurchaseOrderItemDto)
  items: PurchaseOrderItemDto[];
}
```

#### 5.1.3 自定义验证装饰器

```typescript
// apps/server/src/common/decorators/validators/is-mater-code.decorator.ts
import {
  registerDecorator,
  ValidationOptions,
  ValidationArguments,
} from 'class-validator';

/**
 * Validates jewelry material code format: [大类代码]-[小类代码]-[流水号]
 * Example: ZZ-ED-000123
 */
export function IsMaterCode(validationOptions?: ValidationOptions) {
  return function (object: Object, propertyName: string) {
    registerDecorator({
      name: 'isMaterCode',
      target: object.constructor,
      propertyName,
      options: validationOptions,
      validator: {
        validate(value: any, args: ValidationArguments) {
          if (typeof value !== 'string') return false;
          // Pattern: 2-4 uppercase letters, dash, 2-4 uppercase letters, dash, 6 digits
          const pattern = /^[A-Z]{2,4}-[A-Z]{2,4}-\d{6}$/;
          return pattern.test(value);
        },
        defaultMessage(args: ValidationArguments) {
          return `${args.property} 格式不正确，应为: [大类代码]-[小类代码]-[流水号]`;
        },
      },
    });
  };
}
```

```typescript
// apps/server/src/common/decorators/validators/is-barcode.decorator.ts
import {
  registerDecorator,
  ValidationOptions,
  ValidationArguments,
} from 'class-validator';

/**
 * Validates barcode format (EAN-13, Code128, or custom internal barcode).
 */
export function IsBarcode(validationOptions?: ValidationOptions) {
  return function (object: Object, propertyName: string) {
    registerDecorator({
      name: 'isBarcode',
      target: object.constructor,
      propertyName,
      options: validationOptions,
      validator: {
        validate(value: any, args: ValidationArguments) {
          if (typeof value !== 'string') return false;
          // Allow EAN-13 (13 digits), Code128 (alphanumeric), or internal format
          return /^[A-Z0-9\-]{4,30}$/.test(value);
        },
        defaultMessage(args: ValidationArguments) {
          return `${args.property} 条码格式不正确`;
        },
      },
    });
  };
}
```

### 5.2 SQL 注入防护

#### 5.2.1 绝对禁止拼接 SQL

```typescript
// WRONG - SQL Injection vulnerable
async search(keyword: string) {
  return this.repo.query(
    `SELECT * FROM materials WHERE name LIKE '%${keyword}%'`
  );
}

// CORRECT - Parameterized query via TypeORM
async search(keyword: string) {
  return this.repo
    .createQueryBuilder('m')
    .where('m.name ILIKE :keyword', { keyword: `%${keyword}%` })
    .getMany();
}
```

#### 5.2.2 排序字段白名单

```typescript
// apps/server/src/common/helpers/safe-sort.helper.ts

/**
 * Whitelist of allowed sort columns to prevent SQL injection
 * in ORDER BY clauses that come from user input.
 */
const ALLOWED_SORT_COLUMNS: Record<string, Set<string>> = {
  materials: new Set([
    'mater_code', 'name', 'weight', 'cost_price', 'sale_price',
    'status', 'in_date', 'created_at', 'updated_at',
  ]),
  sales: new Set([
    'bill_no', 'sale_date', 'total_amount', 'status',
    'created_at', 'updated_at',
  ]),
  vendors: new Set([
    'vendor_no', 'vendor_name', 'mobile', 'created_at',
  ]),
  audit_logs: new Set([
    'created_at', 'action', 'username', 'entity_type',
  ]),
};

const DEFAULT_SORT_COLUMN = 'created_at';
const ALLOWED_DIRECTIONS = new Set(['ASC', 'DESC']);

export function sanitizeSortParams(
  tableName: string,
  sortField?: string,
  sortOrder?: string,
): { field: string; order: 'ASC' | 'DESC' } {
  const allowed = ALLOWED_SORT_COLUMNS[tableName] || new Set([DEFAULT_SORT_COLUMN]);

  const field = sortField && allowed.has(sortField) ? sortField : DEFAULT_SORT_COLUMN;
  const order = sortOrder && ALLOWED_DIRECTIONS.has(sortOrder.toUpperCase())
    ? sortOrder.toUpperCase() as 'ASC' | 'DESC'
    : 'DESC';

  return { field, order };
}
```

### 5.3 XSS 防护

#### 5.3.1 HTML 转义工具

```typescript
// apps/server/src/common/utils/sanitize.util.ts
import { escape } from 'class-sanitizer';

/**
 * HTML-escape user input before storage to prevent stored XSS.
 * Applied automatically via interceptor or entity subscriber.
 */
export function sanitizeHtml(input: string): string {
  if (!input || typeof input !== 'string') return input;

  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#x27;')
    .replace(/\//g, '&#x2F;');
}

/**
 * Recursively sanitize all string fields in an object.
 */
export function sanitizeObject<T extends Record<string, any>>(obj: T): T {
  const result = { ...obj };
  for (const key of Object.keys(result)) {
    if (typeof result[key] === 'string') {
      result[key] = sanitizeHtml(result[key]);
    } else if (typeof result[key] === 'object' && result[key] !== null) {
      result[key] = sanitizeObject(result[key]);
    }
  }
  return result;
}
```

#### 5.3.2 Content-Security-Policy 头

```typescript
// apps/server/src/main.ts (excerpt)
import helmet from 'helmet';

app.use(
  helmet.contentSecurityPolicy({
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"], // Ant Design requires inline styles
      imgSrc: ["'self'", 'data:', 'blob:', process.env.OSS_URL].filter(Boolean),
      fontSrc: ["'self'"],
      connectSrc: ["'self'", process.env.API_URL].filter(Boolean),
      frameSrc: ["'none'"],
      objectSrc: ["'none'"],
      upgradeInsecureRequests: [],
    },
  }),
);

// Other security headers via helmet
app.use(helmet.frameguard({ action: 'deny' }));
app.use(helmet.hidePoweredBy());
app.use(helmet.hsts({
  maxAge: 31536000,
  includeSubDomains: true,
  preload: true,
}));
app.use(helmet.noSniff());
app.use(helmet.referrerPolicy({ policy: 'strict-origin-when-cross-origin' }));
```

#### 5.3.3 HttpOnly Cookie

Refresh Token 存储在 HttpOnly + Secure + SameSite=Strict Cookie 中，JavaScript 无法读取，防止 XSS 窃取 Token。详见 [2.4.1 JWT 配置](#241-jwt-配置)。

### 5.4 文件上传安全

#### 5.4.1 上传配置

```typescript
// apps/server/src/modules/upload/upload.config.ts
import { MulterOptions } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';

const ALLOWED_IMAGE_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.webp'];
const ALLOWED_DOC_EXTENSIONS = ['.xlsx', '.pdf'];
const MAX_IMAGE_SIZE = 10 * 1024 * 1024;   // 10 MB
const MAX_DOC_SIZE = 50 * 1024 * 1024;      // 50 MB

const MIME_WHITELIST = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/pdf',
]);

export const uploadOptions: MulterOptions = {
  storage: memoryStorage(), // Store in memory, then write to MinIO/OSS

  limits: {
    fileSize: MAX_DOC_SIZE, // Max across all types
    files: 5,               // Max 5 files per request
  },

  fileFilter: (_req, file, callback) => {
    // Check MIME type
    if (!MIME_WHITELIST.has(file.mimetype)) {
      callback(new Error(`不支持的文件类型: ${file.mimetype}`), false);
      return;
    }

    // Check extension
    const ext = file.originalname
      .toLowerCase()
      .substring(file.originalname.lastIndexOf('.'));
    const allAllowed = [...ALLOWED_IMAGE_EXTENSIONS, ...ALLOWED_DOC_EXTENSIONS];
    if (!allAllowed.includes(ext)) {
      callback(new Error(`不支持的文件扩展名: ${ext}`), false);
      return;
    }

    callback(null, true);
  },
};
```

#### 5.4.2 文件名随机化

```typescript
// apps/server/src/modules/upload/upload.service.ts
import { randomUUID } from 'crypto';
import * as path from 'path';

export class UploadService {
  /**
   * Generate a randomized filename to prevent:
   * - Path traversal attacks
   * - Filename collision
   * - Information leakage via filenames
   */
  private generateSafeFilename(originalName: string): string {
    const ext = path.extname(originalName).toLowerCase();
    const uuid = randomUUID();
    const timestamp = Date.now();
    return `${timestamp}_${uuid}${ext}`;
  }

  /**
   * Verify the upload directory is not executable.
   * In practice, files go to MinIO/OSS, not filesystem.
   */
  private validateStoragePath(destPath: string): void {
    const resolved = path.resolve(destPath);
    const allowedPrefix = path.resolve(process.env.UPLOAD_DIR || '/tmp/uploads');
    if (!resolved.startsWith(allowedPrefix)) {
      throw new Error('Invalid upload path');
    }
  }
}
```

#### 5.4.3 上传 Controller

```typescript
// apps/server/src/modules/upload/upload.controller.ts
import {
  Controller,
  Post,
  UseInterceptors,
  UploadedFile,
  UploadedFiles,
  BadRequestException,
  UseGuards,
} from '@nestjs/common';
import { FileInterceptor, FilesInterceptor } from '@nestjs/platform-express';
import { uploadOptions } from './upload.config';
import { UploadService } from './upload.service';
import { RequirePermissions } from '../../common/decorators/require-permissions.decorator';

@Controller('upload')
export class UploadController {
  constructor(private readonly uploadService: UploadService) {}

  @Post('image')
  @UseInterceptors(FileInterceptor('file', {
    ...uploadOptions,
    limits: { fileSize: 10 * 1024 * 1024 }, // 10MB for images
  }))
  @RequirePermissions('upload:image')
  async uploadImage(@UploadedFile() file: Express.Multer.File) {
    if (!file) {
      throw new BadRequestException('请选择要上传的文件');
    }

    // Additional MIME validation (file magic bytes, not just header)
    const isValidImage = await this.uploadService.validateImageMagicBytes(
      file.buffer,
    );
    if (!isValidImage) {
      throw new BadRequestException('文件内容与扩展名不匹配');
    }

    const result = await this.uploadService.storeImage(file);
    return { url: result.url, key: result.key };
  }

  @Post('document')
  @UseInterceptors(FileInterceptor('file', {
    ...uploadOptions,
    limits: { fileSize: 50 * 1024 * 1024 }, // 50MB for docs
  }))
  @RequirePermissions('upload:document')
  async uploadDocument(@UploadedFile() file: Express.Multer.File) {
    if (!file) {
      throw new BadRequestException('请选择要上传的文件');
    }
    const result = await this.uploadService.storeDocument(file);
    return { url: result.url, key: result.key };
  }
}
```

### 5.5 Excel 导入安全

```typescript
// apps/server/src/common/utils/excel-import.util.ts
import * as ExcelJS from 'exceljs';
import { BadRequestException } from '@nestjs/common';

const MAX_ROWS = 5000;
const MAX_CELL_LENGTH = 500;

/**
 * Formula injection characters that must be stripped from cell values.
 * Prevents CSV/Excel formula injection (CVE-2023-xxx family).
 */
const FORMULA_PREFIXES = ['=', '+', '-', '@', '\t', '\r'];

export class ExcelImportUtil {
  /**
   * Stream-parse an Excel file to prevent OOM on large files.
   * Enforces row limits and cell content limits.
   */
  static async safeParse(
    buffer: Buffer,
    sheetIndex: number = 0,
  ): Promise<any[]> {
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(buffer);

    const worksheet = workbook.worksheets[sheetIndex];
    if (!worksheet) {
      throw new BadRequestException('工作表不存在');
    }

    // Check row count before parsing
    const rowCount = worksheet.rowCount;
    if (rowCount > MAX_ROWS + 1) {
      // +1 for header row
      throw new BadRequestException(`数据行数超过上限 ${MAX_ROWS} 行`);
    }

    const rows: any[] = [];

    worksheet.eachRow((row, rowNumber) => {
      if (rowNumber === 1) return; // Skip header

      const values: any[] = [];
      row.eachCell({ includeEmpty: true }, (cell) => {
        let value = cell.value;

        // Handle rich text
        if (value && typeof value === 'object' && 'richText' in value) {
          value = (value as ExcelJS.CellRichTextValue)
            .richText.map((r) => r.text)
            .join('');
        }

        // Convert to string for validation
        const strValue = String(value ?? '');

        // Enforce cell length limit
        if (strValue.length > MAX_CELL_LENGTH) {
          throw new BadRequestException(
            `第 ${rowNumber} 行某单元格内容超过 ${MAX_CELL_LENGTH} 字符`,
          );
        }

        // Sanitize formula injection
        values.push(ExcelImportUtil.sanitizeFormulaInjection(strValue));
      });

      rows.push(values);
    });

    return rows;
  }

  /**
   * Remove leading characters that could trigger formula execution
   * in Excel or other spreadsheet software.
   */
  private static sanitizeFormulaInjection(value: string): string {
    if (!value || value.length === 0) return value;

    let sanitized = value;
    while (
      sanitized.length > 0 &&
      FORMULA_PREFIXES.includes(sanitized[0])
    ) {
      sanitized = sanitized.substring(1);
    }

    return sanitized;
  }
}
```

---

## 6. CORS 配置

### 6.1 环境白名单

| 环境 | 允许的 Origin | 说明 |
|------|-------------|------|
| 开发环境 | `http://localhost:5173`, `http://localhost:3000` | Vite dev server + API |
| 预发环境 | `https://staging.xxx.com` | 预发域名 |
| 生产环境 | `https://erp.xxx.com` | 通过环境变量配置 |

### 6.2 NestJS CORS 配置

```typescript
// apps/server/src/main.ts (excerpt)
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  const allowedOrigins = process.env.CORS_ORIGINS
    ? process.env.CORS_ORIGINS.split(',')
    : ['http://localhost:5173', 'http://localhost:3000'];

  app.enableCors({
    origin: (origin, callback) => {
      // Allow requests without origin (mobile apps, curl, server-to-server)
      if (!origin) return callback(null, true);

      if (allowedOrigins.includes(origin)) {
        callback(null, true);
      } else {
        callback(new Error(`CORS: Origin ${origin} not allowed`), false);
      }
    },
    credentials: true, // Required for httpOnly cookies
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
    exposedHeaders: ['Content-Disposition'], // For file downloads
    maxAge: 3600, // Preflight cache: 1 hour
  });

  await app.listen(3000);
}
bootstrap();
```

### 6.3 环境变量配置

```bash
# .env.development
CORS_ORIGINS=http://localhost:5173,http://localhost:3000

# .env.staging
CORS_ORIGINS=https://staging.xxx.com

# .env.production
CORS_ORIGINS=https://erp.xxx.com
```

---

## 7. 限流策略

### 7.1 限流规则

| 接口类型 | 限流规则 | 算法 | 说明 |
|---------|---------|------|------|
| 全局 | 60 次/分钟/IP | Redis 滑动窗口 | 保护所有接口 |
| 登录 | 5 次/分钟/IP | Redis 滑动窗口 | 防止暴力破解 |
| 导入/导出 | 10 次/分钟/用户 | Redis 滑动窗口 | 防止资源耗尽 |

### 7.2 自定义限流 Guard

```typescript
// apps/server/src/common/guards/throttle.guard.ts
import {
  Injectable,
  CanActivate,
  ExecutionContext,
  TooManyRequestsException,
  Inject,
} from '@nestjs/common';
import { Redis } from 'ioredis';
import { InjectRedis } from '@liaoliaots/nestjs-redis';
import { Reflector } from '@nestjs/core';

export interface ThrottleOptions {
  limit: number;     // Max requests
  windowMs: number;  // Time window in milliseconds
  keyPrefix: string; // Redis key prefix
  keyBy: 'ip' | 'user'; // Rate limit by IP or user ID
}

export const THROTTLE_OPTIONS = 'throttle:options';

@Injectable()
export class ThrottleGuard implements CanActivate {
  constructor(
    @InjectRedis() private readonly redis: Redis,
    private reflector: Reflector,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const options = this.reflector.get<ThrottleOptions>(
      THROTTLE_OPTIONS,
      context.getHandler(),
    );

    if (!options) return true;

    const request = context.switchToHttp().getRequest();
    const key = this.resolveKey(request, options);
    const redisKey = `${options.keyPrefix}:${key}`;

    // Sliding window using sorted set
    const now = Date.now();
    const windowStart = now - options.windowMs;

    const pipeline = this.redis.pipeline();
    pipeline.zremrangebyscore(redisKey, 0, windowStart);
    pipeline.zadd(redisKey, now, `${now}:${Math.random()}`);
    pipeline.zcard(redisKey);
    pipeline.pexpire(redisKey, options.windowMs);

    const results = await pipeline.exec();
    const count = results?.[2]?.[1] as number;

    if (count > options.limit) {
      throw new TooManyRequestsException(
        `请求过于频繁，请稍后重试 (限制: ${options.limit}次/${options.windowMs / 1000}秒)`,
      );
    }

    return true;
  }

  private resolveKey(request: any, options: ThrottleOptions): string {
    if (options.keyBy === 'user' && request.user?.userId) {
      return request.user.userId;
    }
    return request.ip || 'unknown';
  }
}
```

### 7.3 限流装饰器

```typescript
// apps/server/src/common/decorators/throttle.decorator.ts
import { SetMetadata } from '@nestjs/common';
import { THROTTLE_OPTIONS, ThrottleOptions } from '../guards/throttle.guard';

export const Throttle = (options: Partial<ThrottleOptions>) =>
  SetMetadata(THROTTLE_OPTIONS, {
    limit: 60,
    windowMs: 60 * 1000,
    keyPrefix: 'throttle',
    keyBy: 'ip',
    ...options,
  });
```

### 7.4 使用示例

```typescript
// apps/server/src/modules/auth/auth.controller.ts (excerpt)
import { Throttle } from '../../common/decorators/throttle.decorator';

@Controller('auth')
export class AuthController {

  @Public()
  @Throttle({
    limit: 5,
    windowMs: 60 * 1000,
    keyPrefix: 'throttle:login',
    keyBy: 'ip',
  })
  @Post('login')
  async login() { /* ... */ }
}

// apps/server/src/modules/upload/upload.controller.ts (excerpt)
@Controller('upload')
export class UploadController {

  @Throttle({
    limit: 10,
    windowMs: 60 * 1000,
    keyPrefix: 'throttle:import',
    keyBy: 'user',
  })
  @Post('import')
  async importExcel() { /* ... */ }
}
```

---

## 8. HTTPS 配置

### 8.1 强制 HTTPS 策略

所有环境（开发除外）强制 HTTPS，HTTP 请求自动 301 跳转到 HTTPS。

### 8.2 Nginx SSL 配置

```nginx
# docker/nginx/ssl.conf

server {
    listen 80;
    server_name erp.xxx.com;
    return 301 https://$server_name$request_uri;
}

server {
    listen 443 ssl http2;
    server_name erp.xxx.com;

    # TLS configuration
    ssl_certificate     /etc/letsencrypt/live/erp.xxx.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/erp.xxx.com/privkey.pem;

    # TLS 1.2+ only
    ssl_protocols TLSv1.2 TLSv1.3;

    # Strong cipher suites only
    ssl_ciphers 'ECDHE-ECDSA-AES128-GCM-SHA256:ECDHE-RSA-AES128-GCM-SHA256:ECDHE-ECDSA-AES256-GCM-SHA384:ECDHE-RSA-AES256-GCM-SHA384:ECDHE-ECDSA-CHACHA20-POLY1305:ECDHE-RSA-CHACHA20-POLY1305:DHE-RSA-AES128-GCM-SHA256:DHE-RSA-AES256-GCM-SHA384';
    ssl_prefer_server_ciphers on;

    # Session settings
    ssl_session_cache shared:SSL:10m;
    ssl_session_timeout 10m;
    ssl_session_tickets off;

    # OCSP Stapling
    ssl_stapling on;
    ssl_stapling_verify on;
    resolver 8.8.8.8 8.8.4.4 valid=300s;
    resolver_timeout 5s;

    # HSTS header (tell browsers to only use HTTPS for 1 year)
    add_header Strict-Transport-Security "max-age=31536000; includeSubDomains; preload" always;

    # Security headers
    add_header X-Content-Type-Options "nosniff" always;
    add_header X-Frame-Options "DENY" always;
    add_header X-XSS-Protection "1; mode=block" always;
    add_header Referrer-Policy "strict-origin-when-cross-origin" always;
    add_header Permissions-Policy "camera=(), microphone=(), geolocation=()" always;

    # Proxy to NestJS backend
    location /api/ {
        proxy_pass http://api:3000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;

        # Timeouts for long-running requests (reports, imports)
        proxy_read_timeout 300s;
        proxy_send_timeout 300s;

        # Body size limit for file uploads
        client_max_body_size 50m;
    }

    # Serve React SPA
    location / {
        root /usr/share/nginx/html;
        try_files $uri $uri/ /index.html;

        # Cache static assets
        location ~* \.(js|css|png|jpg|jpeg|gif|ico|svg|woff2?)$ {
            expires 30d;
            add_header Cache-Control "public, immutable";
        }
    }
}
```

### 8.3 Let's Encrypt 自动续期

```yaml
# docker/docker-compose.yml (excerpt for certbot)
services:
  certbot:
    image: certbot/certbot
    volumes:
      - ./certbot/conf:/etc/letsencrypt
      - ./certbot/www:/var/www/certbot
    entrypoint: "/bin/sh -c 'trap exit TERM; while :; do certbot renew; sleep 12h & wait $${!}; done;'"
```

Crontab 自动续期（备选方案）：

```bash
# /etc/cron.d/certbot-renew
0 3 * * * root certbot renew --quiet --post-hook "docker compose restart nginx"
```

---

## 9. 审计日志

### 9.1 设计原则

| 原则 | 实现 |
|------|------|
| 自动记录 | TypeORM Entity Subscriber 自动捕获所有写操作 |
| 不可篡改 | 数据库级约束：无 UPDATE/DELETE 权限（使用独立数据库角色） |
| 不可绕过 | 在 ORM 层拦截，业务代码无法跳过 |
| 完整记录 | 记录变更前后数据差异 |
| 保留策略 | 0-90 天全量，90 天后归档到冷存储 |

### 9.2 审计日志实体

```typescript
// apps/server/src/common/entities/audit-log.entity.ts
import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  Index,
} from 'typeorm';

export enum AuditAction {
  CREATE = 'CREATE',
  UPDATE = 'UPDATE',
  DELETE = 'DELETE',
}

@Entity('audit_logs')
@Index('idx_audit_entity', ['entityType', 'entityId'])
@Index('idx_audit_user', ['userId'])
@Index('idx_audit_created', ['createdAt'])
export class AuditLog {
  @PrimaryGeneratedColumn('increment', { type: 'bigint' })
  id: number;

  @Column({ name: 'user_id', type: 'uuid' })
  userId: string;

  @Column({ length: 50 })
  username: string;

  @Column({ name: 'org_id', type: 'uuid' })
  orgId: string;

  @Column({ length: 50, name: 'action' })
  action: AuditAction;

  @Column({ length: 100, name: 'entity_type' })
  entityType: string; // e.g., 'Sale', 'Material', 'Vendor'

  @Column({ name: 'entity_id', type: 'uuid' })
  entityId: string;

  @Column({ type: 'jsonb', nullable: true, name: 'before_data' })
  beforeData: Record<string, any> | null;

  @Column({ type: 'jsonb', nullable: true, name: 'after_data' })
  afterData: Record<string, any> | null;

  @Column({ type: 'jsonb', nullable: true })
  metadata: Record<string, any> | null;

  @Column({ length: 50, nullable: true })
  ip: string;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;
}
```

### 9.3 TypeORM Subscriber（自动审计）

```typescript
// apps/server/src/common/subscribers/audit.subscriber.ts
import {
  EntitySubscriberInterface,
  EventSubscriber,
  InsertEvent,
  UpdateEvent,
  RemoveEvent,
  Connection,
} from 'typeorm';
import { Injectable, Scope } from '@nestjs/common';
import { AuditLog, AuditAction } from '../entities/audit-log.entity';

@EventSubscriber()
@Injectable({ scope: Scope.REQUEST })
export class AuditSubscriber implements EntitySubscriberInterface {
  private userId: string;
  private username: string;
  private orgId: string;
  private ip: string;

  // Entities to audit (all business entities)
  private readonly AUDITED_ENTITIES = new Set([
    'Material',
    'PurchaseOrder',
    'Sale',
    'SaleItem',
    'Vendor',
    'OutboundOrder',
    'StockCheck',
    'Charge',
    'Receive',
    'Pay',
    'User',
    'Role',
    'Permission',
  ]);

  // Fields to exclude from audit (sensitive or noisy)
  private readonly EXCLUDED_FIELDS = new Set([
    'password',
    'updatedAt',
  ]);

  constructor(connection: Connection) {
    connection.subscribers.push(this);
  }

  setUserContext(userId: string, username: string, orgId: string, ip: string) {
    this.userId = userId;
    this.username = username;
    this.orgId = orgId;
    this.ip = ip;
  }

  beforeInsert(event: InsertEvent<any>) {
    this.recordAudit(AuditAction.CREATE, event.metadata.name, event.entity?.id, null, event.entity);
  }

  beforeUpdate(event: UpdateEvent<any>) {
    if (!this.AUDITED_ENTITIES.has(event.metadata.name)) return;

    const before = this.sanitizeEntity(event.databaseEntity);
    const after = this.sanitizeEntity(event.entity);

    // Only record if there are actual changes
    const diff = this.computeDiff(before, after);
    if (Object.keys(diff).length === 0) return;

    this.recordAudit(
      AuditAction.UPDATE,
      event.metadata.name,
      event.entity?.id,
      before,
      after,
    );
  }

  beforeRemove(event: RemoveEvent<any>) {
    if (!this.AUDITED_ENTITIES.has(event.metadata.name)) return;

    this.recordAudit(
      AuditAction.DELETE,
      event.metadata.name,
      event.entity?.id,
      this.sanitizeEntity(event.entity),
      null,
    );
  }

  private async recordAudit(
    action: AuditAction,
    entityType: string,
    entityId: string,
    beforeData: Record<string, any> | null,
    afterData: Record<string, any> | null,
  ) {
    // Get repository from the current connection
    // Use raw query for reliability (avoid circular subscriber trigger)
    const repo = this.connection?.getRepository(AuditLog);
    if (!repo) return;

    await repo.insert({
      userId: this.userId,
      username: this.username,
      orgId: this.orgId,
      action,
      entityType,
      entityId,
      beforeData,
      afterData,
      ip: this.ip,
    });
  }

  private sanitizeEntity(entity: any): Record<string, any> | null {
    if (!entity) return null;
    const sanitized: Record<string, any> = {};

    for (const [key, value] of Object.entries(entity)) {
      if (this.EXCLUDED_FIELDS.has(key)) continue;
      sanitized[key] = value;
    }

    return sanitized;
  }

  private computeDiff(
    before: Record<string, any>,
    after: Record<string, any>,
  ): Record<string, any> {
    const diff: Record<string, any> = {};
    const allKeys = new Set([...Object.keys(before || {}), ...Object.keys(after || {})]);

    for (const key of allKeys) {
      if (this.EXCLUDED_FIELDS.has(key)) continue;
      const beforeVal = JSON.stringify(before?.[key]);
      const afterVal = JSON.stringify(after?.[key]);
      if (beforeVal !== afterVal) {
        diff[key] = { before: before?.[key], after: after?.[key] };
      }
    }

    return diff;
  }
}
```

### 9.4 数据库级约束（防止篡改）

```sql
-- Create a dedicated audit role with INSERT-only permission
CREATE ROLE audit_writer NOINHERIT;

-- Grant INSERT only on audit_logs
GRANT INSERT ON TABLE audit_logs TO audit_writer;

-- Revoke UPDATE and DELETE from all roles
REVOKE UPDATE, DELETE ON TABLE audit_logs FROM PUBLIC;

-- Add trigger to prevent updates and deletes
CREATE OR REPLACE FUNCTION prevent_audit_modification()
RETURNS TRIGGER AS $$
BEGIN
    RAISE EXCEPTION 'audit_logs table is append-only: % operations are not allowed', TG_OP;
    RETURN NULL;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_prevent_audit_update
    BEFORE UPDATE ON audit_logs
    FOR EACH ROW EXECUTE FUNCTION prevent_audit_modification();

CREATE TRIGGER trg_prevent_audit_delete
    BEFORE DELETE ON audit_logs
    FOR EACH ROW EXECUTE FUNCTION prevent_audit_modification();
```

### 9.5 归档策略

```sql
-- Monthly partition for audit_logs (using PostgreSQL native partitioning)
-- This allows efficient archival of old partitions

-- Archive audit logs older than 90 days
CREATE TABLE IF NOT EXISTS audit_logs_archive (LIKE audit_logs INCLUDING ALL);

-- Archive job (run monthly via cron or BullMQ scheduled task)
INSERT INTO audit_logs_archive
SELECT * FROM audit_logs
WHERE created_at < NOW() - INTERVAL '90 days'
ON CONFLICT DO NOTHING;

-- After successful archive, truncate old data from main table
-- (Only after verifying archive integrity)
DELETE FROM audit_logs
WHERE created_at < NOW() - INTERVAL '90 days';
```

---

## 10. 敏感数据保护

### 10.1 数据脱敏规则

| 字段 | 脱敏规则 | 示例 |
|------|---------|------|
| 手机号 | 中间4位替换为 `****` | `138****1234` |
| 密码 | 永不返回 | API 响应中不包含 password 字段 |
| 成本价 | 字段级权限控制 | 需要 `view_cost` 权限才能查看 |
| 身份证号 | 前3后4，中间 `*` | `310***********1234` |
| 银行卡号 | 前6后4，中间 `*` | `622202******1234` |

### 10.2 脱敏工具函数

```typescript
// apps/server/src/common/utils/masking.util.ts

export class MaskingUtil {
  /**
   * Mask mobile phone number: 138****1234
   */
  static maskMobile(mobile: string): string {
    if (!mobile || mobile.length < 7) return mobile;
    return mobile.substring(0, 3) + '****' + mobile.substring(mobile.length - 4);
  }

  /**
   * Mask identity card: 310***********1234
   */
  static maskIdCard(idCard: string): string {
    if (!idCard || idCard.length < 8) return idCard;
    return idCard.substring(0, 3) + '*'.repeat(idCard.length - 7) + idCard.substring(idCard.length - 4);
  }

  /**
   * Mask bank card number: 622202******1234
   */
  static maskBankCard(cardNo: string): string {
    if (!cardNo || cardNo.length < 10) return cardNo;
    return cardNo.substring(0, 6) + '******' + cardNo.substring(cardNo.length - 4);
  }
}
```

### 10.3 字段级权限控制（成本价）

```typescript
// apps/server/src/common/interceptors/field-permission.interceptor.ts
import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
  Inject,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { Redis } from 'ioredis';
import { InjectRedis } from '@liaoliaots/nestjs-redis';

/**
 * Interceptor that removes sensitive fields based on user permissions.
 * Applied to responses containing material cost prices.
 */
@Injectable()
export class FieldPermissionInterceptor implements NestInterceptor {
  constructor(@InjectRedis() private readonly redis: Redis) {}

  async intercept(context: ExecutionContext, next: CallHandler): Promise<Observable<any>> {
    const request = context.switchToHttp().getRequest();
    const user = request.user;

    if (!user) {
      return next.handle();
    }

    // Check if user has cost view permission
    const cacheKey = `perm:user:${user.userId}`;
    const hasCostPermission = await this.redis.sismember(cacheKey, 'view_cost');

    if (hasCostPermission) {
      // User can see cost prices
      return next.handle();
    }

    // Remove cost price fields from response
    return next.handle().pipe(
      map((data) => this.stripCostFields(data)),
    );
  }

  private stripCostFields(data: any): any {
    if (!data) return data;

    if (Array.isArray(data)) {
      return data.map((item) => this.stripCostFields(item));
    }

    if (typeof data === 'object') {
      const result = { ...data };

      // Strip cost-related fields
      const costFields = ['costPrice', 'cost_price', 'totalCostPrice', 'total_cost_price'];
      for (const field of costFields) {
        if (field in result) {
          result[field] = null;
        }
      }

      // Recursively strip nested objects (e.g., items in a sale)
      for (const key of Object.keys(result)) {
        if (typeof result[key] === 'object' && result[key] !== null) {
          result[key] = this.stripCostFields(result[key]);
        }
      }

      return result;
    }

    return data;
  }
}
```

### 10.4 密码和 Token 日志保护

```typescript
// apps/server/src/common/interceptors/logging.interceptor.ts
import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
  Logger,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { tap } from 'rxjs/operators';

const SENSITIVE_FIELDS = new Set([
  'password',
  'newPassword',
  'oldPassword',
  'accessToken',
  'refreshToken',
  'token',
  'authorization',
  'cookie',
]);

@Injectable()
export class LoggingInterceptor implements NestInterceptor {
  private readonly logger = new Logger('HTTP');

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const request = context.switchToHttp().getRequest();
    const { method, url, body, headers } = request;

    // Sanitize request body for logging
    const sanitizedBody = this.sanitizeForLogging(body);
    const sanitizedHeaders = this.sanitizeForLogging(headers);

    this.logger.log({
      method,
      url,
      body: sanitizedBody,
      headers: sanitizedHeaders,
      ip: request.ip,
    });

    return next.handle().pipe(
      tap((response) => {
        // Sanitize response for logging
        const sanitizedResponse = this.sanitizeForLogging(response);
        this.logger.log({
          method,
          url,
          response: sanitizedResponse,
        });
      }),
    );
  }

  private sanitizeForLogging(obj: any): any {
    if (!obj || typeof obj !== 'object') return obj;

    const sanitized = { ...obj };
    for (const key of Object.keys(sanitized)) {
      if (SENSITIVE_FIELDS.has(key.toLowerCase())) {
        sanitized[key] = '***REDACTED***';
      }
    }
    return sanitized;
  }
}
```

---

## 11. Docker Secrets

### 11.1 原则

| 原则 | 说明 |
|------|------|
| 不提交明文密码 | docker-compose.yml 中不包含任何密码 |
| .env 不提交 Git | `.gitignore` 包含 `.env`, `.env.*` |
| 生产环境使用 Docker Secrets 或环境变量注入 | 敏感配置通过运行时注入 |
| 最小权限原则 | 容器使用非 root 用户运行 |

### 11.2 docker-compose.yml（不含明文密码）

```yaml
# docker/docker-compose.yml
version: '3.8'

services:
  api:
    build:
      context: ../apps/server
      dockerfile: ../../docker/Dockerfile.server
    ports:
      - "3000:3000"
    environment:
      NODE_ENV: ${NODE_ENV:-production}
      DB_HOST: postgres
      DB_PORT: 5432
      DB_NAME: ${DB_NAME}
      DB_USERNAME: ${DB_USERNAME}
      DB_PASSWORD: ${DB_PASSWORD}
      REDIS_HOST: redis
      REDIS_PORT: 6379
      REDIS_PASSWORD: ${REDIS_PASSWORD}
      JWT_ACCESS_PRIVATE_KEY: ${JWT_ACCESS_PRIVATE_KEY}
      JWT_ACCESS_PUBLIC_KEY: ${JWT_ACCESS_PUBLIC_KEY}
      JWT_REFRESH_PRIVATE_KEY: ${JWT_REFRESH_PRIVATE_KEY}
      JWT_REFRESH_PUBLIC_KEY: ${JWT_REFRESH_PUBLIC_KEY}
      CORS_ORIGINS: ${CORS_ORIGINS}
      OSS_ENDPOINT: ${OSS_ENDPOINT}
      OSS_ACCESS_KEY: ${OSS_ACCESS_KEY}
      OSS_SECRET_KEY: ${OSS_SECRET_KEY}
    depends_on:
      postgres:
        condition: service_healthy
      redis:
        condition: service_healthy
    restart: unless-stopped
    security_opt:
      - no-new-privileges:true
    read_only: true
    tmpfs:
      - /tmp

  web:
    build:
      context: ../apps/web
      dockerfile: ../../docker/Dockerfile.web
    ports:
      - "80:80"
      - "443:443"
    volumes:
      - ./nginx/ssl.conf:/etc/nginx/conf.d/default.conf:ro
      - certbot-conf:/etc/letsencrypt:ro
    depends_on:
      - api
    restart: unless-stopped

  postgres:
    image: postgres:16-alpine
    environment:
      POSTGRES_DB: ${DB_NAME}
      POSTGRES_USER: ${DB_USERNAME}
      POSTGRES_PASSWORD: ${DB_PASSWORD}
    volumes:
      - pgdata:/var/lib/postgresql/data
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U ${DB_USERNAME}"]
      interval: 10s
      timeout: 5s
      retries: 5
    restart: unless-stopped
    # Do not expose port to host in production
    # ports:
    #   - "5432:5432"

  redis:
    image: redis:7-alpine
    command: redis-server --requirepass ${REDIS_PASSWORD} --appendonly yes
    volumes:
      - redisdata:/data
    healthcheck:
      test: ["CMD", "redis-cli", "-a", "${REDIS_PASSWORD}", "ping"]
      interval: 10s
      timeout: 5s
      retries: 5
    restart: unless-stopped

volumes:
  pgdata:
  redisdata:
  certbot-conf:
```

### 11.3 .gitignore 配置

```gitignore
# Environment files (contain secrets)
.env
.env.*
!.env.example

# SSL certificates
docker/certbot/
*.pem
*.key
*.crt

# IDE files
.vscode/
.idea/
```

### 11.4 .env.example（不含真实密码）

```bash
# .env.example - Copy to .env and fill in real values

# Application
NODE_ENV=production

# Database
DB_NAME=we_erp
DB_USERNAME=erp_app
DB_PASSWORD=CHANGE_ME_STRONG_PASSWORD

# Redis
REDIS_PASSWORD=CHANGE_ME_STRONG_PASSWORD

# JWT (generate with: ssh-keygen -t rsa -b 4096 -m PEM -f jwt-access-private.pem)
JWT_ACCESS_PRIVATE_KEY=
JWT_ACCESS_PUBLIC_KEY=
JWT_REFRESH_PRIVATE_KEY=
JWT_REFRESH_PUBLIC_KEY=

# CORS
CORS_ORIGINS=https://erp.xxx.com

# OSS / MinIO
OSS_ENDPOINT=https://oss.xxx.com
OSS_ACCESS_KEY=CHANGE_ME
OSS_SECRET_KEY=CHANGE_ME
```

### 11.5 Dockerfile 安全实践

```dockerfile
# docker/Dockerfile.server
FROM node:20-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci --only=production
COPY . .
RUN npm run build

FROM node:20-alpine AS runner
# Run as non-root user
RUN addgroup -g 1001 appgroup && adduser -u 1001 -G appgroup -s /bin/sh -D appuser
WORKDIR /app
COPY --from=builder --chown=appuser:appgroup /app/dist ./dist
COPY --from=builder --chown=appuser:appgroup /app/node_modules ./node_modules
COPY --from=builder --chown=appuser:appgroup /app/package.json ./

USER appuser
EXPOSE 3000
CMD ["node", "dist/main.js"]
```

---

## 12. 安全检查清单

### 12.1 Pre-commit 检查

```json
// package.json (excerpt)
{
  "lint-staged": {
    "*.{ts,tsx}": [
      "eslint --fix"
    ]
  },
  "scripts": {
    "lint:security": "eslint --ext .ts src/ --rule 'no-unsanitized/property: error' --rule 'no-unsanitized/method: error'",
    "precommit": "lint-staged && npm run lint:security"
  }
}
```

ESLint 安全插件配置：

```javascript
// .eslintrc.js (excerpt)
module.exports = {
  plugins: ['security', 'no-unsanitized'],
  extends: ['plugin:security/recommended'],
  rules: {
    'security/detect-object-injection': 'warn',
    'security/detect-non-literal-regexp': 'warn',
    'security/detect-unsafe-regex': 'error',
    'security/detect-eval-with-expression': 'error',
    'security/detect-non-literal-fs-filename': 'warn',
    'security/detect-non-literal-require': 'warn',
    'no-unsanitized/property': 'error',
    'no-unsanitized/method': 'error',
  },
};
```

### 12.2 CI Pipeline 安全检查

```yaml
# .github/workflows/security-scan.yml
name: Security Scan

on:
  push:
    branches: [main, develop]
  pull_request:
    branches: [main, develop]
  schedule:
    - cron: '0 2 * * 1'  # Weekly Monday 2am

jobs:
  dependency-audit:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4

      - name: Setup Node.js
        uses: actions/setup-node@v4
        with:
          node-version: '20'

      - name: Install dependencies
        run: npm ci
        working-directory: apps/server

      - name: Run npm audit
        run: npm audit --audit-level=high --production
        working-directory: apps/server

      - name: Check for known vulnerabilities
        run: npx better-npm-audit audit --level=high
        working-directory: apps/server

  code-analysis:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4

      - name: ESLint security check
        run: npm run lint:security
        working-directory: apps/server

  secret-detection:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
        with:
          fetch-depth: 0

      - name: TruffleHog Secret Scan
        uses: trufflesecurity/trufflehog@main
        with:
          extra_args: --only-verified

  container-scan:
    runs-on: ubuntu-latest
    needs: [dependency-audit]
    steps:
      - uses: actions/checkout@v4

      - name: Build Docker image
        run: docker build -f docker/Dockerfile.server -t we-erp:scan .

      - name: Trivy vulnerability scan
        uses: aquasecurity/trivy-action@master
        with:
          image-ref: 'we-erp:scan'
          severity: 'HIGH,CRITICAL'
          exit-code: '1'
```

### 12.3 定期安全扫描

| 检查类型 | 频率 | 工具 | 负责人 |
|---------|------|------|-------|
| 依赖漏洞扫描 | 每次提交 + 每日 | npm audit + Dependabot | CI 自动 |
| 秘密泄露检测 | 每次提交 | TruffleHog / git-secrets | CI 自动 |
| 容器镜像扫描 | 每次构建 | Trivy | CI 自动 |
| OWASP ZAP 扫描 | 每月 | OWASP ZAP (Docker) | 安全负责人 |
| 渗透测试 | 每年 | 第三方安全公司 | 管理层安排 |

### 12.4 OWASP ZAP 月度扫描脚本

```yaml
# docker/docker-compose.zap.yml
version: '3.8'

services:
  zap:
    image: zaproxy/zap-stable
    command: >
      zap-baseline.py
      -t https://erp.xxx.com
      -c zap-rules.tsv
      -r zap-report.html
      -w zap-report.md
    volumes:
      - ./zap-results:/zap/wrk:rw
```

### 12.5 安全检查验收清单

系统上线前必须通过以下全部检查：

| 序号 | 检查项 | 状态 | 验证方式 |
|------|-------|------|---------|
| 1 | 所有 API 强制 JWT 认证（除 @Public 标注的接口） | 待验证 | 检查全局 Guard 注册 |
| 2 | Refresh Token 存储 httpOnly Cookie | 待验证 | 浏览器开发者工具检查 |
| 3 | 密码使用 bcrypt + 12 rounds 哈希 | 待验证 | 检查数据库存储格式 |
| 4 | 所有 DTO 使用 class-validator 校验 | 待验证 | 检查 DTO 文件 |
| 5 | SQL 查询全部参数化（无字符串拼接） | 待验证 | 代码审查 + grep 检查 |
| 6 | 文件上传有扩展名 + MIME 校验 | 待验证 | 尝试上传恶意文件 |
| 7 | CORS 白名单限制为生产域名 | 待验证 | 检查环境变量配置 |
| 8 | HTTPS 强制启用 + HSTS 头 | 待验证 | curl -I 检查响应头 |
| 9 | 审计日志不可修改 | 待验证 | 尝试 UPDATE audit_logs |
| 10 | 成本价字段级权限控制 | 待验证 | 无权限用户检查 API 响应 |
| 11 | 限流策略生效 | 待验证 | 并发请求测试 |
| 12 | docker-compose 无明文密码 | 待验证 | grep 密码关键字 |
| 13 | .env 不在 Git 中 | 待验证 | git ls-files 检查 |
| 14 | npm audit 无高危漏洞 | 待验证 | 运行 npm audit |
| 15 | 敏感数据不出现在日志中 | 待验证 | 检查日志输出 |

---

## 附录 A: Redis Key 命名规范

| Key 模式 | 用途 | TTL |
|----------|------|-----|
| `perm:user:{userId}` | 用户权限缓存 SET | 30 分钟 |
| `role:scope:{roleId}` | 角色数据权限范围 | 1 小时 |
| `org:children:{orgId}` | 组织子节点 SET | 1 小时 |
| `lock:login:{userId}` | 登录失败计数 | 30 分钟 |
| `blk:rt:{jti}` | Refresh Token 黑名单 | 7 天 |
| `rt:registry:{userId}` | 用户活跃 Refresh Token 注册表 ZSET | - |
| `pwd:history:{userId}` | 密码历史 LIST | - |
| `throttle:*:{key}` | 限流滑动窗口 ZSET | 按窗口 |

## 附录 B: 环境变量清单

| 变量名 | 说明 | 必填 | 示例 |
|--------|------|------|------|
| `NODE_ENV` | 运行环境 | 是 | `production` |
| `DB_HOST` | PostgreSQL 主机 | 是 | `postgres` |
| `DB_PORT` | PostgreSQL 端口 | 是 | `5432` |
| `DB_NAME` | 数据库名 | 是 | `we_erp` |
| `DB_USERNAME` | 数据库用户名 | 是 | `erp_app` |
| `DB_PASSWORD` | 数据库密码 | 是 | (强密码) |
| `REDIS_HOST` | Redis 主机 | 是 | `redis` |
| `REDIS_PORT` | Redis 端口 | 是 | `6379` |
| `REDIS_PASSWORD` | Redis 密码 | 是 | (强密码) |
| `JWT_ACCESS_PRIVATE_KEY` | Access Token RSA 私钥 | 是 | (PEM 格式) |
| `JWT_ACCESS_PUBLIC_KEY` | Access Token RSA 公钥 | 是 | (PEM 格式) |
| `JWT_REFRESH_PRIVATE_KEY` | Refresh Token RSA 私钥 | 是 | (PEM 格式) |
| `JWT_REFRESH_PUBLIC_KEY` | Refresh Token RSA 公钥 | 是 | (PEM 格式) |
| `CORS_ORIGINS` | CORS 白名单（逗号分隔） | 是 | `https://erp.xxx.com` |
| `OSS_ENDPOINT` | 对象存储端点 | 是 | `https://oss.xxx.com` |
| `OSS_ACCESS_KEY` | OSS Access Key | 是 | (密钥) |
| `OSS_SECRET_KEY` | OSS Secret Key | 是 | (密钥) |

## 附录 C: RSA 密钥对生成

```bash
# Generate RSA key pairs for JWT signing
# Access Token key pair
ssh-keygen -t rsa -b 4096 -m PEM -f jwt-access-private.pem -N ""
openssl rsa -in jwt-access-private.pem -pubout -out jwt-access-public.pem

# Refresh Token key pair
ssh-keygen -t rsa -b 4096 -m PEM -f jwt-refresh-private.pem -N ""
openssl rsa -in jwt-refresh-private.pem -pubout -out jwt-refresh-public.pem

# Set in .env (multi-line values need proper escaping)
# Or load from files in application config
```
