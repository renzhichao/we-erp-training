# FIP-004: 后端模块设计

> 珠宝行业 ERP 系统 NestJS 后端模块详细设计。定义各模块的 Service/Controller/DTO/Entity。

## 1. 架构概览

### 1.1 分层架构

```
Controller (HTTP 层) → Service (业务逻辑) → Repository (数据访问, TypeORM)
```

- **Controller**: 参数校验、权限检查、响应格式化
- **Service**: 业务规则、事务管理、跨模块协调
- **Repository**: TypeORM Entity，数据库操作

### 1.2 跨模块通信

使用 NestJS `EventEmitter2` 实现松耦合：

```
InboundOrderService.confirm() → emit('material.created')
SaleService.confirm()         → emit('material.sold') + emit('points.earned')
InboundOrderService.confirm() → emit('payable.created')
```

## 2. 通用模块 (common/)

### 2.1 基础 Entity

```typescript
// common/entities/base.entity.ts
import { PrimaryColumn, CreateDateColumn, UpdateDateColumn, DeleteDateColumn } from 'typeorm';

export abstract class BaseEntity {
  @PrimaryColumn('uuid', { default: () => 'uuid_generate_v7()' })
  id: string;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;

  @DeleteDateColumn({ name: 'deleted_at', type: 'timestamptz', nullable: true })
  deletedAt: Date;

  @Column({ name: 'created_by', type: 'uuid', nullable: true })
  createdBy: string;

  @Column({ name: 'updated_by', type: 'uuid', nullable: true })
  updatedBy: string;
}

// common/entities/pure-append.entity.ts
// 用于审计日志、库存流水等纯追加表
export abstract class PureAppendEntity {
  @PrimaryGeneratedColumn('increment', { type: 'bigint' })
  id: number;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;
  // 无 updatedAt, 无 deletedAt
}
```

### 2.2 通用 DTO

```typescript
// common/dto/page.dto.ts
export class PageDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  pageSize?: number = 20;

  @IsOptional()
  sortField?: string;

  @IsOptional()
  @IsIn(['ASC', 'DESC', 'asc', 'desc'])
  sortOrder?: string = 'DESC';
}

// common/dto/api-response.ts
export class ApiResponse<T> {
  code: number;
  message: string;
  data: T;
  pagination?: { page: number; pageSize: number; total: number };
}

// common/dto/page-result.ts
export class PageResultDto<T> {
  list: T[];
  pagination: { page: number; pageSize: number; total: number };
}
```

### 2.3 Guards

```typescript
// common/guards/jwt-auth.guard.ts
@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {
  canActivate(context: ExecutionContext) {
    const isPublic = Reflect.getMetadata('isPublic', context.getHandler());
    if (isPublic) return true;
    return super.canActivate(context);
  }
}

// common/guards/permissions.guard.ts
@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(private reflector: Reflector) {}
  async canActivate(context: ExecutionContext) {
    const required = this.reflector.get<string[]>('permissions', context.getHandler());
    if (!required) return true;
    const request = context.switchToHttp().getRequest();
    const user = request.user;
    // 从 Redis 缓存获取权限列表
    const permissions = await this.getPermissionsFromCache(user.id);
    return required.every((p) => permissions.includes(p));
  }
}
```

### 2.4 Decorators

```typescript
// common/decorators/public.decorator.ts
export const Public = () => SetMetadata('isPublic', true);

// common/decorators/permissions.decorator.ts
export const RequirePermissions = (...permissions: string[]) =>
  SetMetadata('permissions', permissions);

// common/decorators/current-user.decorator.ts
export const CurrentUser = createParamDecorator((data, ctx) => {
  const request = ctx.switchToHttp().getRequest();
  return data ? request.user?.[data] : request.user;
});
```

### 2.5 Interceptors

```typescript
// common/interceptors/transform.interceptor.ts
@Injectable()
export class TransformInterceptor<T> implements NestInterceptor<T, ApiResponse<T>> {
  intercept(context: ExecutionContext, next: CallHandler): Observable<ApiResponse<T>> {
    return next.handle().pipe(
      map((data) => ({
        code: 0,
        message: 'success',
        data,
      }))
    );
  }
}

// common/interceptors/logging.interceptor.ts
@Injectable()
export class LoggingInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler) {
    const request = context.switchToHttp().getRequest();
    const requestId = request.headers['x-request-id'] || uuid();
    request.requestId = requestId;
    const start = Date.now();

    return next.handle().pipe(
      tap(() => {
        const duration = Date.now() - start;
        this.logger.log({
          requestId, method: request.method, url: request.url,
          duration, userId: request.user?.id,
        });
      })
    );
  }
}
```

### 2.6 Filters

```typescript
// common/filters/query-failed.filter.ts
@Catch(QueryFailedError)
export class QueryFailedFilter implements ExceptionFilter {
  catch(exception: QueryFailedError, host: ArgumentHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse();

    const pgError = exception as any;
    let code = 50000;
    let message = '数据库操作失败';

    if (pgError.code === '23505') {  // unique violation
      code = 40900;
      message = '数据已存在';
    } else if (pgError.code === '23503') {  // FK violation
      code = 40901;
      message = '关联数据不存在';
    }

    response.status(409).json({ code, message });
  }
}
```

## 3. Auth Module

### 3.1 目录结构

```
modules/auth/
├── auth.module.ts
├── auth.controller.ts
├── auth.service.ts
├── dto/
│   ├── login.dto.ts
│   ├── change-password.dto.ts
│   └── refresh-token.dto.ts
├── strategies/
│   ├── jwt.strategy.ts
│   └── jwt-refresh.strategy.ts
└── interfaces/
    └── jwt-payload.interface.ts
```

### 3.2 AuthService

