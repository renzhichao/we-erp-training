# API 服务接口命名规范

**版本**: 1.0
**更新日期**: 2026-05-27

---

## 1. 总则

| 层级 | 命名风格 | 示例 |
|------|----------|------|
| API 路径 | snake_case | `/api/v1/purchase/orders` |
| Controller 类名 | PascalCase + Controller | `PurchaseOrderController` |
| Service 方法名 | camelCase | `findAll`, `addPayment` |
| DTO 类名 | PascalCase + Dto/后缀 | `CreateOrderDto`, `AddPaymentDto` |
| DTO 属性 | camelCase | `totalAmount`, `vendorId` |
| 权限码 | `module:resource:action` | `purchase:order:create` |

---

## 2. API 路径

### 2.1 格式

```
/api/v1/{module}/{resources}
```

### 2.2 模块路径映射

| 模块 | 路径前缀 | 说明 |
|------|----------|------|
| 认证 | `/api/v1/auth` | 登录、刷新令牌 |
| 采购 | `/api/v1/purchase/orders` | 采购单 |
| 入库 | `/api/v1/purchase/inbound` | 入库单 |
| 库存 | `/api/v1/inventory/materials` | 饰品管理 |
| 盘点 | `/api/v1/inventory/checks` | 盘点管理 |
| 销售 | `/api/v1/sale/orders` | 销售单 |
| 费用 | `/api/v1/finance/charges` | 费用管理 |
| 应收 | `/api/v1/finance/receivables` | 应收账款 |
| 应付 | `/api/v1/finance/payables` | 应付账款 |
| 流水 | `/api/v1/finance/transactions` | 收付流水 |
| 借出 | `/api/v1/outbound/lend` | 借出归还 |
| 改款 | `/api/v1/outbound/modify` | 改款管理 |
| 处置 | `/api/v1/outbound/dispose` | 处置管理 |
| 分类 | `/api/v1/base/categories` | 分类管理 |
| 款式 | `/api/v1/base/styles` | 款式管理 |
| 客商 | `/api/v1/base/vendors` | 客商管理 |
| 仓库 | `/api/v1/base/warehouses` | 仓库管理 |
| 配置 | `/api/v1/base/configs` | 系统配置 |
| 用户 | `/api/v1/system/users` | 用户管理 |
| 角色 | `/api/v1/system/roles` | 角色管理 |
| 权限 | `/api/v1/system/permissions` | 权限管理 |
| 仪表盘 | `/api/v1/dashboard` | 统计数据 |

### 2.3 RESTful 动作

| HTTP 方法 | 路径 | 方法名 | 用途 |
|-----------|------|--------|------|
| GET | `/orders` | `findAll` | 列表查询 |
| GET | `/orders/:id` | `findOne` | 单条查询 |
| POST | `/orders` | `create` | 新建 |
| PUT | `/orders/:id` | `update` | 更新 |
| DELETE | `/orders/:id` | `remove` | 删除 |

### 2.4 自定义动作路径

对于非 CRUD 操作，使用 `POST /:id/{action}` 格式：

```
POST /api/v1/purchase/orders/:id/confirm     # 确认订单
POST /api/v1/sale/orders/:id/payments        # 添加收款
POST /api/v1/inventory/materials/batch/price-adjust  # 批量调价
```

动作路径使用 kebab-case。

### 2.5 禁止事项

- 禁止在路径中使用 camelCase（`/purchaseOrders`）
- 禁止使用动词作为资源名（`/createOrder`），用 POST + 资源名代替
- 禁止路径末尾带斜杠

---

## 3. Controller 命名

### 3.1 格式

```typescript
@Controller('api/v1/{module}/{resources}')
export class {PascalCase}Controller {
```

示例：

```typescript
@Controller('api/v1/purchase/orders')
export class PurchaseOrderController {}

@Controller('api/v1/inventory/materials')
export class MaterialController {}
```

### 3.2 方法命名

| 场景 | 方法名 | 返回 |
|------|--------|------|
| 列表 | `findAll(@Query() dto)` | `{ items: [], total: number }` |
| 详情 | `findOne(@Param('id') id)` | 单个实体 |
| 创建 | `create(@Body() dto)` | 创建的实体 |
| 更新 | `update(@Param('id') id, @Body() dto)` | 更新后的实体 |
| 删除 | `remove(@Param('id') id)` | `{ affected: number }` |
| 确认类 | `confirm(@Param('id') id)` | 操作结果 |
| 添加子项 | `addPayment(@Param('id') id, @Body() dto)` | 创建的子项 |

---

## 4. DTO 命名

### 4.1 格式

```
{动作}{实体}Dto
```

| 场景 | 类名 | 文件位置 |
|------|------|----------|
| 创建 | `CreatePurchaseOrderDto` | `dto/create-order.dto.ts` |
| 更新 | `UpdatePurchaseOrderDto` | `dto/update-order.dto.ts` |
| 查询 | `QueryPurchaseOrderDto` | `dto/query-order.dto.ts` |
| 子项操作 | `AddPaymentDto` | `dto/add-payment.dto.ts` |

### 4.2 DTO 属性

使用 camelCase，与 TypeORM 实体属性一致：

```typescript
export class CreatePurchaseOrderDto {
  @IsUUID()
  vendorId: string;         // 不是 vendor_id

  @IsNumber()
  totalAmount: number;      // 不是 total_amount
}
```

---

## 5. 权限码

### 5.1 格式

```
{module}:{resource}:{action}
```

### 5.2 动作词表

| 动作 | 含义 | 类型 |
|------|------|------|
| `view` | 查看页面/菜单 | menu |
| `list` | 列表数据访问 | api |
| `create` | 新建 | button |
| `update` | 编辑 | button |
| `delete` | 删除 | button |
| `export` | 导出 | button |
| `import` | 导入 | button |
| `confirm` | 确认/审核 | button |
| `cancel` | 取消 | button |
| `close` | 关闭 | button |
| `reset-password` | 重置密码 | button |
| `toggle-status` | 启禁用 | button |
| `assign-permissions` | 分配权限 | button |

### 5.3 示例

```
purchase:order:view        # 菜单 - 查看采购单
purchase:order:create      # 按钮 - 创建采购单
purchase:order:confirm     # 按钮 - 确认采购单
inventory:material:search  # 按钮 - 搜索饰品
sale:payment:add           # 按钮 - 添加收款
```

---

## 6. Seed 数据

### 6.1 幂等性要求

所有 seed 脚本必须使用 `ON CONFLICT DO NOTHING` 或 `ON CONFLICT ... DO UPDATE`，保证可以安全重复执行：

```sql
-- 正确
INSERT INTO "roles" ("name", "code", "description", "status")
VALUES ($1, $2, $3, 'active')
ON CONFLICT ("code") DO NOTHING;

-- 错误（重复执行会报 duplicate key 错误）
INSERT INTO "roles" ("name", "code", "description", "status")
VALUES ($1, $2, $3, 'active');
```

### 6.2 列存在性验证

Seed 脚本中的 INSERT 语句必须与实际表结构一致。执行前确认目标表是否有对应列：

```sql
-- 确认 permissions 表没有 status 列，不要写
INSERT INTO "permissions" (..., "status") VALUES (..., 'active');
```
