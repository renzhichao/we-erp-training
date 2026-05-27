# Failure Patterns - WE-ERP

**更新日期**: 2026-05-27
**基于**: 2026-05-26 ~ 05-27 修复记录（FP-08 更新于 2026-05-27）

本文档记录开发过程中遇到的典型故障模式，帮助识别和避免同类问题。

---

## FP-01: React Router 父路由缺少 Outlet

**严重度**: 高（页面白屏/404）
**触发场景**: 新增带有子路由的路由组时

### 表现

点击二级菜单后显示 404 页面，URL 正确但页面无法渲染。

### 根因

React Router 6 中，有 `children` 的路由必须将 `element` 设为 `<Outlet />`，才能渲染匹配的子路由。如果设为 `<Navigate>` 或其他组件，子路由永远不会被渲染。

```tsx
// 错误: 子路由无法渲染
{ path: 'purchase', element: <Navigate to="/purchase/orders" />, children: [...] }

// 正确: 用 index 子路由做重定向
{ path: 'purchase', element: <Outlet />, children: [
  { index: true, element: <Navigate to="/purchase/orders" replace /> },
  { path: 'orders', element: <Page /> },
]}
```

### 修复记录

- commit `745d482`: 修复 base 和 system 路由组
- commit `e45dd97`: 修复 purchase, inventory, sale, finance, outbound, report 全部 6 个路由组

### 预防

1. **规则**: 凡是有 `children` 的路由，`element` 只能是 `<Outlet />`
2. **Code Review 检查**: 搜索路由定义中 `element: <Navigate` 且有 `children` 的项
3. **测试**: 每新增一个路由组，验证其所有子路由的页面可正常访问

---

## FP-02: 菜单路径拼接产生双斜杠

**严重度**: 高（导航到错误 URL）
**触发场景**: 路由结构嵌套时，根路由 path 为 `/`

### 表现

点击二级菜单后 URL 变成 `/orders` 而不是 `/purchase/orders`，导致 404。

### 根因

`extractMenuItems` 拼接路径时，根路由的 `parentPath` 是 `/`，与子路由 `purchase` 拼接产生 `//purchase`，再与 `orders` 拼接产生 `//purchase/orders`。React Router 的 `navigate('//purchase/orders')` 将双斜杠路径解析为相对路径，等同于 `orders`。

```typescript
// 错误: parentPath = '/' 时，产生 "//purchase/orders"
fullPath = `${parentPath}/${route.path}`;  // '/' + '/' + 'purchase' → '//purchase'

// 正确: 去掉根路径的末尾斜杠
fullPath = `${parentPath === '/' ? '' : parentPath}/${route.path}`;
// → '' + '/purchase' → '/purchase'
// → '/purchase' + '/orders' → '/purchase/orders'
```

### 修复记录

- commit `497e1f0`: 初次修复（只加了前导 `/`，未解决双斜杠）
- commit `b8a1d21`: 最终修复（处理根路径拼接）

### 预防

1. **规则**: 路径拼接时，先 strip 末尾 `/` 再拼接
2. **调试方法**: 在 `handleMenuClick` 中 `console.log(key)` 确认实际导航路径
3. **单元测试**: 为 `extractMenuItems` 编写测试，验证生成的 key 都是合法绝对路径

---

## FP-03: QueryBuilder 别名与数据库列名不匹配

**严重度**: 中（数据查询返回 undefined）
**触发场景**: 使用 `createQueryBuilder` + `getRawMany()` 时

### 表现

Dashboard 等聚合查询返回的数据中部分字段为 `undefined`，前端显示空白或 NaN。

### 根因

`createQueryBuilder` 的 `select()` 第二个参数是 SQL 别名（AS alias）。`getRawMany()` 返回的对象 key 等于这个别名。如果别名写成 camelCase（如 `categoryId`），但后续代码用 snake_case（如 `row.category_id`）读取，结果就是 `undefined`。