```typescript
@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(User) private userRepo: Repository<User>,
    private jwtService: JwtService,
    private redis: Redis,
    private eventEmitter: EventEmitter2,
  ) {}

  async login(dto: LoginDto) {
    // 1. 查找用户
    const user = await this.userRepo.findOne({
      where: { username: dto.username },
      relations: ['roles'],
    });
    if (!user) throw new UnauthorizedException(10001, '用户名或密码错误');

    // 2. 检查锁定
    if (user.lockedUntil && user.lockedUntil > new Date()) {
      throw new UnauthorizedException(10005, `账户已锁定，请${Math.ceil((user.lockedUntil.getTime() - Date.now()) / 60000)}分钟后重试`);
    }

    // 3. 校验密码
    const valid = await bcrypt.compare(dto.password, user.passwordHash);
    if (!valid) {
      await this.handleLoginFailure(user);
      throw new UnauthorizedException(10001, '用户名或密码错误');
    }

    // 4. 检查状态
    if (user.status !== 'ACTIVE') {
      throw new UnauthorizedException(10005, '账户已禁用');
    }

    // 5. 生成 Token
    const { accessToken, refreshToken } = await this.generateTokens(user);

    // 6. 更新登录信息
    await this.userRepo.update(user.id, {
      lastLoginAt: new Date(),
      failedLoginCount: 0,
      lockedUntil: null,
    });

    // 7. 记录登录日志
    this.eventEmitter.emit('login.success', { userId: user.id, ip, userAgent });

    return { accessToken, userInfo: this.buildUserInfo(user) };
  }

  private async handleLoginFailure(user: User) {
    const count = (user.failedLoginCount || 0) + 1;
    const updates: Partial<User> = { failedLoginCount: count };
    if (count >= 5) {
      updates.lockedUntil = new Date(Date.now() + 30 * 60 * 1000); // 30分钟
    }
    await this.userRepo.update(user.id, updates);
  }

  private async generateTokens(user: User) {
    const payload = { sub: user.id, org: user.orgId, role: user.roles[0]?.id };

    const accessToken = this.jwtService.sign(payload, { expiresIn: '15m' });
    const refreshToken = this.jwtService.sign(payload, {
      expiresIn: '7d',
      secret: this.configService.get('JWT_REFRESH_SECRET'),
    });

    // 管理 Refresh Token 数量 (FIFO, max 5)
    const key = `rt:${user.id}`;
    const rts = await this.redis.lrange(key, 0, -1);
    if (rts.length >= 5) {
      await this.redis.rpop(key); // 移除最旧的
    }
    await this.redis.lpush(key, refreshToken);
    await this.redis.expire(key, 7 * 24 * 3600);

    return { accessToken, refreshToken };
  }

  async logout(userId: string, rt: string) {
    // 加入黑名单
    await this.redis.set(`rt:blacklist:${rt}`, '1', 'EX', 7 * 24 * 3600);
    // 从活跃列表移除
    await this.redis.lrem(`rt:${userId}`, 0, rt);
    // 清除权限缓存
    await this.redis.del(`perm:user:${userId}`);
  }

  async getProfile(userId: string) {
    // 先查 Redis 缓存
    const cached = await this.redis.get(`perm:user:${userId}`);
    if (cached) {
      return JSON.parse(cached);
    }

    const user = await this.userRepo.findOne({
      where: { id: userId },
      relations: ['roles', 'roles.permissions', 'organization'],
    });

    const permissions = user.roles.flatMap((r) => r.permissions.map((p) => p.permissionCode));

    const profile = {
      ...user,
      permissions,
      role: user.roles[0],
    };

    // 缓存 30 分钟
    await this.redis.set(`perm:user:${userId}`, JSON.stringify(profile), 'EX', 1800);

    return profile;
  }

  async changePassword(userId: string, dto: ChangePasswordDto) {
    const user = await this.userRepo.findOne({ where: { id: userId } });

    const valid = await bcrypt.compare(dto.oldPassword, user.passwordHash);
    if (!valid) throw new BadRequestException(20005, '原密码错误');

    // 检查密码历史
    const history = await this.getPasswordHistory(userId);
    for (const old of history) {
      if (await bcrypt.compare(dto.newPassword, old)) {
        throw new BadRequestException(20006, '密码不能与最近3次相同');
      }
    }

    const newHash = await bcrypt.hash(dto.newPassword, 12);
    await this.userRepo.update(userId, {
      passwordHash: newHash,
      passwordChangedAt: new Date(),
    });

    // 保存密码历史
    await this.savePasswordHistory(userId, newHash);

    // 所有 Refresh Token 失效
    await this.redis.del(`rt:${userId}`);
  }
}
```

### 3.3 AuthController

```typescript
@Controller('auth')
export class AuthController {
  constructor(private authService: AuthService) {}

  @Public()
  @Post('login')
  async login(@Body() dto: LoginDto, @Res({ passthrough: true }) res: Response) {
    const result = await this.authService.login(dto);
    res.cookie('refreshToken', result.refreshToken, {
      httpOnly: true, secure: true, sameSite: 'strict',
      path: '/api/v1/auth/refresh', maxAge: 7 * 24 * 3600 * 1000,
    });
    return { accessToken: result.accessToken, userInfo: result.userInfo };
  }

  @Public()
  @Post('refresh')
  async refresh(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const rt = req.cookies?.refreshToken;
    const result = await this.authService.refresh(rt);
    res.cookie('refreshToken', result.refreshToken, {
      httpOnly: true, secure: true, sameSite: 'strict',
      path: '/api/v1/auth/refresh', maxAge: 7 * 24 * 3600 * 1000,
    });
    return { accessToken: result.accessToken };
  }

  @Post('logout')
  @HttpCode(204)
  async logout(@CurrentUser() user, @Req() req: Request) {
    const rt = req.cookies?.refreshToken;
    await this.authService.logout(user.id, rt);
  }

  @Get('profile')
  async getProfile(@CurrentUser() user) {
    return this.authService.getProfile(user.id);
  }

  @Put('password')
  async changePassword(@CurrentUser() user, @Body() dto: ChangePasswordDto) {
    return this.authService.changePassword(user.id, dto);
  }
}
```

