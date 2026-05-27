# 数据库命名规范

**版本**: 2.0
**更新日期**: 2026-05-27
**基于**: commit `416cd39` snake_case 规范化修复、commit `65c103c` dashboard 查询别名修复

---

## 1. 总则

| 层级 | 命名风格 | 示例 |
|------|----------|------|
| 数据库表名 | snake_case 复数 | `purchase_orders`, `sale_items` |
| 数据库列名 | snake_case | `created_at`, `vendor_id`, `total_amount` |
| TypeORM 实体属性 | camelCase | `createdAt`, `vendorId`, `totalAmount` |
| 迁移文件 | `NNN-描述.ts` | `016-purchase-orders.ts` |

**核心原则**: 数据库里永远是 snake_case，TypeScript 代码里永远是 camelCase，两者通过 `@Column({ name: '...' })` 显式映射。永远不要依赖 TypeORM 的自动命名转换。

---

## 2. 表命名

### 2.1 格式

```
{实体名复数 snake_case}
```

不加模块前缀（TypeORM 默认行为）。表名与 Entity 类名对应：

| Entity 类 | 表名 |
|-----------|------|
| `PurchaseOrderEntity` | `purchase_orders` |
| `SaleItemEntity` | `sale_items` |
| `MaterialEntity` | `materials` |
| `WxExchangeItemEntity` | `wx_exchange_items` |

### 2.2 关联表

多对多/关联表使用两个实体名拼接：

```
{entity_a}_{entity_b}
```

示例: `user_roles`, `role_permissions`, `label_items`

### 2.3 禁止事项

- 禁止 camelCase 表名（`PurchaseOrders`）
- 禁止在表名中使用大写字母
- 禁止在表名中使用连字符（`purchase-orders`）

---

## 3. 列命名

### 3.1 格式

```
snake_case
```

### 3.2 常见列名模板

| 业务含义 | 列名 | 类型 |
|----------|------|------|
| 主键 | `id` | UUID |
| 外键引用 | `{referenced_entity}_id` | UUID |
| 编号 | `{entity}_no` | VARCHAR(20) |
| 名称 | `name` | VARCHAR |
| 状态 | `status` | VARCHAR(20) |
| 金额 | `total_amount` / `{context}_amount` | DECIMAL |
| 数量 | `quantity` | INTEGER |
| 单价 | `unit_price` | DECIMAL |
| 备注 | `remark` | TEXT |
| 创建人 | `created_by` | UUID |
| 排序 | `sort_order` | INTEGER |
| 创建时间 | `created_at` | TIMESTAMP |
| 更新时间 | `updated_at` | TIMESTAMP |
| 软删除 | `deleted_at` | TIMESTAMP |

### 3.3 外键列

```
{referenced_table_singular}_id
```

示例: `vendor_id` → `vendors` 表, `category_id` → `categories` 表, `parent_id` → 自引用

### 3.4 状态枚举值

**使用大写 SNAKE_CASE**（与 TypeScript enum 保持一致）：

```sql
-- 正确
status = 'CONFIRMED'
status = 'PENDING'
status = 'PARTIAL'

-- 错误（已修复: commit 65c103c）
status = 'confirmed'
status = 'unpaid'
status = 'partial'
```

### 3.5 禁止事项

- 禁止 camelCase 列名（`orderNo`, `vendorId`）
- 禁止列名和实体属性名不一致时省略 `{ name: '...' }`
- 禁止 status 枚举值使用小写

---

## 4. TypeORM 映射

### 4.1 Entity 规范

每个列必须显式指定数据库列名：

```typescript
@Entity('purchase_orders')
export class PurchaseOrderEntity {
  @PrimaryColumn('uuid')
  id: string;

  @Column({ name: 'order_no', length: 20, unique: true })
  orderNo: string;

  @Column({ name: 'vendor_id', type: 'uuid' })
  vendorId: string;

  @Column({ name: 'total_amount', type: 'decimal', precision: 12, scale: 2 })
  totalAmount: number;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;

  @DeleteDateColumn({ name: 'deleted_at' })
  deletedAt: Date;
}
```

### 4.2 关系映射

```typescript
@ManyToOne(() => VendorEntity)
@JoinColumn({ name: 'vendor_id' })
vendor: VendorEntity;
```

`@JoinColumn({ name: '...' })` 必须显式指定，与 `@Column` 保持一致。

### 4.3 QueryBuilder 别名

在 QueryBuilder 中使用 `SELECT ... AS alias` 时，**别名必须与数据库实际列名一致**（snake_case），而非 camelCase：

```typescript
// 正确 (commit 65c103c 修复后)
.select('m.bigCateId', 'category_id')     // 别名用 snake_case
.addSelect('COUNT(m.id)', 'count')
.addSelect('m.materialCode', 'material_code')

// 错误 (修复前会导致 raw query 结果取不到值)
.select('m.bigCateId', 'categoryId')      // 别名用 camelCase
.addSelect('m.materialCode', 'materialCode')
```

**原因**: `getRawMany()` 返回的对象 key 等于 SELECT 别名。如果别名是 camelCase，后续代码用 `row.category_id` 取值会得到 `undefined`。

---

## 5. 检查清单

新增 Entity 或 Migration 时：

- [ ] 所有 `@Column` 都有 `{ name: 'snake_case' }`
- [ ] 所有 `@JoinColumn` 都有 `{ name: 'foreign_key_id' }`
- [ ] 状态枚举值使用大写 SNAKE_CASE
- [ ] QueryBuilder SELECT 别名使用 snake_case
- [ ] `@Entity` 装饰器指定了表名
- [ ] 迁移文件编号连续
