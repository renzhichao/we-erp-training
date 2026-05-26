# WE-ERP 命名规范修复总结

## 执行的任务

### 1. ✅ 重启前端和后端服务器

**前端**: http://localhost:5173 - 已启动
**后端**: http://localhost:3000 - 已启动

### 2. ✅ 创建数据库命名规范文档

**文档位置**: `/Users/arthurren/projects/we-ERP/docs/database-naming-rules.md`

**包含内容**:
- 完整的表命名规则（模块前缀 + 实体名）
- 列命名规则（snake_case）
- ORM 映射规则（camelCase 实体属性 → snake_case 数据库列）
- 现有问题详细分析
- 短期、中期、长期修复方案
- 完整的表名和列名映射表

### 3. ✅ 创建数据库修复脚本

**脚本位置**: `/Users/arthurren/projects/we-ERP/scripts/fix-database-naming.sh`

**功能**:
- 删除重复的 camelCase 列
- 重命名所有 camelCase 列为 snake_case
- 创建正确的外键约束
- 验证修复结果

**使用方法**:
```bash
cd /Users/arthurren/projects/we-ERP
./scripts/fix-database-naming.sh
```

---

## 现状分析

### 数据库列命名问题

**发现的问题**:
- 199 个列名包含大写字母（不符合 snake_case 规范）
- 重复列存在（如 `orgId` 和 `org_id` 同时存在）
- 外键列名不规范

**主要问题表**:
1. `users` - 8 个 camelCase 列
2. `materials` - 11 个 camelCase 列
3. `sales` - 8 个 camelCase 列
4. `purchase_orders` - 8 个 camelCase 列
5. `inbound_orders` - 11 个 camelCase 列
6. 其他表 - 类似问题

### ORM 映射问题

**问题1: 重复列定义**
```typescript
// ❌ 当前状态
@Column({ name: 'vendor_id', type: 'uuid' })
customerId!: string;

@ManyToOne(() => VendorEntity)
@JoinColumn({ name: 'vendor_id' })
customer!: VendorEntity;
```

**问题2: FK 约束冲突**
TypeORM 自动创建的 FK 与手动创建的 FK 冲突。

---

## 修复计划

### 短期修复（立即执行）

**1. 运行数据库修复脚本**
```bash
./scripts/fix-database-naming.sh
```

这将：
- 删除所有重复的 camelCase 列
- 重命名所有列名符合 snake_case 规范
- 创建正确的外键约束

**2. 更新 TypeORM 实体定义**

需要修改所有实体文件，确保：
- 使用 `@Column({ name: 'snake_case_name' })` 映射
- 使用 `createForeignKeyConstraints: false` 避免 FK 冲突
- 保持 TypeScript 属性名为 camelCase

**示例修复**:
```typescript
// ✅ 修复后
@Column({ name: 'real_name', length: 50, nullable: true })
realName!: string;

@Column({ name: 'org_id', type: 'uuid' })
orgId!: string;

@ManyToOne(() => OrganizationEntity, { createForeignKeyConstraints: false })
@JoinColumn({ name: 'org_id' })
organization!: OrganizationEntity;
```

### 中期修复（1-2周）

**1. 重命名表（添加模块前缀）**

当前 → 新表名映射:
- `users` → `sys_users`
- `roles` → `sys_roles`
- `permissions` → `sys_permissions`
- `materials` → `inventory_materials`
- `sales` → `sale_orders`
- 等等...

**2. 更新所有实体和服务**

- 更新 `@Entity()` 装饰器中的表名
- 更新所有查询中的表名引用
- 更新关联表名称

### 长期优化（持续进行）

**1. 创建命名规范验证工具**
- TypeScript 编译器插件
- Pre-commit hooks
- CI/CD 验证

**2. 文档和培训**
- 团队培训命名规范
- 代码审查检查命名
- 新人入职文档

---

## 命名规范总结

### 表命名规则

**模式**: `{module_prefix}_{entity_name}`

**模块前缀**:
- `sys_` - 系统管理
- `base_` - 基础数据
- `inventory_` - 库存管理
- `purchase_` - 采购管理
- `sale_` - 销售管理
- `finance_` - 财务管理
- `outbound_` - 出库管理
- `wx_` - 微信管理

### 列命名规则

**数据库列**: `snake_case`
**TypeScript 属性**: `camelCase`

**特殊列**:
- 主键: `id` (UUID)
- 外键: `{related_table}_id`
- 时间戳: `{action}_at` (如 `created_at`, `updated_at`)
- 布尔: `is_{adjective}` 或 `has_{noun}`
- 数量: `{entity}_count` 或 `quantity`
- 金额: `{currency}_amount`

### ORM 映射规则

```typescript
@Entity('table_name')  // snake_case 表名
export class ExampleEntity {  // PascalCase + Entity
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'column_name' })  // snake_case 列名
  propertyName!: Type;  // camelCase 属性名

  @ManyToOne(() => RelatedEntity, { createForeignKeyConstraints: false })
  @JoinColumn({ name: 'foreign_key_column' })
  relation!: RelatedEntity;
}
```

---

## 下一步行动

### 立即执行

1. **备份数据库**
```bash
docker exec we-erp-postgres pg_dump -U postgres we_erp > backup-$(date +%Y%m%d-%H%M%S).sql
```

2. **运行修复脚本**
```bash
./scripts/fix-database-naming.sh
```

3. **更新 TypeORM 实体**
   - 修改所有实体定义
   - 确保列名映射正确
   - 使用 `createForeignKeyConstraints: false`

4. **重启后端服务**
```bash
cd apps/server
npm run dev
```

5. **测试 API**
   - 测试登录接口
   - 测试 dashboard 接口
   - 测试 CRUD 操作

### 本周完成

- [ ] 更新所有实体定义
- [ ] 更新所有 DTO 和响应类型
- [ ] 更新前端类型定义
- [ ] 完整测试所有模块

### 下周计划

- [ ] 重命名表（添加模块前缀）
- [ ] 更新所有服务和控制器
- [ ] 更新前端路由和菜单
- [ ] 性能测试

---

## 风险评估

### 高风险

**数据迁移风险**
- 风险: 列名重命名可能导致现有查询失败
- 缓解: 先在测试环境验证，确保所有查询都已更新

**应用兼容性风险**
- 风险: 前端和后端可能依赖旧的列名
- 缓解: 更新所有 API 响应，确保向后兼容

### 中风险

**外键约束风险**
- 风险: FK 约束重建可能失败
- 缓解: 先删除旧约束，再创建新约束

**性能影响**
- 风险: 大批量重命名可能影响性能
- 缓解: 在低峰期执行，监控性能

### 低风险

**文档更新**
- 风险: 文档可能滞后
- 缓解: 同步更新所有相关文档

---

## 回滚计划

如果修复出现问题，可以按以下步骤回滚：

1. **停止所有服务**
```bash
# 停止前端和后端
lsof -ti:5173 | xargs kill -9
lsof -ti:3000 | xargs kill -9
```

2. **恢复数据库**
```bash
docker exec -i we-erp-postgres psql -U postgres we_erp < backup-YYYYMMDD-HHMMSS.sql
```

3. **恢复代码**
```bash
git reset --hard <commit-hash>
```

4. **重启服务**
```bash
cd apps/web && npm run dev &
cd apps/server && npm run dev &
```

---

## 联系方式

如有问题，请联系：
- 技术负责人: [待填写]
- 数据库管理员: [待填写]
- 项目经理: [待填写]

---

**文档版本**: v1.0
**创建日期**: 2026-05-26
**最后更新**: 2026-05-26
**维护者**: WE-ERP 开发团队