## 4. System Module

### 4.1 RoleService

```typescript
@Injectable()
export class RoleService {
  constructor(
    @InjectRepository(Role) private roleRepo: Repository<Role>,
    private redis: Redis,
  ) {}

  async create(dto: CreateRoleDto) {
    // 校验名称唯一
    const exists = await this.roleRepo.findOne({ where: { roleName: dto.roleName } });
    if (exists) throw new ConflictException(20001, '角色名称已存在');

    const role = this.roleRepo.create(dto);
    if (dto.permissionIds) {
      role.permissions = dto.permissionIds.map((id) => ({ id }) as Permission);
    }
    return this.roleRepo.save(role);
  }

  async findAll(pageDto: PageDto) {
    const [list, total] = await this.roleRepo.findAndCount({
      skip: (pageDto.page - 1) * pageDto.pageSize,
      take: pageDto.pageSize,
      order: { createdAt: 'DESC' },
    });
    return { list, pagination: { ...pageDto, total } };
  }

  async remove(id: string) {
    // 检查用户关联
    const userCount = await this.roleRepo.createQueryBuilder('role')
      .innerJoin('user_roles', 'ur', 'ur.role_id = role.id')
      .where('role.id = :id', { id })
      .getCount();
    if (userCount > 0) throw new BadRequestException(20002, '角色已分配用户，不可删除');
    await this.roleRepo.softDelete(id);
  }

  async setPermissions(roleId: string, permissionIds: string[]) {
    const role = await this.roleRepo.findOne({ where: { id: roleId }, relations: ['permissions'] });
    role.permissions = permissionIds.map((id) => ({ id }) as Permission);
    await this.roleRepo.save(role);

    // 清除使用该角色的用户权限缓存
    const userIds = await this.getUserIdsByRole(roleId);
    for (const uid of userIds) {
      await this.redis.del(`perm:user:${uid}`);
    }
  }
}
```

### 4.2 AuditLog (TypeORM Subscriber)

```typescript
@EventSubscriber()
export class AuditLogSubscriber implements EntitySubscriberInterface {
  listenTo() { return BaseEntity; }

  async afterInsert(event: InsertEvent<any>) {
    await this.createLog(event, 'INSERT', null, event.entity);
  }

  async afterUpdate(event: UpdateEvent<any>) {
    await this.createLog(event, 'UPDATE', event.databaseEntity, event.entity);
  }

  async beforeRemove(event: RemoveEvent<any>) {
    await this.createLog(event, 'DELETE', event.databaseEntity, null);
  }

  private async createLog(event: any, action: string, before: any, after: any) {
    const request = event.queryRunner.data.request;
    if (!request) return;

    const repo = event.manager.getRepository(AuditLog);
    await repo.insert({
      userId: request.user?.id,
      username: request.user?.username,
      action,
      module: event.metadata.tableName,
      targetType: event.metadata.tableName,
      targetId: event.entity?.id,
      beforeData: before ? this.sanitize(before) : null,
      afterData: after ? this.sanitize(after) : null,
      ipAddress: request.ip,
      userAgent: request.headers['user-agent'],
    });
  }

  private sanitize(entity: any) {
    const copy = { ...entity };
    delete copy.passwordHash;
    return copy;
  }
}
```

## 5. Base Module

### 5.1 CategoryService

```typescript
@Injectable()
export class CategoryService {
  constructor(
    @InjectRepository(Category) private cateRepo: Repository<Category>,
  ) {}

  async getTree() {
    const categories = await this.cateRepo.find({
      where: { deletedAt: IsNull() },
      order: { level: 'ASC', sortOrder: 'ASC' },
    });

    const tree: CategoryTreeNode[] = [];
    const map = new Map<string, CategoryTreeNode>();

    // 先处理大类
    categories.filter((c) => c.level === 1).forEach((c) => {
      const node = { ...c, children: [] };
      tree.push(node);
      map.set(c.id, node);
    });

    // 再处理小类
    categories.filter((c) => c.level === 2).forEach((c) => {
      const parent = map.get(c.parentId);
      if (parent) parent.children.push({ ...c, children: [] });
    });

    return tree;
  }

  async remove(id: string) {
    // 检查子分类
    const childCount = await this.cateRepo.count({ where: { parentId: id } });
    if (childCount > 0) throw new BadRequestException(30002, '分类存在子分类');

    // 检查是否被引用 (styles / materials)
    const styleCount = await this.styleRepo.count({
      where: [{ bigCateId: id }, { smallCateId: id }],
    });
    if (styleCount > 0) throw new BadRequestException(30001, '分类已被款式引用');

    await this.cateRepo.softDelete(id);
  }
}
```

### 5.2 StyleService (导入导出)

```typescript
@Injectable()
export class StyleService {
  async importExcel(file: Express.Multer.File) {
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.read(file.buffer);
    const worksheet = workbook.worksheets[0];

    let success = 0;
    let failed = 0;
    const errors: ImportError[] = [];

    for (let i = 2; i <= worksheet.rowCount && i <= 5001; i++) {
      const row = worksheet.getRow(i);
      try {
        const dto = this.parseRow(row);
        await this.validateAndCreate(dto);
        success++;
      } catch (e) {
        failed++;
        errors.push({ row: i, message: e.message });
      }
    }

    return { total: worksheet.rowCount - 1, success, failed, errors };
  }

  async exportExcel(filters: StyleFilters) {
    const styles = await this.styleRepo.find({ where: this.buildFilters(filters) });
    const workbook = new ExcelJS.Workbook();
    const ws = workbook.addWorksheet('款式');
    ws.columns = [
      { header: '款式号', key: 'styleNo' },
      { header: '款式名称', key: 'styleName' },
      // ...14个字段
    ];
    styles.forEach((s) => ws.addRow(s));
    return workbook.xlsx.writeBuffer();
  }
}
```