```typescript
// 错误: 别名用 camelCase
.select('m.bigCateId', 'categoryId')    // → row.categoryId
// 后续代码: row.category_id → undefined!

// 正确: 别名用 snake_case（与数据库列名一致）
.select('m.bigCateId', 'category_id')   // → row.category_id
// 后续代码: row.category_id → 正常取值
```

### 修复记录

- commit `65c103c`: dashboard 所有聚合查询别名修正

### 预防

1. **规则**: QueryBuilder 的 SELECT 别名统一使用 snake_case
2. **Code Review 检查**: 搜索 `.select(` 和 `.addSelect(`，确认第二个参数是 snake_case
3. **类型安全**: 为 `getRawMany()` 结果定义类型接口

---

## FP-04: 数据库状态枚举值大小写不一致

**严重度**: 中（查询条件无法匹配）
**触发场景**: Service 层 where 条件中的状态值

### 表现

查询"未付款"应收/应付记录时查不到数据，因为数据库存的是 `PENDING` 但查询用 `unpaid`。

### 根因

Entity 中定义了 TypeScript enum（大写），但 Service 代码中硬编码了小写字符串值：

```typescript
// Entity 定义
enum ReceivableStatus { PENDING = 'PENDING', PARTIAL = 'PARTIAL', PAID = 'PAID' }

// Service 查询（错误）
where: { status: In(['unpaid', 'partial']) }

// Service 查询（正确）
where: { status: In(['PENDING', 'PARTIAL']) }
```

### 修复记录

- commit `65c103c`: finance dashboard 所有状态值修正

### 预防

1. **规则**: 状态枚举值统一使用大写 SNAKE_CASE
2. **推荐**: 在 where 条件中使用 Entity 的 enum 常量而非硬编码字符串
3. **禁止**: 混用大小写（同一字段有时 `'active'` 有时 `'ACTIVE'`）

---

## FP-05: Seed 脚本不幂等

**严重度**: 中（重复执行 seed 报错）
**触发场景**: 数据库已有数据后再次运行 seed

### 表现

`pnpm seed:run` 第二次执行报 `duplicate key violates unique constraint` 错误。

### 根因

Seed 脚本使用裸 `INSERT`，未处理已存在的数据：

```sql
-- 错误: 重复执行报错
INSERT INTO "roles" ("name", "code", ...) VALUES (...);

-- 正确: 幂等操作
INSERT INTO "roles" ("name", "code", ...) VALUES (...)
ON CONFLICT ("code") DO NOTHING;
```

同时，seed 脚本中的列名必须与实际表结构匹配。例如 `permissions` 表没有 `status` 列，但 seed 脚本尝试插入 `status`。

### 修复记录

- commit `7956ae3`: 全部 seed 脚本添加 ON CONFLICT 处理，修复 permissions 列不匹配

### 预防

1. **规则**: 所有 seed INSERT 必须带 `ON CONFLICT DO NOTHING` 或 `DO UPDATE`
2. **规则**: 编写 seed 前先确认目标表的实际 schema（`\d table_name`）
3. **测试**: 每次修改 seed 后至少执行两次验证幂等性

---

## FP-06: 前端认证状态使用全局变量

**严重度**: 中（Token 刷新后状态不同步）
**触发场景**: Token 刷新、页面刷新

### 表现

Token 刷新后部分请求仍使用旧 Token，导致 401 错误循环。

### 根因

使用 `window.__auth_token` 存储和读取 token，这是一个脱离 React 状态管理的"影子状态"。Zustand store 更新后 `window.__auth_token` 可能未同步更新。

```typescript
// 错误: 双重状态源
(window as any).__auth_token = newToken;  // 影子状态
useAuthStore.getState().setToken(newToken); // 正式状态

// 正确: 单一状态源
useAuthStore.getState().setToken(newToken);
const token = useAuthStore.getState().token;
```

### 修复记录

- commit `f5e2b19`: 移除 window 全局变量，统一使用 Zustand store

### 预防

1. **规则**: 所有认证状态（token, user, permissions）只通过 Zustand store 管理
2. **禁止**: 使用 `window.__xxx` 存储应用状态
3. **禁止**: 在 request interceptor 中动态 `import()` store，应在文件顶部导入

