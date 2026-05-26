# 数据库命名规范 - WE-ERP 系统

**文档编号**：NAMING_WE_ERP
**创建日期**：2026-05-26
**状态**：草稿

---

## 目录

- [1. 概述](#1-概述)
- [2. 通用原则](#2-通用原则)
- [3. 表命名规则](#3-表命名规则)
- [4. 列命名规则](#4-列命名规则)
- [5. ORM 映射规则](#5-orm-映射规则)
- [6. 现有问题分析](#6-现存在问题分析)
- [7. 修复方案](#7-修复方案)

---

## 1. 概述

### 1.1 目的

本文档为 **WE-ERP 珠宝行业 ERP 系统**建立强制性的数据库命名规范。目标如下：

- **一致性** -- 数据库、TypeORM 实体、前端 API 响应使用统一的命名约定
- **可维护性** -- 通过清晰的命名减少代码理解成本
- **可扩展性** -- 为新模块和表提供标准化的命名模式
- **ORM 兼容** -- 确保 TypeORM 实体与数据库结构完美映射

### 1.2 技术栈

- **数据库**: PostgreSQL 16
- **ORM**: TypeORM 0.3.x
- **后端语言**: TypeScript (NestJS)
- **前端语言**: TypeScript (React)
- **JSONB**: 用于灵活属性存储

---

## 2. 通用原则

### 2.1 一致性原则

所有数据库对象必须遵循统一的命名约定。实体字段名、数据库列名、API 响应字段名必须保持一致。

**规则**：数据库列名使用 `snake_case`，TypeORM 实体属性使用 `camelCase`，通过 `@Column({ name: '...' })` 映射。

### 2.2 描述性原则

表名和列名必须能够传达其用途，无需查阅额外文档。

**规则**：表名使用复数名词形式（如 `users`, `materials`, `sales`），列名使用有意义的业务术语。

### 2.3 简洁性原则

在保持描述性的同时尽可能简短，避免冗余前缀或后缀。

**规则**：表名不超过 63 个字符（PostgreSQL 限制），列名不超过 63 个字符。

### 2.4 模块化原则

表名应反映其所属的业务模块，便于按模块管理。

**规则**：按模块前缀组织表名，如 `sys_` 系统表、`base_` 基础数据表、`wx_` 微信相关表。

---

## 3. 表命名规则

### 3.1 表名模式

**模式**：
```
{module_prefix}_{entity_name}
```

**模块前缀**：

| 模块 | 前缀 | 说明 |
|------|------|------|
| 系统管理 | `sys_` | 用户、角色、权限、组织 |
| 基础数据 | `base_` | 分类、样式、仓库、配置 |
| 采购管理 | `purchase_` | 采购单、入库单 |
| 库存管理 | `inventory_` | 饰品、库存日志、盘点 |
| 销售管理 | `sale_` | 销售单、销售明细、支付 |
| 财务管理 | `finance_` | 费用、应收、应付、流水 |
| 出库管理 | `outbound_` | 借出、改款、处置 |
| 微信管理 | `wx_` | 微信配置、积分兑换、保修单 |

**表名示例**：

| 表名 | 模块 | 实体 | 说明 |
|------|------|------|------|
| `sys_users` | 系统管理 | 用户 | 用户信息表 |
| `sys_roles` | 系统管理 | 角色 | 角色定义表 |
| `sys_permissions` | 系统管理 | 权限 | 权限定义表 |
| `base_categories` | 基础数据 | 分类 | 商品分类表 |
| `base_warehouses` | 基础数据 | 仓库 | 仓库信息表 |
| `inventory_materials` | 库存管理 | 饰品 | 饰品库存表 |
| `purchase_orders` | 采购管理 | 采购单 | 采购订单表 |
| `sale_orders` | 销售管理 | 销售单 | 销售订单表 |
| `wx_exchanges` | 微信管理 | 积分兑换 | 积分兑换记录表 |

### 3.2 关联表命名

**多对多关联表模式**：
```
{table1}_{table2}
```

**示例**：
- `sys_user_roles` - 用户角色关联表
- `sys_role_permissions` - 角色权限关联表
- `sale_materials` - 销售单与饰品关联表

### 3.3 日志表命名

**模式**：
```
{entity_name}_logs 或 {table_name}_logs
```

**示例**：
- `sys_login_logs` - 登录日志表
- `inventory_stock_logs` - 库存变动日志表
- `finance_transaction_logs` - 财务流水日志表

---

## 4. 列命名规则

### 4.1 列名模式

**模式**：`snake_case`

**规则**：所有列名使用小写字母，单词间用下划线分隔。

| 列类型 | 模式 | 示例 |
|--------|------|------|
| 普通列 | `snake_case` | `customer_name`, `product_code` |
| 外键列 | `{related_table}_id` | `user_id`, `warehouse_id`, `vendor_id` |
| 布尔列 | `is_{adjective}` 或 `has_{noun}` | `is_active`, `is_deleted`, `has_verified` |
| 时间戳列 | `{action}_at` | `created_at`, `updated_at`, `deleted_at`, `last_login_at` |
| 数量列 | `{entity}_count` 或 `quantity` | `login_fail_count`, `quantity` |
| 金额列 | `{currency}_amount` | `total_amount`, `actual_amount`, `discount_amount` |

### 4.2 特殊列名

**主键列**：
```
id (UUID 类型，使用 uuid_generate_v4() 生成默认值)
```

**外键列**：
```
{related_table_singular}_id
```

**示例**：
- `user_id` (关联到 sys_users 表)
- `warehouse_id` (关联到 base_warehouses 表)
- `vendor_id` (关联到 base_vendors 表)
- `category_id` (关联到 base_categories 表)

**时间戳列**（TypeORM 自动管理）：
```
created_at TIMESTAMP DEFAULT now()
updated_at TIMESTAMP DEFAULT now()
deleted_at TIMESTAMP NULL
```

### 4.3 禁止使用的命名

**❌ 不推荐**：
- 使用缩写（`cust_id` 应为 `customer_id`）
- 使用匈牙利命名法（`strName`, `intAge`）
- 混合大小写（`userName`, `UserID`）
- 无意义的列名（`col1`, `field2`, `temp`）

---

## 5. ORM 映射规则

### 5.1 TypeORM 实体命名

**实体类名**：`PascalCase`，单数形式，以 `Entity` 结尾

```typescript
@Entity('sys_users')  // 数据库表名（snake_case）
export class UserEntity {  // TypeScript 类名（PascalCase + Entity）
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'username', length: 50 })
  username!: string;

  @Column({ name: 'real_name', length: 50, nullable: true })
  realName!: string;  // TypeScript 属性名（camelCase）

  @ManyToOne(() => OrganizationEntity)
  @JoinColumn({ name: 'org_id' })  // 数据库列名（snake_case）
  organization!: OrganizationEntity;
}
```

### 5.2 字段映射规则

**TypeScript 属性名**：`camelCase`
**数据库列名**：`snake_case`

**映射配置**：
```typescript
@Column({ name: '{snake_case_name}' })
propertyName!: Type;
```

**示例**：

| TypeScript 属性 | 数据库列 | 映射配置 |
|-----------------|----------|----------|
| `realName` | `real_name` | `@Column({ name: 'real_name' })` |
| `createdAt` | `created_at` | `@CreateDateColumn()` |
| `updatedAt` | `updated_at` | `@UpdateDateColumn()` |
| `deletedAt` | `deleted_at` | `@DeleteDateColumn()` |
| `warehouseId` | `warehouse_id` | `@Column({ name: 'warehouse_id' })` |

### 5.3 外键关系映射

**关系定义**：
```typescript
@ManyToOne(() => RelatedEntity, { createForeignKeyConstraints: false })
@JoinColumn({ name: '{snake_case_fk_column}' })
relationName!: RelatedEntity;
```

**重要**：使用 `createForeignKeyConstraints: false` 避免重复创建外键约束，手动管理 FK。

---

## 6. 现有问题分析

### 6.1 表命名问题

| 问题 | 表名 | 正确命名 | 严重程度 |
|------|------|----------|----------|
| 缺少模块前缀 | `users` | `sys_users` | 中 |
| 缺少模块前缀 | `roles` | `sys_roles` | 中 |
| 缺少模块前缀 | `permissions` | `sys_permissions` | 中 |
| 模块前缀不一致 | `materials` | `inventory_materials` | 中 |
| 模块前缀不一致 | `sales` | `sale_orders` | 中 |
| 模块前缀不一致 | `configs` | `base_configs` | 低 |

### 6.2 列命名问题

| 表 | 问题列 | 当前命名 | 正确命名 | 严重程度 |
|----|--------|----------|----------|----------|
| `users` | 组织ID | `orgId` | `org_id` | 高 |
| `users` | 重复列 | `org_id` + `orgId` | 仅 `org_id` | 高 |
| `materials` | 大类ID | `bigCateId` | `big_cate_id` | 高 |
| `materials` | 小类ID | `smallCateId` | `small_cate_id` | 高 |
| `materials` | 仓库ID | `warehouseId` | `warehouse_id` | 高 |
| `permissions` | 父级ID | `parentId` | `parent_id` | 高 |
| `sales` | 客户ID | `vendor_id` (属性名 `customerId`) | `vendor_id` | 中 |

### 6.3 ORM 映射问题

**问题1：重复列定义**

```typescript
// ❌ 错误：同时定义 @Column 和 @JoinColumn
@Column({ name: 'vendor_id', type: 'uuid' })
customerId!: string;

@ManyToOne(() => VendorEntity)
@JoinColumn({ name: 'vendor_id' })
customer!: VendorEntity;
```

**问题2：FK 约束重复创建**

TypeORM 同时创建了 FK 约束，导致数据库中出现重复的外键定义。

---

## 7. 修复方案

### 7.1 短期修复（立即执行）

**1. 修复重复列问题**

```sql
-- 删除重复的 camelCase 列
ALTER TABLE users DROP COLUMN IF EXISTS "orgId";
ALTER TABLE materials DROP COLUMN IF EXISTS "bigCateId";
ALTER TABLE materials DROP COLUMN IF EXISTS "smallCateId";
ALTER TABLE materials DROP COLUMN IF EXISTS "warehouseId";
ALTER TABLE materials DROP COLUMN IF EXISTS "styleId";
ALTER TABLE permissions DROP COLUMN IF EXISTS "parentId";
ALTER TABLE sales DROP COLUMN IF EXISTS "warehouseId";
```

**2. 修复 ORM 实体定义**

```typescript
// ✅ 正确：使用 createForeignKeyConstraints: false
@Column({ name: 'org_id', type: 'uuid' })
orgId!: string;

@ManyToOne(() => OrganizationEntity, { createForeignKeyConstraints: false })
@JoinColumn({ name: 'org_id' })
organization!: OrganizationEntity;
```

**3. 手动创建 FK 约束**

```sql
-- 创建正确的 FK 约束
ALTER TABLE users ADD CONSTRAINT fk_users_org
  FOREIGN KEY (org_id) REFERENCES organizations(id);

ALTER TABLE materials ADD CONSTRAINT fk_materials_warehouse
  FOREIGN KEY (warehouse_id) REFERENCES warehouses(id);

ALTER TABLE materials ADD CONSTRAINT fk_materials_big_cate
  FOREIGN KEY (big_cate_id) REFERENCES categories(id);

ALTER TABLE materials ADD CONSTRAINT fk_materials_small_cate
  FOREIGN KEY (small_cate_id) REFERENCES categories(id);
```

### 7.2 中期修复（1-2周）

**1. 重命名表（添加模块前缀）**

```sql
-- 重命名系统表
ALTER TABLE users RENAME TO sys_users;
ALTER TABLE roles RENAME TO sys_roles;
ALTER TABLE permissions RENAME TO sys_permissions;
ALTER TABLE user_roles RENAME TO sys_user_roles;
ALTER TABLE role_permissions RENAME TO sys_role_permissions;
ALTER TABLE organizations RENAME TO sys_organizations;
ALTER TABLE login_logs RENAME TO sys_login_logs;

-- 重命名基础数据表
ALTER TABLE categories RENAME TO base_categories;
ALTER TABLE styles RENAME TO base_styles;
ALTER TABLE vendors RENAME TO base_vendors;
ALTER TABLE warehouses RENAME TO base_warehouses;
ALTER TABLE configs RENAME TO base_configs;

-- 重命名库存表
ALTER TABLE materials RENAME TO inventory_materials;
ALTER TABLE stock_logs RENAME TO inventory_stock_logs;
ALTER TABLE stock_checks RENAME TO inventory_stock_checks;
ALTER TABLE stock_check_items RENAME TO inventory_stock_check_items;

-- 重命名销售表
ALTER TABLE sales RENAME TO sale_orders;
ALTER TABLE sale_items RENAME TO sale_order_items;
ALTER TABLE sale_payments RENAME TO sale_order_payments;

-- 重命名采购表
ALTER TABLE purchase_orders RENAME TO purchase_orders; -- 已有前缀
ALTER TABLE purchase_order_items RENAME TO purchase_order_items; -- 已有前缀
ALTER TABLE inbound_orders RENAME TO purchase_inbound_orders;
ALTER TABLE inbound_order_items RENAME TO purchase_inbound_order_items;

-- 重命名出库表
ALTER TABLE lend_orders RENAME TO outbound_lend_orders;
ALTER TABLE lend_order_items RENAME TO outbound_lend_order_items;
ALTER TABLE modify_orders RENAME TO outbound_modify_orders;
ALTER TABLE dispose_orders RENAME TO outbound_dispose_orders;
ALTER TABLE dispose_order_items RENAME TO outbound_dispose_order_items;
```

**2. 更新所有实体定义**

```typescript
// 更新 @Entity 装饰器中的表名
@Entity('sys_users')  // 之前是 'users'
export class UserEntity { }

@Entity('inventory_materials')  // 之前是 'materials'
export class MaterialEntity { }

@Entity('sale_orders')  // 之前是 'sales'
export class SaleEntity { }
```

**3. 更新所有服务和控制器中的查询**

查找所有硬编码的表名引用并更新。

### 7.3 长期优化（持续进行）

**1. 创建命名规范验证脚本**

```typescript
// scripts/validate-naming.ts
import { readdirSync } from 'fs';
import * as ts from 'typescript';

export function validateEntityNaming(filePath: string): string[] {
  const errors: string[] = [];

  // 检查实体类名是否以 Entity 结尾
  // 检查表名是否使用 snake_case
  // 检查列名映射是否使用 snake_case
  // 检查外键列名是否以 _id 结尾

  return errors;
}
```

**2. 添加 Pre-commit Hook**

```bash
#!/bin/bash
# .git/hooks/pre-commit
npm run validate:naming

if [ $? -ne 0 ]; then
  echo "❌ 命名规范验证失败，请修复后再提交"
  exit 1
fi
```

**3. 文档化命名规范**

- 将本文档加入项目文档
- 在新人入职培训中讲解
- 在代码审查中检查命名规范

### 7.4 验证清单

修复完成后，验证以下内容：

- [ ] 所有数据库表名遵循 `{module}_{entity}` 模式
- [ ] 所有数据库列名使用 `snake_case`
- [ ] 所有 TypeScript 实体属性使用 `camelCase`
- [ ] 所有外键列名以 `_id` 结尾
- [ ] 所有时间戳列名以 `_at` 结尾
- [ ] 所有布尔列名以 `is_` 或 `has_` 开头
- [ ] 没有重复的列或外键约束
- [ ] TypeORM 实体与数据库表结构完全一致
- [ ] 所有查询正常工作，无映射错误
- [ ] 前端 API 响应字段名与数据库列名一致（通过转换）

---

## 8. 附录

### 8.1 完整表名映射表

| 当前表名 | 新表名 | 模块 | 说明 |
|----------|--------|------|------|
| `users` | `sys_users` | 系统管理 | 用户信息 |
| `roles` | `sys_roles` | 系统管理 | 角色定义 |
| `permissions` | `sys_permissions` | 系统管理 | 权限定义 |
| `user_roles` | `sys_user_roles` | 系统管理 | 用户角色关联 |
| `role_permissions` | `sys_role_permissions` | 系统管理 | 角色权限关联 |
| `organizations` | `sys_organizations` | 系统管理 | 组织架构 |
| `login_logs` | `sys_login_logs` | 系统管理 | 登录日志 |
| `categories` | `base_categories` | 基础数据 | 商品分类 |
| `styles` | `base_styles` | 基础数据 | 商品款式 |
| `vendors` | `base_vendors` | 基础数据 | 供应商/客户 |
| `warehouses` | `base_warehouses` | 基础数据 | 仓库信息 |
| `configs` | `base_configs` | 基础数据 | 系统配置 |
| `materials` | `inventory_materials` | 库存管理 | 饰品库存 |
| `stock_logs` | `inventory_stock_logs` | 库存管理 | 库存日志 |
| `stock_checks` | `inventory_stock_checks` | 库存管理 | 盘点单 |
| `stock_check_items` | `inventory_stock_check_items` | 库存管理 | 盘点明细 |
| `sales` | `sale_orders` | 销售管理 | 销售订单 |
| `sale_items` | `sale_order_items` | 销售管理 | 销售明细 |
| `sale_payments` | `sale_order_payments` | 销售管理 | 销售支付 |
| `inbound_orders` | `purchase_inbound_orders` | 采购管理 | 入库单 |
| `inbound_order_items` | `purchase_inbound_order_items` | 采购管理 | 入库明细 |
| `lend_orders` | `outbound_lend_orders` | 出库管理 | 借出单 |
| `lend_order_items` | `outbound_lend_order_items` | 出库管理 | 借出明细 |
| `modify_orders` | `outbound_modify_orders` | 出库管理 | 改款单 |
| `dispose_orders` | `outbound_dispose_orders` | 出库管理 | 处置单 |

### 8.2 列名映射示例

| TypeScript 属性 | 数据库列 | 类型 | 说明 |
|-----------------|----------|------|------|
| `id` | `id` | UUID | 主键 |
| `username` | `username` | VARCHAR(50) | 用户名 |
| `realName` | `real_name` | VARCHAR(50) | 真实姓名 |
| `orgId` | `org_id` | UUID | 组织ID |
| `warehouseId` | `warehouse_id` | UUID | 仓库ID |
| `createdAt` | `created_at` | TIMESTAMP | 创建时间 |
| `updatedAt` | `updated_at` | TIMESTAMP | 更新时间 |
| `deletedAt` | `deleted_at` | TIMESTAMP | 删除时间 |
| `isActive` | `is_active` | BOOLEAN | 是否激活 |
| `hasPermission` | `has_permission` | BOOLEAN | 是否有权限 |
| `totalAmount` | `total_amount` | NUMERIC(12,2) | 总金额 |
| `actualAmount` | `actual_amount` | NUMERIC(12,2) | 实际金额 |
| `loginFailCount` | `login_fail_count` | INTEGER | 登录失败次数 |
| `lastLoginAt` | `last_login_at` | TIMESTAMP | 最后登录时间 |

---

**文档版本**: v1.0
**最后更新**: 2026-05-26
**维护者**: WE-ERP 开发团队