### 5.3 ConfigService (缓存)

```typescript
@Injectable()
export class ConfigService {
  constructor(
    @InjectRepository(Config) private configRepo: Repository<Config>,
    private redis: Redis,
  ) {}

  async getCachedValue(group: string, key: string): Promise<string | null> {
    const cacheKey = `config:${group}:${key}`;
    const cached = await this.redis.get(cacheKey);
    if (cached) return cached;

    const config = await this.configRepo.findOne({
      where: { configGroup: group, configKey: key },
    });
    if (!config) return null;

    await this.redis.set(cacheKey, config.configValue, 'EX', 1800); // 30分钟
    return config.configValue;
  }

  async update(id: string, dto: UpdateConfigDto) {
    const config = await this.configRepo.findOne({ where: { id } });
    // 校验 valueType
    this.validateValue(dto.configValue, config.valueType);
    await this.configRepo.update(id, { configValue: dto.configValue });
    // 清除缓存
    await this.redis.del(`config:${config.configGroup}:${config.configKey}`);
  }

  // 便捷方法
  async getMinDiscount(): Promise<number> {
    return Number(await this.getCachedValue('SALE', 'MIN_DISCOUNT')) || 70;
  }

  async getStockDeductionTiming(): Promise<string> {
    return await this.getCachedValue('SALE', 'STOCK_DEDUCTION_TIMING') || 'ON_CONFIRM';
  }
}
```

## 6. Purchase Module

### 6.1 PurchaseOrderService

```typescript
@Injectable()
export class PurchaseOrderService {
  constructor(
    @InjectRepository(PurchaseOrder) private poRepo: Repository<PurchaseOrder>,
    @InjectRepository(PurchaseOrderItem) private itemRepo: Repository<PurchaseOrderItem>,
    private orderNoGen: OrderNoGenerator,
  ) {}

  async create(dto: CreatePurchaseOrderDto, userId: string) {
    // 生成单号
    const orderNo = await this.orderNoGen.generate('PO');

    const po = this.poRepo.create({
      ...dto,
      orderNo,
      status: 'DRAFT',
      createdBy: userId,
    });

    // 创建明细行
    po.items = dto.items.map((item) => this.itemRepo.create({
      ...item,
      amount: item.quantity * item.unitPrice,
    }));

    // 计算汇总
    po.totalAmount = po.items.reduce((sum, i) => sum + i.amount, 0);
    po.totalQuantity = po.items.reduce((sum, i) => sum + i.quantity, 0);

    return this.poRepo.save(po);
  }

  async confirm(id: string) {
    const po = await this.poRepo.findOne({ where: { id }, relations: ['items'] });
    if (!po) throw new NotFoundException();
    if (po.status !== 'DRAFT') throw new BadRequestException(40001, '仅草稿状态可确认');
    if (!po.items.length) throw new BadRequestException('采购单至少需要一条明细');

    po.status = 'CONFIRMED';
    return this.poRepo.save(po);
  }

  async getInboundSummary(id: string) {
    const po = await this.poRepo.findOne({ where: { id }, relations: ['items'] });

    // 查询关联入库单
    const inboundItems = await this.itemRepo.createQueryBuilder('ii')
      .innerJoin('inbound_orders', 'io', 'io.id = ii.inbound_order_id')
      .where('io.purchase_order_id = :poId', { poId: id })
      .andWhere('io.status = :status', { status: 'CONFIRMED' })
      .getMany();

    // 按款式汇总
    const summary = po.items.map((item) => {
      const received = inboundItems
        .filter((ii) => ii.styleId === item.styleId)
        .reduce((sum, ii) => sum + ii.quantity, 0);
      return {
        styleNo: item.styleNo,
        orderedQty: item.quantity,
        inboundQty: received,
        remainingQty: item.quantity - received,
      };
    });

    return {
      totalQuantity: po.totalQuantity,
      totalAmount: po.totalAmount,
      inboundQuantity: inboundItems.reduce((s, i) => s + i.quantity, 0),
      inboundAmount: inboundItems.reduce((s, i) => s + i.totalCost, 0),
      items: summary,
    };
  }
}
```

### 6.2 InboundOrderService (最复杂)