---

## FP-07: 配置服务启动时数据库表未就绪

**严重度**: 低（启动时控制台报错但不影响运行）
**触发场景**: WeChat 配置服务在数据库表同步完成前尝试查询

### 表现

应用启动时报 `relation "configs" does not exist` 错误。

### 根因

`WechatConfigService` 在 `OnModuleInit` 中查询 `configs` 表，但 TypeORM `synchronize` 可能尚未完成建表。

```typescript
// 修复: try/catch 包裹，表不存在时静默跳过
async loadConfigs() {
  try {
    const configs = await this.configRepo.find({ ... });
    // ...
  } catch (error) {
    console.log('Config load failed (table may not exist yet):', error.message);
  }
}
```

### 修复记录

- commit `948ad79`: wechat config 加 try/catch
- 同 commit: redis 禁用自动重连避免连接失败时阻塞启动

### 预防

1. **规则**: `OnModuleInit` 中访问数据库的代码必须 try/catch
2. **生产环境**: 禁用 `synchronize: true`，只通过 migration 管理表结构

---

## 快速故障排查表

| 症状 | 首先检查 | 对应模式 |
|------|----------|----------|
| 二级菜单 404 | 路由 element 是 Outlet? | FP-01 |
| URL 路径缺少前缀 | 菜单 key 有双斜杠? | FP-02 |
| 聚合数据 undefined | QueryBuilder 别名格式? | FP-03 |
| 查询不到数据 | 状态枚举大小写? | FP-04 |
| seed 执行报错 | ON CONFLICT 处理? | FP-05 |
| Token 刷新 401 | window 全局变量? | FP-06 |
| 启动报表不存在 | OnModuleInit try/catch? | FP-07 |
| 配置页全部为空 | seed 与前端 group_name 一致? | FP-08 |

---

## FP-08: Seed 数据与前端枚举值不匹配

**严重度**: 高（核心功能完全不可用）
**触发场景**: Seed 数据中分组名/枚举值与前端硬编码的 key 不一致时

### 表现

系统配置页面所有 tab 显示"暂无配置项"，API 返回空数组。数据库有数据但前端查不到。

### 根因

Seed 脚本中的 `group_name` 使用简短命名（`company`、`business`、`finance`、`system`），前端 tabs 使用语义化命名（`company_info`、`business_rules`、`finance_settings`、`system_params`）。前后端各自定义了分组名，没有任何共享常量或校验机制，导致 API `GET /configs/group/:groupName` 查不到匹配数据。

```typescript
// Seed (后端): group_name = 'company'
{ key: 'company_name', value: '示例珠宝公司', group_name: 'company', ... }

// Frontend: 查询 group = 'company_info'
const CONFIG_GROUPS = [
  { key: 'company_info', label: '公司信息' },  // 与 seed 不匹配!
  ...
];
// API 调用: GET /configs/group/company_info → 空数组
```

此外前端 select 类型配置项的 options 渲染也有 bug——seed 存储为 `{ choices: [{label, value}] }` 但前端用 `Object.entries()` 遍历，导致下拉框无法正确渲染。

### 修复记录

- Seed `group_name` 全部对齐前端 tab key
- 补充 `print_templates` 和 `label_settings` 两个分组的 seed 数据
- 新增 migration `026` 更新数据库中已有数据的 group_name
- 重写配置页面，增加 Table + Drawer CRUD 能力
- 修复 select 类型从 `options.choices` 读取选项

### 预防

1. **规则**: 前后端共享的枚举值/常量必须定义在 `packages/shared` 中，禁止各自硬编码
2. **规则**: Seed 数据的分组名、枚举值等 key 必须与前端使用完全一致的字符串
3. **检测**: 在 seed 脚本中添加校验，确认所有 group_name 与前端 CONFIG_GROUPS 有对应关系
4. **测试**: 运行 seed 后立即调用 API 验证每个分组都能返回数据