```typescript
@Injectable()
export class InboundOrderService {
  constructor(
    @InjectRepository(InboundOrder) private ioRepo: Repository<InboundOrder>,
    @InjectRepository(InboundOrderItem) private itemRepo: Repository<InboundOrderItem>,
    @InjectRepository(Material) private materialRepo: Repository<Material>,
    @InjectRepository(StockLog) private stockLogRepo: Repository<StockLog>,
    @InjectRepository(PurchaseOrder) private poRepo: Repository<PurchaseOrder>,
    private configService: ConfigService,
    private orderNoGen: OrderNoGenerator,
    private eventEmitter: EventEmitter2,
  ) {}

  async create(dto: CreateInboundOrderDto, userId: string) {
    const orderNo = await this.orderNoGen.generate('IN');

    const items: InboundOrderItem[] = [];
    for (const itemDto of dto.items) {
      // 生成饰品编码
      const materCode = await this.generateMaterCode(itemDto.bigCateId, itemDto.smallCateId);
      const barcode = materCode; // 默认条码=编码，可后续修改

      items.push(this.itemRepo.create({
        ...itemDto,
        materCode,
        barcode,
        totalCost: itemDto.quantity * itemDto.unitCost,
      }));
    }

    const io = this.ioRepo.create({
      ...dto,
      orderNo,
      status: 'DRAFT',
      totalQuantity: items.reduce((s, i) => s + i.quantity, 0),
      totalAmount: items.reduce((s, i) => s + i.totalCost, 0),
      totalWeight: items.reduce((s, i) => s + (i.weight || 0), 0),
      operatorId: userId,
      items,
    });

    return this.ioRepo.save(io);
  }

  async validate(id: string): Promise<ValidationResult> {
    const io = await this.ioRepo.findOne({ where: { id }, relations: ['items'] });
    const warnings: string[] = [];
    const errors: string[] = [];

    // 条码唯一性检查
    for (const item of io.items) {
      const exists = await this.materialRepo.findOne({ where: { barcode: item.barcode } });
      if (exists) errors.push(`条码 ${item.barcode} 已存在`);
    }

    // 关联采购单校验
    if (io.purchaseOrderId) {
      const po = await this.poRepo.findOne({
        where: { id: io.purchaseOrderId },
        relations: ['items'],
      });

      const qtyTolerance = Number(await this.configService.getCachedValue('PURCHASE', 'INBOUND_QTY_TOLERANCE')) || 10;
      const costTolerance = Number(await this.configService.getCachedValue('PURCHASE', 'INBOUND_COST_TOLERANCE')) || 5;

      for (const item of io.items) {
        const poItem = po.items.find((pi) => pi.styleId === item.styleId);
        if (poItem) {
          const maxQty = poItem.quantity * (1 + qtyTolerance / 100);
          if (item.quantity > maxQty) {
            errors.push(`第${item.idx}行数量 ${item.quantity} 超出采购数量容差(最大 ${maxQty.toFixed(0)})`);
          } else if (item.quantity > poItem.quantity) {
            warnings.push(`第${item.idx}行数量超出采购数量${((item.quantity / poItem.quantity - 1) * 100).toFixed(1)}%，但在容差范围内`);
          }
        }
      }

      // 总成本偏差
      const poTotal = po.totalAmount;
      const ioTotal = io.items.reduce((s, i) => s + i.totalCost, 0);
      const variance = Math.abs(ioTotal - poTotal) / poTotal * 100;
      if (variance > costTolerance) {
        errors.push(`入库总成本 ¥${ioTotal} 与采购单 ¥${poTotal} 偏差 ${variance.toFixed(1)}%，超出允许范围 ${costTolerance}%`);
      }
    }

    return { valid: errors.length === 0, warnings, errors };
  }

  @Transactional()
  async confirm(id: string, userId: string) {
    // 1. 校验
    const validation = await this.validate(id);
    if (!validation.valid) {
      throw new BadRequestException('入库校验失败: ' + validation.errors.join('; '));
    }

    const io = await this.ioRepo.findOne({ where: { id }, relations: ['items'] });
    if (io.status !== 'DRAFT') throw new BadRequestException(40005, '入库单已确认');

    // 2. 为每条明细创建 Material + StockLog
    for (const item of io.items) {
      const material = this.materialRepo.create({
        materCode: item.materCode,
        barcode: item.barcode,
        materName: item.materName,
        bigCateId: item.bigCateId,
        smallCateId: item.smallCateId,
        styleId: item.styleId,
        warehouseId: io.warehouseId,
        vendorId: io.vendorId,
        status: 'IN_STOCK',
        quantity: item.quantity,
        availableQuantity: item.quantity,
        weight: item.weight,
        unitCost: item.unitCost,
        totalCost: item.totalCost,
        certNo: item.certNo,
        domesticCertNo: item.domesticCertNo,
        location: item.location,
        extData: item.extData,
        inboundDate: io.inboundDate,
        inboundOrderId: io.id,
        version: 1,
      });
      await this.materialRepo.save(material);

      const stockLog = this.stockLogRepo.create({
        materialId: material.id,
        materialCode: material.materCode,
        actionType: 'INBOUND',
        quantityBefore: 0,
        quantityChange: item.quantity,
        quantityAfter: item.quantity,
        referenceType: 'inbound_order',
        referenceId: io.id,
        operatorId: userId,
        warehouseId: io.warehouseId,
      });
      await this.stockLogRepo.save(stockLog);
    }

    // 3. 更新入库单状态
    io.status = 'CONFIRMED';
    await this.ioRepo.save(io);

    // 4. 更新采购单状态
    if (io.purchaseOrderId) {
      await this.updatePurchaseOrderStatus(io.purchaseOrderId);
    }

    // 5. 发出事件（创建应付等）
    this.eventEmitter.emit('inbound.confirmed', { inboundOrder: io });

    return io;
  }

  private async generateMaterCode(bigCateId: string, smallCateId: string): Promise<string> {
    // 查询大类、小类编码
    const bigCate = await this.cateRepo.findOne({ where: { id: bigCateId } });
    const smallCate = await this.cateRepo.findOne({ where: { id: smallCateId } });
    const prefix = `${bigCate.cateCode}-${smallCate.cateCode}`;

    // 查询当前最大流水号
    const last = await this.materialRepo.createQueryBuilder('m')
      .where('m.mater_code LIKE :prefix', { prefix: `${prefix}-%` })
      .orderBy('m.mater_code', 'DESC')
      .getOne();

    let seq = 1;
    if (last) {
      const parts = last.materCode.split('-');
      seq = Number(parts[parts.length - 1]) + 1;
    }

    return `${prefix}-${String(seq).padStart(4, '0')}`;
  }
}
```

**入库单状态机**：

```
DRAFT → CONFIRMED
 │可编辑/删除  │不可修改
              │触发: 创建Material + StockLog
              │触发: 更新PO状态
              │触发: 创建应付(事件)
```

## 7. Sale Module

### 7.1 SaleService

```typescript
@Injectable()
export class SaleService {
  constructor(
    @InjectRepository(Sale) private saleRepo: Repository<Sale>,
    @InjectRepository(SaleItem) private itemRepo: Repository<SaleItem>,
    @InjectRepository(SalePayment) private paymentRepo: Repository<SalePayment>,
    @InjectRepository(Material) private materialRepo: Repository<Material>,
    @InjectRepository(StockLog) private stockLogRepo: Repository<StockLog>,
    @InjectRepository(PointEvent) private pointEventRepo: Repository<PointEvent>,
    @InjectRepository(Vendor) private vendorRepo: Repository<Vendor>,
    private configService: ConfigService,
    private orderNoGen: OrderNoGenerator,
    private eventEmitter: EventEmitter2,
    private dataSource: DataSource,
  ) {}

  async create(dto: CreateSaleDto, userId: string) {
    // 校验饰品状态
    for (const item of dto.items) {
      const material = await this.materialRepo.findOne({ where: { id: item.materialId } });
      if (!material || material.status !== 'IN_STOCK') {
        throw new BadRequestException(50002, `饰品 ${material?.materCode || item.materialId} 不在库`);
      }
    }

    const saleNo = await this.orderNoGen.generate('SA');

    // 计算金额
    const items: SaleItem[] = [];
    for (const itemDto of dto.items) {
      const material = await this.materialRepo.findOne({ where: { id: itemDto.materialId } });
      const discount = itemDto.discount ?? 100;
      const actualPrice = material.sellingPrice * discount / 100;

      items.push(this.itemRepo.create({
        materialId: material.id,
        materCode: material.materCode,
        materName: material.materName,
        bigCateId: material.bigCateId,
        weight: material.weight,
        unitPrice: material.unitCost,
        sellingPrice: material.sellingPrice,
        discount,
        actualPrice,
      }));
    }

    const totalAmount = items.reduce((s, i) => s + i.sellingPrice, 0);
    const actualAmount = items.reduce((s, i) => s + i.actualPrice, 0);
    const discountAmount = totalAmount - actualAmount;

    // 计算积分
    const pointsRate = Number(await this.configService.getCachedValue('SALE', 'POINTS_RATE')) || 100;
    const points = Math.floor(actualAmount / pointsRate);

    const sale = this.saleRepo.create({
      saleNo,
      vendorId: dto.vendorId,
      saleDate: dto.saleDate,
      status: 'DRAFT',
      sendStatus: 'PENDING',
      paymentStatus: 'UNPAID',
      totalAmount,
      discountAmount,
      actualAmount,
      pointsEarned: points,
      remarks: dto.remarks,
      operatorId: userId,
      items,
    });

    return this.saleRepo.save(sale);
  }

  async calculatePrice(items: CalculatePriceItem[]) {
    const minDiscount = await this.configService.getMinDiscount();
    const pointsRate = Number(await this.configService.getCachedValue('SALE', 'POINTS_RATE')) || 100;

    const result = [];
    for (const item of items) {
      const material = await this.materialRepo.findOne({ where: { id: item.materialId } });
      if (item.discount < minDiscount) {
        throw new BadRequestException(50003, `折扣 ${item.discount}% 低于系统下限 ${minDiscount}%`);
      }
      result.push({
        materialId: material.id,
        materCode: material.materCode,
        materName: material.materName,
        sellingPrice: material.sellingPrice,
        discount: item.discount,
        actualPrice: material.sellingPrice * item.discount / 100,
      });
    }

    const totalAmount = result.reduce((s, i) => s + i.sellingPrice, 0);
    const actualAmount = result.reduce((s, i) => s + i.actualPrice, 0);

    return {
      items: result,
      totalAmount,
      actualAmount,
      discountAmount: totalAmount - actualAmount,
      points: Math.floor(actualAmount / pointsRate),
    };
  }

  @Transactional()
  async confirm(id: string, userId: string) {
    const sale = await this.saleRepo.findOne({ where: { id }, relations: ['items'] });
    if (!sale) throw new NotFoundException();
    if (sale.status !== 'DRAFT') throw new BadRequestException(50004, '仅草稿状态可确认');

    // 1. 行级锁锁定饰品（防止并发）
    const materialIds = sale.items.map((i) => i.materialId);
    const materials = await this.materialRepo.createQueryBuilder('m')
      .where('m.id IN (:...ids)', { ids: materialIds })
      .setLock('pessimistic_write')  // SELECT FOR UPDATE
      .getMany();

    // 2. 再次校验状态
    for (const material of materials) {
      if (material.status !== 'IN_STOCK') {
        throw new BadRequestException(50002, `饰品 ${material.materCode} 不在库`);
      }
    }

    // 3. 更新饰品状态 → SOLD
    for (const material of materials) {
      material.status = 'SOLD';
      material.availableQuantity = 0;
      await this.materialRepo.save(material);
    }

    // 4. 创建库存流水
    for (const item of sale.items) {
      const material = materials.find((m) => m.id === item.materialId);
      await this.stockLogRepo.insert({
        materialId: material.id,
        materialCode: material.materCode,
        actionType: 'SALE',
        quantityBefore: material.quantity,
        quantityChange: -1,
        quantityAfter: 0,
        referenceType: 'sale',
        referenceId: sale.id,
        operatorId: userId,
        warehouseId: material.warehouseId,
      });
    }

    // 5. 积分事件
    if (sale.pointsEarned > 0 && sale.vendorId) {
      await this.pointEventRepo.insert({
        vendorId: sale.vendorId,
        eventType: 'EARN',
        pointsChange: sale.pointsEarned,
        referenceType: 'sale',
        referenceId: sale.id,
        description: `销售单 ${sale.saleNo} 获得${sale.pointsEarned}积分`,
      });
      // 更新客商积分
      await this.vendorRepo.increment({ id: sale.vendorId }, 'pointsBalance', sale.pointsEarned);
      await this.vendorRepo.increment({ id: sale.vendorId }, 'totalPointsEarned', sale.pointsEarned);
    }

    // 6. 更新销售单状态
    sale.status = 'CONFIRMED';
    await this.saleRepo.save(sale);

    // 7. 发出事件（创建应收等）
    this.eventEmitter.emit('sale.confirmed', { sale });

    return sale;
  }

  @Transactional()
  async cancel(id: string, userId: string) {
    const sale = await this.saleRepo.findOne({
      where: { id },
      relations: ['items', 'payments'],
    });

    if (sale.status !== 'CONFIRMED') throw new BadRequestException(50004, '仅已确认的销售单可取消');
    if (sale.payments.length > 0) throw new BadRequestException(50005, '已有支付记录，请先处理退款');

    // 恢复饰品状态
    for (const item of sale.items) {
      const material = await this.materialRepo.findOne({ where: { id: item.materialId } });
      material.status = 'IN_STOCK';
      material.availableQuantity = material.quantity;
      await this.materialRepo.save(material);

      // 库存流水
      await this.stockLogRepo.insert({
        materialId: material.id,
        materialCode: material.materCode,
        actionType: 'RETURN',
        quantityBefore: 0,
        quantityChange: material.quantity,
        quantityAfter: material.quantity,
        referenceType: 'sale_cancel',
        referenceId: sale.id,
        operatorId: userId,
        warehouseId: material.warehouseId,
      });
    }

    // 扣回积分
    if (sale.pointsEarned > 0 && sale.vendorId) {
      await this.pointEventRepo.insert({
        vendorId: sale.vendorId,
        eventType: 'EARN',
        pointsChange: -sale.pointsEarned,
        referenceType: 'sale_cancel',
        referenceId: sale.id,
        description: `取消销售单 ${sale.saleNo} 扣回${sale.pointsEarned}积分`,
      });
      await this.vendorRepo.decrement({ id: sale.vendorId }, 'pointsBalance', sale.pointsEarned);
    }

    sale.status = 'CANCELLED';
    await this.saleRepo.save(sale);

    this.eventEmitter.emit('sale.cancelled', { sale });
    return sale;
  }

  async addPayment(id: string, dto: AddPaymentDto, userId: string) {
    const sale = await this.saleRepo.findOne({ where: { id } });
    const payment = this.paymentRepo.create({
      saleId: id,
      paymentMethod: dto.paymentMethod,
      amount: dto.amount,
      referenceNo: dto.referenceNo,
      operatorId: userId,
    });
    await this.paymentRepo.save(payment);

    // 更新支付状态
    const totalPaid = await this.paymentRepo.createQueryBuilder('p')
      .where('p.sale_id = :saleId', { saleId: id })
      .select('SUM(p.amount)', 'total')
      .getRawOne();

    const paid = Number(totalPaid.total) || 0;
    let paymentStatus = 'UNPAID';
    if (paid >= sale.actualAmount) paymentStatus = 'PAID';
    else if (paid > 0) paymentStatus = 'PARTIAL';

    await this.saleRepo.update(id, { paymentStatus });
    return payment;
  }
}
```

**销售单状态机**：

```
status:         DRAFT ──confirm()──→ CONFIRMED ──cancel()──→ CANCELLED
                 │可编辑/删除         │开单即扣库存           │恢复库存
                                     │积分累加               │积分扣回

sendStatus:     PENDING ──→ SHIPPED
paymentStatus:  UNPAID ──→ PARTIAL ──→ PAID
```

## 8. Inventory Module

### 8.1 MaterialService

```typescript
@Injectable()
export class MaterialService {
  async findAll(pageDto: MaterialPageDto) {
    const qb = this.materialRepo.createQueryBuilder('m')
      .leftJoinAndSelect('m.bigCategory', 'bc')
      .leftJoinAndSelect('m.smallCategory', 'sc')
      .leftJoinAndSelect('m.warehouse', 'w')
      .leftJoinAndSelect('m.vendor', 'v')
      .where('m.deleted_at IS NULL');

    // 多条件筛选
    if (pageDto.bigCateId) qb.andWhere('m.big_cate_id = :bigCateId', { bigCateId: pageDto.bigCateId });
    if (pageDto.smallCateId) qb.andWhere('m.small_cate_id = :smallCateId', { smallCateId: pageDto.smallCateId });
    if (pageDto.status) qb.andWhere('m.status = :status', { status: pageDto.status });
    if (pageDto.warehouseId) qb.andWhere('m.warehouse_id = :warehouseId', { warehouseId: pageDto.warehouseId });
    if (pageDto.minPrice) qb.andWhere('m.selling_price >= :minPrice', { minPrice: pageDto.minPrice });
    if (pageDto.maxPrice) qb.andWhere('m.selling_price <= :maxPrice', { maxPrice: pageDto.maxPrice });
    if (pageDto.keyword) {
      qb.andWhere('(m.mater_code ILIKE :kw OR m.mater_name ILIKE :kw OR m.barcode = :exact)', {
        kw: `%${pageDto.keyword}%`,
        exact: pageDto.keyword,
      });
    }

    qb.orderBy('m.created_at', 'DESC');
    qb.skip((pageDto.page - 1) * pageDto.pageSize).take(pageDto.pageSize);

    const [list, total] = await qb.getManyAndCount();
    return { list, pagination: { ...pageDto, total } };
  }

  async search(query: string) {
    // 条码精确匹配优先
    const exact = await this.materialRepo.findOne({ where: { barcode: query } });
    if (exact) return [exact];

    // 模糊搜索 (pg_trgm)
    return this.materialRepo.createQueryBuilder('m')
      .where('m.mater_code % :query', { query })  // pg_trgm similarity
      .orWhere('m.mater_name % :query', { query })
      .orderBy('similarity(m.mater_name, :query)', 'DESC')
      .limit(20)
      .getMany();
  }

  async getTrace(id: string) {
    return this.stockLogRepo.find({
      where: { materialId: id },
      order: { createdAt: 'ASC' },
    });
  }

  async getSummary(groupBy: 'category' | 'warehouse') {
    const groupColumn = groupBy === 'category' ? 'bc.cate_name' : 'w.warehouse_name';

    return this.materialRepo.createQueryBuilder('m')
      .leftJoin('m.bigCategory', 'bc')
      .leftJoin('m.warehouse', 'w')
      .where('m.status = :status', { status: 'IN_STOCK' })
      .groupBy(groupColumn)
      .select([
        `${groupColumn} AS "groupName"`,
        'COUNT(*) AS "quantity"',
        'SUM(m.total_cost) AS "totalCost"',
        'SUM(m.selling_price) AS "totalSellingPrice"',
      ])
      .getRawMany();
  }

  @Transactional()
  async batchUpdate(ids: string[], action: BatchAction, data: any, userId: string) {
    const materials = await this.materialRepo.findByIds(ids);

    switch (action) {
      case 'PRICE_ADJUST':
        for (const m of materials) {
          const newPrice = data.adjustType === 'PERCENT'
            ? m.sellingPrice * (1 + data.adjustValue / 100)
            : m.sellingPrice + data.adjustValue;
          m.sellingPrice = Math.max(0, Math.round(newPrice * 100) / 100);
        }
        break;
      case 'LOCATION_TRANSFER':
        for (const m of materials) {
          m.warehouseId = data.warehouseId;
          m.location = data.location;
        }
        break;
      case 'STATUS_CHANGE':
        for (const m of materials) {
          m.status = data.status;
        }
        break;
    }

    await this.materialRepo.save(materials);
  }
}
```

### 8.2 并发控制

Material 实体使用双重锁策略：

1. **乐观锁**：`version` 字段，TypeORM 自动检查
2. **悲观锁**：SaleService.confirm 中使用 `SELECT FOR UPDATE`

```typescript
// material.entity.ts
@Entity('materials')
export class Material extends BaseEntity {
  // ...

  @Column({ type: 'int', default: 1 })
  @VersionColumn()  // TypeORM 乐观锁
  version: number;
}
```

## 9. Finance Module (Phase 2)

### 9.1 ChargeService

```typescript
@Injectable()
export class ChargeService {
  async approve(id: string, approverId: string) {
    const charge = await this.chargeRepo.findOne({ where: { id } });
    if (charge.status !== 'DRAFT') throw new BadRequestException(70003, '费用已审核');
    if (charge.applicantId === approverId) throw new BadRequestException(70005, '审批人不能与申请人相同');

    charge.status = 'APPROVED';
    charge.approverId = approverId;
    charge.approvedAt = new Date();
    return this.chargeRepo.save(charge);
  }
}
```

### 9.2 ReceivableService

```typescript
@Injectable()
export class ReceivableService {
  // 自动从销售确认事件创建
  @OnEvent('sale.confirmed')
  async createFromSale(event: { sale: Sale }) {
    const { sale } = event;
    if (sale.actualAmount > 0 && sale.paymentStatus !== 'PAID') {
      await this.receivableRepo.insert({
        vendorId: sale.vendorId,
        sourceType: 'SALE',
        sourceId: sale.id,
        amount: sale.actualAmount,
        receivedAmount: 0,
        remainingAmount: sale.actualAmount,
        dueDate: new Date(Date.now() + 30 * 24 * 3600 * 1000), // 30天
        status: 'PENDING',
      });
    }
  }

  // 每日定时标记逾期
  @Cron('0 1 * * *') // 每天凌晨1点
  async markOverdue() {
    await this.receivableRepo.createQueryBuilder()
      .update(Receivable)
      .set({ status: 'OVERDUE' })
      .where('status = :status', { status: 'PENDING' })
      .andWhere('due_date < :now', { now: new Date() })
      .execute();
  }
}
```

## 10. Report Module (Phase 2)

```typescript
@Injectable()
export class ReportService {
  async getSalesDetail(filters: ReportFilters) {
    return this.saleRepo.createQueryBuilder('s')
      .leftJoinAndSelect('s.items', 'si')
      .leftJoinAndSelect('s.vendor', 'v')
      .leftJoinAndSelect('si.bigCategory', 'bc')
      .where('s.status = :status', { status: 'CONFIRMED' })
      .andWhere('s.sale_date BETWEEN :start AND :end', {
        start: filters.startDate,
        end: filters.endDate,
      })
      .orderBy('s.sale_date', 'DESC')
      .getMany();
  }

  async exportReport(type: string, filters: any, format: 'EXCEL' | 'PDF') {
    const data = await this.getReportData(type, filters);

    if (format === 'EXCEL') {
      return this.generateExcel(data, type);
    }
    return this.generatePDF(data, type);
  }

  private async generateExcel(data: any[], reportType: string) {
    const workbook = new ExcelJS.stream.xlsx.WorkbookWriter({}); // 流式写入
    const ws = workbook.addWorksheet('报表');
    // 设置列 + 写入行...
    return workbook.commit();
  }
}
```

## 11. 单号生成器

```typescript
@Injectable()
export class OrderNoGenerator {
  constructor(private dataSource: DataSource) {}

  async generate(prefix: string): Promise<string> {
    const today = dayjs().format('YYYYMMDD');
    const seqKey = `order_seq:${prefix}:${today}`;

    // 使用数据库序列保证唯一性
    const result = await this.dataSource.query(
      `SELECT nextval(pg_get_serial_sequence('order_sequences', 'seq')) as seq`
    );
    const seq = Number(result[0].seq) % 10000; // 4位

    return `${prefix}${today}${String(seq).padStart(4, '0')}`;
  }
}
```

**单号示例**：
- 采购单: `PO202605250001`
- 入库单: `IN202605250001`
- 销售单: `SA202605250001`
- 盘点单: `SC202605250001`

## 12. 跨模块事件

```typescript
// 定义所有事件
export const Events = {
  'inbound.confirmed': { inboundOrder: InboundOrder },
  'sale.confirmed': { sale: Sale },
  'sale.cancelled': { sale: Sale },
  'login.success': { userId: string; ip: string; userAgent: string },
};

// 监听器注册在各模块中
// payable.service.ts:
@OnEvent('inbound.confirmed')
async createFromInbound(event) { ... }

// receivable.service.ts:
@OnEvent('sale.confirmed')
async createFromSale(event) { ... }

// stock-check.service.ts:
@OnEvent('stock-check.completed')
async adjustInventory(event) { ... }
```
