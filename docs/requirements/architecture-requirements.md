# WE-ERP 技术架构需求规格书

> 珠宝行业 ERP 系统重构 | 基线版本 1.0 | 2026-05-25

---

## 目录

1. [架构目标与原则](#1-架构目标与原则)
2. [系统架构设计](#2-系统架构设计)
3. [核心技术方案](#3-核心技术方案)
4. [数据模型设计](#4-数据模型设计)
5. [API 接口设计](#5-api-接口设计)
6. [可扩展性设计](#6-可扩展性设计)
7. [部署架构](#7-部署架构)
8. [技术风险与缓解](#8-技术风险与缓解)

---

## 1. 架构目标与原则

### 1.1 系统质量属性要求

| 质量属性 | 目标指标 | 实现策略 |
|---------|---------|---------|
| **性能** | API 平均响应 < 200ms，P99 < 1s；首页仪表盘 < 2s 加载 | Redis 缓存热点数据；PostgreSQL 索引优化；前端代码分割 + 懒加载 |
| **可用性** | 99.5% 月可用性（允许每月约 3.6h 维护窗口） | Docker 容器自动重启；数据库每日备份；健康检查端点 |
| **安全性** | OWASP Top 10 全覆盖；审计日志不可篡改 | JWT + HTTPS 全链路加密；RBAC 细粒度权限；参数化查询防注入 |
| **可扩展性** | 支持模块热注册；单表千万级数据无性能劣化 | 插件化模块架构；PostgreSQL 分区表预留；UUID 主键便于水平扩展 |
| **可维护性** | 新增业务模块 1-2 天可完成脚手架 | 统一代码规范（ESLint + Prettier）；模块脚手架 CLI；完整类型定义 |
| **可观测性** | 全链路请求追踪；关键业务指标可视化 | 结构化日志（JSON）；请求 ID 透传；业务指标埋点 |

### 1.2 架构设计原则

| 原则 | 说明 | 应用场景 |
|------|------|---------|
| **单体优先** | Phase 1 采用模块化单体，模块间通过接口通信，不做微服务拆分 | 降低初期运维复杂度，保持部署简单 |
| **领域驱动** | 按业务域划分模块边界（采购域、库存域、销售域、财务域） | 模块间通过 DTO 通信，禁止跨模块直接操作数据库 |
| **渐进式演进** | 架构设计预留扩展点，但不提前实现 | 物料类型抽象、插件注册机制预留接口但 MVP 只实现成品 |
| **配置优于编码** | 业务规则尽量配置化而非硬编码 | 编号规则、审批流程、价格计算公式均可配置 |
| **审计先行** | 所有写操作必须记录审计日志 | 守卫层统一拦截，无需业务代码手动记录 |
| **移动优先的响应式** | 核心流程（销售开单、入库、盘点）优先移动端交互设计 | 表单策略：<=6 字段单列、7-15 分组卡片、>15 分步向导 |

### 1.3 技术选型理由

| 层级 | 选型 | 核心理由 | 备选方案 |
|------|------|---------|---------|
| **前端框架** | React 18 + TypeScript | 生态最大、企业级组件库丰富、类型安全减少运行时错误 | Vue 3（团队偏好时） |
| **UI 组件库** | Ant Design Pro 6 | ProTable/ProForm 开箱即用，表格/表单场景与 ERP 高度匹配，珠宝行业友好 | Element Plus（仅限 Vue） |
| **后端框架** | NestJS 10 + TypeScript | 模块化架构天然匹配 ERP 分域；装饰器元编程简化守卫/拦截器；前后端统一语言 | Express + 自建分层 |
| **数据库** | PostgreSQL 16 | JSONB 存储灵活属性（客户画像扩展字段）；全文搜索支持库存检索；CTE 支持树形分类查询；成熟的事务和并发控制 | MySQL 8（缺少 JSONB 索引和高级全文搜索） |
| **缓存** | Redis 7 | 会话管理 + 热点数据缓存 + BullMQ 任务队列共用一个中间件 | 无合理替代 |
| **文件存储** | MinIO（开发/自部署）/ 阿里云 OSS（生产） | S3 兼容 API，开发环境零成本，生产环境无需运维 | 纯 OSS（需网络连通） |
| **消息队列** | BullMQ（Redis-based） | 轻量级、基于 Redis 无需额外中间件、支持定时任务和重试 | RabbitMQ（过重，Phase 1 不需要） |
| **容器化** | Docker Compose | 开发/测试/生产环境一致性；单机部署足够满足当前规模 | K8s（Phase 1 无需，过度设计） |

---

## 2. 系统架构设计

### 2.1 整体架构分层

```
┌──────────────────────────────────────────────────────────────┐
│                        客户端层 (Client)                      │
│  ┌─────────────┐  ┌──────────────┐  ┌──────────────────┐    │
│  │  Web SPA    │  │  Mobile H5   │  │  WeChat MiniApp  │    │
│  │  React 18   │  │  React 18    │  │  Taro 3          │    │
│  │  AntD Pro   │  │  Antd Mobile │  │  WeUI            │    │
│  └──────┬──────┘  └──────┬───────┘  └────────┬─────────┘    │
│         └────────────────┼───────────────────┘              │
└──────────────────────────┼──────────────────────────────────┘
                           │ HTTPS
┌──────────────────────────┼──────────────────────────────────┐
│                        网关层 (Gateway)                       │
│  ┌───────────────────────┴───────────────────────────────┐  │
│  │  Nginx 1.24                                           │  │
│  │  - SSL 终结 / HTTP2 / Gzip                            │  │
│  │  - 静态资源托管 (React 构建产物)                         │  │
│  │  - /api/* 反向代理至 NestJS                            │  │
│  │  - 限流 (limit_req)                                   │  │
│  └───────────────────────┬───────────────────────────────┘  │
└──────────────────────────┼──────────────────────────────────┘
                           │
┌──────────────────────────┼──────────────────────────────────┐
│                     应用层 (Application)                     │
│  ┌───────────────────────┴───────────────────────────────┐  │
│  │  NestJS API Server (单体模块化)                         │  │
│  │                                                       │  │
│  │  ┌─────────┬─────────┬─────────┬─────────┬─────────┐ │  │
│  │  │  auth   │ system  │  base   │purchase │  sale   │ │  │
│  │  └─────────┴─────────┴─────────┴─────────┴─────────┘ │  │
│  │  ┌─────────┬─────────┬─────────┬─────────┐           │  │
│  │  │inventory│ finance │ report  │ upload  │           │  │
│  │  └─────────┴─────────┴─────────┴─────────┘           │  │
│  │                                                       │  │
│  │  中间件栈:                                             │  │
│  │  Logger → Cors → RateLimit → JwtAuth → RolesGuard    │  │
│  │  → TransformInterceptor → ExceptionFilter            │  │
│  └───────────────────────┬───────────────────────────────┘  │
└──────────────────────────┼──────────────────────────────────┘
                           │
┌──────────────────────────┼──────────────────────────────────┐
│                      数据层 (Data)                            │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐      │
│  │  PostgreSQL  │  │    Redis     │  │  MinIO/OSS   │      │
│  │  16          │  │    7         │  │  S3-compatible│      │
│  │              │  │              │  │              │      │
│  │ - 业务数据   │  │ - Token 黑名单│  │ - 饰品图片    │      │
│  │ - 审计日志   │  │ - 配置缓存    │  │ - 标签文件    │      │
│  │ - 全文搜索   │  │ - BullMQ 队列 │  │ - 导入文件    │      │
│  └──────────────┘  └──────────────┘  └──────────────┘      │
└──────────────────────────────────────────────────────────────┘
```

### 2.2 前端架构

#### 2.2.1 目录结构

```
web/
├── public/                          # 静态资源
│   ├── favicon.ico
│   └── locales/                     # 国际化资源（预留）
│       └── zh-CN/
├── src/
│   ├── main.tsx                     # 入口
│   ├── App.tsx                      # 根组件 + 路由挂载
│   ├── access.ts                    # 权限定义（对接后端 RBAC）
│   │
│   ├── layouts/                     # 布局
│   │   ├── BasicLayout/             # 主布局（侧边栏 + 顶栏 + 内容）
│   │   │   ├── index.tsx
│   │   │   ├── Sidebar.tsx          # 动态菜单（根据权限渲染）
│   │   │   └── Header.tsx           # 顶栏（搜索 + 通知 + 用户）
│   │   └── BlankLayout/             # 空白布局（登录页）
│   │
│   ├── pages/                       # 页面组件（按业务域分目录）
│   │   ├── dashboard/               # 工作台/仪表盘
│   │   │   ├── index.tsx
│   │   │   ├── components/
│   │   │   │   ├── SalesOverview.tsx
│   │   │   │   ├── StockAlert.tsx
│   │   │   │   └── TodoList.tsx
│   │   ├── system/                  # 系统管理
│   │   │   ├── roles/
│   │   │   ├── permissions/
│   │   │   ├── users/
│   │   │   └── audit-logs/
│   │   ├── base/                    # 基础设置
│   │   │   ├── categories/
│   │   │   ├── styles/
│   │   │   ├── vendors/
│   │   │   ├── configs/
│   │   │   ├── labels/
│   │   │   └── uploads/
│   │   ├── purchase/                # 采购管理
│   │   │   ├── purchase-orders/
│   │   │   └── inbound-orders/
│   │   ├── sale/                    # 销售管理
│   │   │   ├── sales/
│   │   │   ├── outbound-orders/
│   │   │   ├── lend-returns/
│   │   │   ├── modifications/
│   │   │   └── disposes/
│   │   ├── inventory/               # 库存管理
│   │   │   ├── materials/
│   │   │   ├── stock-details/
│   │   │   └── stock-checks/
│   │   ├── finance/                 # 财务管理
│   │   │   ├── charges/
│   │   │   ├── receivables/
│   │   │   ├── payables/
│   │   │   └── transactions/
│   │   ├── report/                  # 统计报表
│   │   │   ├── sales-detail/
│   │   │   ├── stock-report/
│   │   │   └── finance-report/
│   │   └── wechat/                  # 微信生态（Phase 3）
│   │       ├── exchanges/
│   │       ├── policies/
│   │       └── mobile-binds/
│   │
│   ├── components/                  # 全局公共组件
│   │   ├── BarcodeScanner/          # 条码扫描组件
│   │   │   ├── index.tsx            # 桌面版（监听扫码枪键盘事件）
│   │   │   └── MobileScanner.tsx    # 移动版（调用摄像头）
│   │   ├── CategoryTree/            # 分类树选择器
│   │   ├── VendorSelect/            # 客商搜索选择器
│   │   ├── MaterialSelect/          # 饰品搜索选择器（支持扫码/编码/名称）
│   │   ├── MoneyInput/              # 金额输入组件（多币种 + 汇率换算）
│   │   ├── WeightInput/             # 重量输入组件（支持克拉/克切换）
│   │   ├── ImageUploader/           # 图片上传组件（拖拽 + 预览 + 批量）
│   │   ├── PrintPreview/            # 打印预览组件
│   │   └── StatusTag/               # 状态标签组件（统一状态颜色映射）
│   │
│   ├── hooks/                       # 自定义 Hooks
│   │   ├── useAuth.ts               # 认证状态
│   │   ├── usePermission.ts         # 权限判断
│   │   ├── useBarcode.ts            # 条码扫描
│   │   └── usePagination.ts         # 分页封装
│   │
│   ├── services/                    # API 请求层
│   │   ├── request.ts               # Axios 实例（拦截器 + Token 注入）
│   │   ├── auth.ts
│   │   ├── system.ts
│   │   ├── base.ts
│   │   ├── purchase.ts
│   │   ├── sale.ts
│   │   ├── inventory.ts
│   │   └── finance.ts
│   │
│   ├── stores/                      # 全局状态
│   │   ├── useUserStore.ts          # 当前用户 + 权限 + Token
│   │   └── useAppStore.ts           # 全局应用状态（侧边栏折叠等）
│   │
│   ├── utils/                       # 工具函数
│   │   ├── constants.ts             # 业务常量（状态枚举、分类映射）
│   │   ├── format.ts                # 格式化（日期、金额、重量）
│   │   └── barcode.ts               # 条码解析
│   │
│   └── types/                       # TypeScript 类型定义
│       ├── api.d.ts                 # API 响应类型
│       ├── entities.d.ts            # 实体类型（User, Material, Order 等）
│       └── enums.d.ts               # 枚举类型（状态、类型）
│
├── config/                          # 构建配置
│   ├── proxy.ts                     # 开发代理
│   └── routes.ts                    # 路由配置（对接菜单权限）
├── package.json
├── tsconfig.json
└── .eslintrc.js
```

#### 2.2.2 路由设计

```
路由结构（按 Phase 递增）:

/                          → 重定向到 /dashboard
/login                     → 登录页（BlankLayout）

--- Phase 1 (MVP) ---

/dashboard                 → 工作台（仪表盘 + 待办）

/system                    → 系统管理
/system/roles              → 角色管理
/system/permissions        → 权限管理
/system/users              → 用户管理
/system/audit-logs         → 审计日志

/base                      → 基础设置
/base/categories           → 分类维护
/base/styles               → 款式维护
/base/vendors              → 客商维护
/base/configs              → 配置管理

/purchase                  → 采购管理
/purchase/orders           → 采购单列表
/purchase/orders/create    → 新建采购单
/purchase/orders/:id       → 采购单详情
/purchase/inbound          → 入库单列表
/purchase/inbound/create   → 新建入库单（分步表单）
/purchase/inbound/:id      → 入库单详情

/sale                      → 销售管理
/sale/orders               → 销售单列表
/sale/orders/create        → 新建销售单（扫码开单）
/sale/orders/:id           → 销售单详情

/inventory                 → 库存管理
/inventory/materials       → 库存维护（饰品列表）
/inventory/materials/:id   → 饰品详情
/inventory/details         → 库存明细报表

--- Phase 2 ---

/inventory/checks          → 盘点单
/inventory/checks/create   → 创建盘点单

/sale/outbound             → 事务发料单
/sale/lend-returns         → 借出归还单
/sale/requirements         → 客户需求单
/sale/modifications        → 饰品改款单
/sale/disposes             → 处置单

/finance                   → 财务管理
/finance/charges           → 费用管理（输入/审核/查询）
/finance/receivables       → 应收管理
/finance/payables          → 应付管理
/finance/transactions      → 收付列表

/report                    → 统计报表
/report/sales-detail       → 销售明细报表
/report/stock              → 库存报表
/report/finance            → 财务报表

/base/labels               → 标签管理
/base/uploads              → 图片管理

--- Phase 3 ---

/wechat                    → 微信生态
/wechat/exchanges          → 兑换管理
/wechat/policies           → 电子保单
/wechat/mobile-binds       → 手机绑定

/report/advanced           → 高级分析
```

#### 2.2.3 状态管理方案

采用 **Zustand**（轻量状态管理） + **React Query / TanStack Query**（服务端状态管理）的混合方案。

```
状态分层:

1. 客户端 UI 状态 → Zustand
   - useUserStore: currentUser, permissions, tokens
   - useAppStore: sidebarCollapsed, theme, locale

2. 服务端数据状态 → TanStack Query
   - 所有 API 请求通过 useQuery / useMutation 管理
   - 自动缓存、后台刷新、乐观更新
   - 无需手动管理 loading / error / data

3. 表单临时状态 → Ant Design Form 内置管理
   - 不提取到全局
   - 复杂表单（入库单32字段）使用 Form.List + Form.Provider

不使用 Redux 的理由:
   - ERP 场景以 CRUD 为主，服务端状态占比 > 80%
   - TanStack Query 天然处理缓存和同步，避免手写 reducer
   - 团队认知负担更小
```

#### 2.2.4 组件设计规范

```
组件分层原则:

1. 页面组件 (pages/)     — 路由级，负责数据获取和布局组合
2. 区块组件 (blocks/)    — 页面内功能区块（如搜索栏 + 表格 + 弹窗表单）
3. 业务组件 (components/)— 跨页面复用的业务组件（BarcodeScanner, VendorSelect）
4. 通用组件 (antd)       — 直接使用 Ant Design 组件，不二次封装

命名规范:
- 页面文件: index.tsx（路由入口）
- 组件文件: PascalCase.tsx（如 BarcodeScanner.tsx）
- Hook 文件: camelCase.ts（如 usePermission.ts）
- 类型文件: *.d.ts（如 entities.d.ts）

ProTable 使用规范:
- 所有列表页统一使用 ProTable
- 列定义使用 valueEnum 映射状态/类型
- 搜索表单使用 ProTable 自带的 search 配置
- 工具栏操作按钮放在 toolBarRender 中

ProForm 使用规范:
- <=6 字段: ProForm 直接渲染
- 7-15 字段: ProForm + ProFormGroup 分组
- >15 字段: StepsForm 分步（入库单、客商维护）
- 所有表单字段必须配置 rules 校验
```

### 2.3 后端架构

#### 2.3.1 模块划分

```
server/src/
├── main.ts                           # 应用入口（NestFactory.create）
├── app.module.ts                     # 根模块（导入所有业务模块）
│
├── modules/                          # 业务模块
│   ├── auth/                         # 认证授权模块
│   │   ├── auth.module.ts
│   │   ├── auth.controller.ts        # POST /auth/login, /refresh, /logout
│   │   ├── auth.service.ts           # Token 生成/验证/刷新
│   │   ├── jwt.strategy.ts           # Passport JWT 策略
│   │   └── dto/
│   │       ├── login.dto.ts
│   │       └── token.dto.ts
│   │
│   ├── system/                       # 系统管理模块
│   │   ├── system.module.ts
│   │   ├── roles/
│   │   │   ├── roles.controller.ts
│   │   │   ├── roles.service.ts
│   │   │   ├── roles.entity.ts       # TypeORM Entity
│   │   │   └── dto/
│   │   ├── permissions/
│   │   │   ├── permissions.controller.ts
│   │   │   ├── permissions.service.ts
│   │   │   ├── permissions.entity.ts
│   │   │   └── dto/
│   │   ├── users/
│   │   │   ├── users.controller.ts
│   │   │   ├── users.service.ts
│   │   │   ├── users.entity.ts
│   │   │   └── dto/
│   │   ├── orgs/
│   │   │   └── ...
│   │   └── audit-logs/
│   │       ├── audit-logs.controller.ts
│   │       ├── audit-logs.service.ts
│   │       └── audit-logs.entity.ts
│   │
│   ├── base/                         # 基础设置模块
│   │   ├── base.module.ts
│   │   ├── categories/
│   │   ├── styles/
│   │   ├── vendors/
│   │   ├── configs/
│   │   ├── labels/
│   │   └── warehouses/
│   │
│   ├── purchase/                     # 采购管理模块
│   │   ├── purchase.module.ts
│   │   ├── purchase-orders/
│   │   │   ├── purchase-orders.controller.ts
│   │   │   ├── purchase-orders.service.ts
│   │   │   ├── purchase-orders.entity.ts
│   │   │   └── dto/
│   │   └── inbound-orders/
│   │       ├── inbound-orders.controller.ts
│   │       ├── inbound-orders.service.ts
│   │       ├── inbound-orders.entity.ts
│   │       ├── inbound-order-items.entity.ts
│   │       └── dto/
│   │
│   ├── sale/                         # 销售管理模块
│   │   ├── sale.module.ts
│   │   ├── sales/
│   │   ├── outbound-orders/
│   │   ├── lend-returns/
│   │   ├── modifications/
│   │   └── disposes/
│   │
│   ├── inventory/                    # 库存管理模块
│   │   ├── inventory.module.ts
│   │   ├── materials/
│   │   │   ├── materials.controller.ts
│   │   │   ├── materials.service.ts
│   │   │   ├── materials.entity.ts   # 核心实体
│   │   │   └── dto/
│   │   ├── stock-checks/
│   │   └── stock-logs/
│   │       └── stock-logs.entity.ts  # 库存流水
│   │
│   ├── finance/                      # 财务管理模块
│   │   ├── finance.module.ts
│   │   ├── charges/
│   │   ├── receivables/
│   │   ├── payables/
│   │   └── transactions/
│   │
│   ├── report/                       # 统计报表模块
│   │   ├── report.module.ts
│   │   └── reports.controller.ts     # 各报表端点
│   │
│   ├── upload/                       # 文件上传模块
│   │   ├── upload.module.ts
│   │   ├── upload.controller.ts
│   │   └── upload.service.ts         # MinIO/OSS 操作
│   │
│   └── wechat/                       # 微信生态模块（Phase 3）
│       ├── wechat.module.ts
│       ├── exchanges/
│       ├── policies/
│       └── mobile-binds/
│
├── common/                           # 公共层
│   ├── guards/
│   │   ├── jwt-auth.guard.ts         # JWT 认证守卫
│   │   ├── roles.guard.ts            # RBAC 角色守卫
│   │   └── permission.decorator.ts   # @RequirePermission 装饰器
│   ├── filters/
│   │   └── http-exception.filter.ts  # 统一异常过滤器
│   ├── interceptors/
│   │   ├── transform.interceptor.ts  # 统一响应格式 { code, data, message }
│   │   └── logging.interceptor.ts    # 请求日志
│   ├── decorators/
│   │   ├── current-user.decorator.ts # @CurrentUser() 获取当前用户
│   │   └── audit-log.decorator.ts    # @AuditLog() 标记需审计的操作
│   ├── pipes/
│   │   └── validation.pipe.ts        # 全局 DTO 校验
│   ├── base/
│   │   ├── base.entity.ts            # 公共字段基类（id, created_at, updated_at...）
│   │   └── base.service.ts           # CRUD 基类
│   └── dto/
│       └── pagination.dto.ts         # 分页参数 DTO
│
└── config/                           # 配置管理
    ├── database.config.ts            # TypeORM 数据库配置
    ├── redis.config.ts               # Redis 连接配置
    ├── jwt.config.ts                 # JWT 密钥和过期时间
    ├── storage.config.ts             # MinIO/OSS 配置
    └── app.config.ts                 # 应用全局配置
```

#### 2.3.2 API 设计规范

```
RESTful API 规范:

基础路径: /api/v1
Content-Type: application/json
认证方式: Authorization: Bearer <access_token>

HTTP 方法语义:
  GET     → 查询资源（幂等，不修改数据）
  POST    → 创建资源
  PUT     → 全量更新资源
  PATCH   → 部分更新资源（状态变更等）
  DELETE  → 删除资源（软删除）

URL 命名:
  - 使用 kebab-case: /purchase-orders
  - 资源用名词复数: /materials
  - 嵌套资源最多两层: /sales/:id/items
  - 操作类用动词: /auth/login, /auth/refresh

查询参数:
  - 分页: ?page=1&pageSize=20
  - 排序: ?sortField=created_at&sortOrder=desc
  - 筛选: ?status=active&big_cate_id=1
  - 搜索: ?keyword=珍珠
  - 日期范围: ?startDate=2026-01-01&endDate=2026-12-31

统一响应格式:

成功响应:
{
  "code": 0,
  "message": "success",
  "data": { ... },
  "pagination": {            // 仅列表接口
    "page": 1,
    "pageSize": 20,
    "total": 100
  }
}

错误响应:
{
  "code": 40001,             // 业务错误码
  "message": "角色名称已存在",
  "details": [               // 可选，校验错误详情
    { "field": "role_name", "message": "不能为空" }
  ]
}

HTTP 状态码使用:
  200 OK          → 成功（GET、PUT、PATCH）
  201 Created     → 创建成功（POST）
  204 No Content  → 删除成功（DELETE）
  400 Bad Request → 参数校验失败
  401 Unauthorized → 未认证或 Token 过期
  403 Forbidden   → 无权限
  404 Not Found   → 资源不存在
  409 Conflict    → 业务冲突（如重复创建）
  422 Unprocessable → 业务规则校验失败
  500 Internal Error → 服务器内部错误

业务错误码分段:
  10xxx → 认证相关（10001 用户名或密码错误, 10002 Token 已过期）
  20xxx → 系统管理（20001 角色已存在）
  30xxx → 基础设置（30001 分类已被引用无法删除）
  40xxx → 采购管理（40001 采购单已关闭无法修改）
  50xxx → 销售管理（50001 库存不足无法销售）
  60xxx → 库存管理（60001 盘点进行中无法出入库）
  70xxx → 财务管理（70001 应收金额不匹配）
```

#### 2.3.3 中间件/守卫/拦截器设计

```
请求处理管线（按执行顺序）:

1. LoggerMiddleware
   - 记录请求方法、路径、耗时
   - 生成 request_id 并注入到请求上下文

2. CorsMiddleware（NestJS 内置）
   - 允许前端开发域名
   - 生产环境限定 Origin

3. RateLimitGuard
   - 基于 IP 的全局限流（60 次/分钟）
   - 登录接口单独限流（5 次/分钟，防止暴力破解）

4. JwtAuthGuard（全局启用，@Public() 装饰器排除）
   - 从 Authorization header 提取 Token
   - 验证 Token 有效性
   - 检查 Token 黑名单（Redis SET）
   - 将 decoded payload 注入 request.user

5. RolesGuard
   - 读取 @RequirePermission('sale:create') 装饰器
   - 从 request.user.permissions 中匹配
   - 无权限直接返回 403

6. ValidationPipe（全局）
   - 基于 class-validator 自动校验 DTO
   - 支持嵌套对象校验
   - 自动类型转换（string → number, string → Date）

7. TransformInterceptor
   - 将返回值包装为 { code: 0, data: ..., message: 'success' }
   - 分页查询自动附加 pagination 字段

8. ExceptionFilter（全局兜底）
   - 捕获所有未处理异常
   - 业务异常（BusinessException）使用其自带错误码和消息
   - TypeORM 异常转换为友好提示（唯一约束冲突 → "名称已存在"）
   - 未知异常记录日志，返回 500，不暴露堆栈

9. AuditLogInterceptor（标记了 @AuditLog() 的路由）
   - 操作完成后，异步写入 audit_logs 表
   - 记录: 操作人、操作类型、目标实体、变更前/后数据
```

#### 2.3.4 错误处理策略

```typescript
// 自定义业务异常基类
class BusinessException extends Error {
  constructor(
    public code: number,        // 业务错误码（如 50001）
    message: string,            // 用户可见消息
    public details?: any        // 可选附加信息
  ) {
    super(message);
  }
}

// 使用示例
if (material.status !== MaterialStatus.IN_STOCK) {
  throw new BusinessException(50001, '该饰品不在库，无法销售');
}

// 全局异常过滤器处理链
ExceptionFilter:
  BusinessException → 直接映射为 { code, message, details }
  QueryFailedError → 识别唯一约束、外键约束，返回友好消息
  ValidationError  → 提取字段校验错误，返回 details 数组
  UnauthorizedError → 401 + "登录已过期，请重新登录"
  其他 Error       → 500 + "服务器内部错误"（生产环境不暴露详情）
```

### 2.4 数据库设计原则

#### 2.4.1 PostgreSQL 16 选型理由

| 需求场景 | PostgreSQL 能力 | MySQL 对比 |
|---------|----------------|------------|
| 客户画像扩展字段（手寸、耳距等） | JSONB + GIN 索引，灵活存储和查询 | JSON 类型无原生索引支持 |
| 分类树查询（大类/小类二级树） | CTE 递归查询高效 | CTE 支持但性能较差 |
| 库存多维度搜索 | 全文搜索（tsvector + tsquery） | FULLTEXT 仅限 MyISAM/InnoDB 有限支持 |
| 库存盘点复杂聚合 | Window Functions 成熟 | 8.0 才完善 |
| 并发库存扣减 | 行级锁 + Advisory Lock 精确控制 | 行级锁但死锁检测不如 PG |
| UUID 原生支持 | uuid-ossp 扩展，索引友好 | 需手动处理，索引效率低 |

#### 2.4.2 命名规范

```
表名: snake_case 复数形式 (users, purchase_orders, audit_logs)
字段名: snake_case (created_at, vendor_name, big_cate_id)
主键: id (UUID)
外键: {关联表单数}_id (vendor_id, pur_order_id)
时间字段: {动作}_at (created_at, updated_at, deleted_at)
状态字段: status (enum 类型)
金额字段: {含义}_amount / {含义}_price (decimal)
重量字段: {含义}_weight (decimal)
布尔字段: is_{描述} (is_active, is_system)
索引: idx_{表名}_{字段名} (idx_materials_mater_code)
唯一约束: uk_{表名}_{字段名}
```

#### 2.4.3 软删除策略

```
策略: 所有业务表启用软删除

实现方式:
  - 每个表包含 deleted_at 字段 (timestamptz, nullable)
  - deleted_at IS NULL 表示有效记录
  - deleted_at 不为空表示已删除

TypeORM 配置:
  @Entity()
  @DeleteDateColumn()
  class Material { ... }

查询行为:
  - TypeORM 自动过滤 deleted_at IS NOT NULL 的记录
  - 需要查询包含已删除记录时使用 withDeleted()
  - 关联查询（JOIN）自动排除已删除记录

不可软删除的表（纯追加）:
  - audit_logs: 审计日志只能追加，不可删除
  - stock_logs: 库存流水只能追加，不可删除
  - transactions: 收付流水只能追加，不可删除
```

#### 2.4.4 UUID vs 自增 ID

```
决策: 主键使用 UUID v7（时间排序型 UUID）

理由:
  1. 分布式友好 — 多节点生成不冲突（为未来微服务拆分预留）
  2. 安全性 — 无法通过 ID 推断数据量或遍历
  3. 前端可用 — 创建前即可生成 ID，支持乐观更新
  4. UUID v7 特性 — 前48位为毫秒时间戳，天然按时间排序，B-tree 索引友好

PostgreSQL 实现:
  CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
  id UUID PRIMARY KEY DEFAULT uuid_generate_v7()

适用例外:
  - 审计日志表使用 BIGSERIAL 自增（纯追加、无需分布式、索引更紧凑）
  - 库存流水表使用 BIGSERIAL 自增（高吞吐写入场景）
```

---

## 3. 核心技术方案

### 3.1 认证授权方案（JWT + RBAC）

#### 3.1.1 Token 策略

```
双 Token 机制:

Access Token:
  - 有效期: 15 分钟
  - 存储: 前端内存（Zustand store），不存 localStorage（防 XSS）
  - 携带: 每次请求 Authorization: Bearer <token>
  - 内容: { sub: userId, username, orgId, roleId, permissions: [...], iat, exp }
  - 算法: RS256（非对称加密，公钥可分发）

Refresh Token:
  - 有效期: 7 天
  - 存储: 前端 httpOnly Cookie（防 XSS） + 后端 Redis（可撤销）
  - 携带: 仅在 /auth/refresh 请求时发送
  - 内容: { sub: userId, tokenId: uuid, iat, exp }

Token 刷新流程:
  1. 前端 Axios 拦截器检测 401 响应
  2. 使用 Refresh Token 调用 /auth/refresh
  3. 后端验证 Refresh Token:
     - 检查签名和过期时间
     - 检查 Redis 中 tokenId 是否存在（未被撤销）
  4. 签发新 Access Token + 新 Refresh Token
  5. 旧 Refresh Token 写入 Redis 黑名单（TTL = 原过期时间 - 当前时间）
  6. 前端更新 Token 存储，重试原请求

Token 撤销（登出）:
  - /auth/logout 将当前 Refresh Token 的 tokenId 加入 Redis 黑名单
  - Access Token 自然过期（最多 15 分钟窗口）

安全增强:
  - 登录失败 5 次锁定账户 30 分钟（Redis 计数）
  - 密码使用 bcrypt 哈希（salt rounds = 12）
  - 同一用户最多 5 个活跃 Refresh Token（FIFO 淘汰最旧的）
```

#### 3.1.2 权限模型

```
RBAC 三层权限:

用户 (User)
  │
  │ N:N
  ▼
角色 (Role) ─── 如: 系统管理员、采购管理员、销售顾问
  │
  │ N:N
  ▼
权限 (Permission)

权限类型:
  1. 菜单权限 — 控制侧边栏菜单项是否可见
     格式: "menu:purchase" / "menu:sale"

  2. 操作权限 — 控制按钮级操作是否可用
     格式: "{module}:{action}"
     例: "sale:create" / "sale:approve" / "inventory:export"
     前端使用: <AuthButton permission="sale:create">新建销售单</AuthButton>

  3. 数据权限 — 控制数据可见范围
     字段: role.data_scope
     枚举:
       - ALL: 全部数据
       - ORG: 本组织数据
       - SELF: 仅本人创建的数据
       - SELF_AND_SUB: 本人及下属数据
     实现: 在 Service 层根据 data_scope 注入 WHERE 条件

权限缓存策略:
  - 用户登录时，查询所有权限存入 Access Token 的 permissions 数组
  - 角色/权限变更时，将该角色下所有用户的 Refresh Token 加入黑名单
  - 用户下次操作时自动触发 Token 刷新，获取最新权限

特殊权限 — 成本查看:
  - 角色 role.view_cost 字段控制是否可查看成本价
  - 前端根据此字段决定是否展示成本价列和字段
  - 后端 API 根据 view_cost 决定是否返回 cost_price 字段
```

### 3.2 文件存储方案

```
双模式存储:

开发/测试环境: MinIO
  - Docker Compose 内置
  - S3 兼容 API，开发零成本
  - 配置: endpoint=localhost:9000, accessKey=minioadmin

生产环境: 阿里云 OSS
  - 无需运维，按用量付费
  - CDN 加速图片访问
  - 配置: region=oss-cn-shenzhen, bucket=we-erp

存储抽象层:
  - UploadService 封装 S3 兼容接口
  - 通过环境变量切换 MinIO / OSS
  - 业务代码无需感知底层存储

文件类型规划:
  /materials/{id}/          → 饰品图片（最多 20 张）
  /labels/templates/        → 标签模板文件
  /imports/                 → 数据导入文件
  /exports/                 → 报表导出文件
  /avatars/                 → 用户头像

文件关联:
  files 表存储文件元信息
  file_relations 表建立文件与业务实体的多态关联
  支持一对多（一个饰品多张图片）和多对多

图片处理:
  - 上传时自动生成缩略图（200x200）
  - 支持 WebP 格式转换（减小体积）
  - 单文件大小限制: 10MB
  - 支持格式: JPG, PNG, WebP, HEIC
```

### 3.3 缓存方案

```
Redis 使用场景:

1. Token 管理
   - Key: token:blacklist:{tokenId}
   - TTL: Token 剩余有效期
   - 数据类型: String

2. 登录失败计数
   - Key: login:fail:{username}
   - TTL: 30 分钟
   - 数据类型: String (计数器)

3. 配置缓存
   - Key: config:{configKey}
   - TTL: 1 小时（配置变更时主动失效）
   - 数据类型: String (JSON 序列化)

4. 权限缓存
   - Key: permissions:user:{userId}
   - TTL: 与 Access Token 同步
   - 数据类型: String (JSON 数组)

5. 分类树缓存
   - Key: categories:tree
   - TTL: 30 分钟（分类变更时主动失效）
   - 数据类型: String (JSON 序列化)

缓存策略:
  - 读取: 先查 Redis → 未命中查 DB → 写回 Redis
  - 写入: 先写 DB → 删除/更新 Redis
  - 禁止使用 Redis 做持久存储（仅做加速层）

BullMQ 任务队列:
  - 报表生成（大数据量导出为异步任务）
  - 标签批量打印
  - 数据导入处理
  - 消息通知推送

  队列配置:
    - default: 并发 5，单任务超时 60s
    - report: 并发 2，单任务超时 300s
    - import: 并发 1，单任务超时 600s
```

### 3.4 搜索方案

```
库存/饰品搜索需求分析:
  - 按编码精确查找（扫码场景）
  - 按名称模糊搜索
  - 按分类/款式/库位/状态等多条件筛选
  - 按证书号精确查找

Phase 1 方案 — PostgreSQL 原生能力:
  1. 编码/条码精确查找:
     - B-tree 索引: CREATE INDEX idx_materials_mater_code ON materials(mater_code)
     - 唯一约束: CREATE UNIQUE INDEX uk_materials_barcode ON materials(barcode)

  2. 名称模糊搜索:
     - PostgreSQL trigram 索引 (pg_trgm 扩展):
       CREATE EXTENSION pg_trgm;
       CREATE INDEX idx_materials_name_trgm ON materials USING gin (name gin_trgm_ops);
     - 支持 LIKE '%关键词%' 高效查询

  3. 多条件组合筛选:
     - WHERE + AND 组合查询
     - 复合索引按选择性排列:
       CREATE INDEX idx_materials_status_cate ON materials(status, big_cate_id, small_cate_id);

  4. 全文搜索（Phase 2 增强）:
     - tsvector + tsquery 实现中文全文搜索
     - 使用 zhparser 或 jieba 分词插件
     - 搜索权重: 编码(A) > 名称(B) > 备注(C)

Phase 3 升级路径:
  - 如果数据量超过百万级且搜索延迟 > 500ms
  - 引入 Elasticsearch 做搜索专层
  - 通过 BullMQ 同步数据变更到 ES
```

---

## 4. 数据模型设计

### 4.1 通用字段约定

```
所有表包含以下公共字段（base.entity.ts 基类）:

id              UUID          PRIMARY KEY DEFAULT uuid_generate_v7()
created_at      TIMESTAMPTZ   NOT NULL DEFAULT NOW()
updated_at      TIMESTAMPTZ   NOT NULL DEFAULT NOW()
created_by      UUID          REFERENCES users(id) -- 创建人
updated_by      UUID          REFERENCES users(id) -- 最后修改人
deleted_at      TIMESTAMPTZ   NULL                 -- 软删除标记

审计日志表、库存流水表不包含 deleted_at（不可删除），使用 BIGSERIAL 自增主键。
```

### 4.2 用户/角色/权限相关

#### users — 用户表

| 字段 | 类型 | 约束 | 说明 |
|------|------|------|------|
| id | UUID | PK | 主键 |
| username | VARCHAR(50) | UNIQUE, NOT NULL | 登录名 |
| password_hash | VARCHAR(200) | NOT NULL | bcrypt 哈希密码 |
| real_name | VARCHAR(50) | NOT NULL | 真实姓名 |
| phone | VARCHAR(20) | | 手机号 |
| email | VARCHAR(100) | | 邮箱 |
| avatar_url | VARCHAR(500) | | 头像路径 |
| org_id | UUID | FK orgs.id, NOT NULL | 所属组织 |
| status | SMALLINT | NOT NULL DEFAULT 1 | 1=启用 0=禁用 |
| last_login_at | TIMESTAMPTZ | | 最后登录时间 |
| last_login_ip | VARCHAR(50) | | 最后登录IP |
| password_changed_at | TIMESTAMPTZ | | 密码最后修改时间 |
| created_at | TIMESTAMPTZ | NOT NULL | 创建时间 |
| updated_at | TIMESTAMPTZ | NOT NULL | 更新时间 |
| created_by | UUID | | 创建人 |
| updated_by | UUID | | 修改人 |
| deleted_at | TIMESTAMPTZ | | 软删除 |

索引: `uk_users_username UNIQUE (username) WHERE deleted_at IS NULL`

#### roles — 角色表

| 字段 | 类型 | 约束 | 说明 |
|------|------|------|------|
| id | UUID | PK | 主键 |
| role_name | VARCHAR(50) | NOT NULL | 角色名称 |
| role_desc | VARCHAR(200) | | 角色说明 |
| data_scope | VARCHAR(20) | NOT NULL DEFAULT 'SELF' | 数据权限范围: ALL/ORG/SELF/SELF_AND_SUB |
| data_days | INT | DEFAULT 365 | 数据可见天数（0=不限） |
| view_cost | BOOLEAN | NOT NULL DEFAULT FALSE | 是否可查看成本价 |
| is_system | BOOLEAN | NOT NULL DEFAULT FALSE | 是否系统内置角色（不可删除） |
| sort_order | INT | DEFAULT 0 | 排序 |
| created_at | TIMESTAMPTZ | NOT NULL | |
| updated_at | TIMESTAMPTZ | NOT NULL | |
| created_by | UUID | | |
| updated_by | UUID | | |
| deleted_at | TIMESTAMPTZ | | |

索引: `uk_roles_name UNIQUE (role_name) WHERE deleted_at IS NULL`

#### permissions — 权限表

| 字段 | 类型 | 约束 | 说明 |
|------|------|------|------|
| id | UUID | PK | 主键 |
| permission_code | VARCHAR(100) | UNIQUE, NOT NULL | 权限编码 (如 sale:create) |
| permission_name | VARCHAR(100) | NOT NULL | 权限名称 (如 创建销售单) |
| permission_type | VARCHAR(20) | NOT NULL | 权限类型: menu / operation |
| module | VARCHAR(50) | NOT NULL | 所属模块 (sale, purchase, inventory...) |
| parent_id | UUID | FK permissions.id | 父权限（用于菜单树） |
| sort_order | INT | DEFAULT 0 | 排序 |
| is_system | BOOLEAN | NOT NULL DEFAULT TRUE | 系统内置，不可删除 |
| created_at | TIMESTAMPTZ | NOT NULL | |
| updated_at | TIMESTAMPTZ | NOT NULL | |

索引: `uk_permissions_code UNIQUE (permission_code)`

#### user_roles — 用户角色关联表

| 字段 | 类型 | 约束 | 说明 |
|------|------|------|------|
| id | UUID | PK | 主键 |
| user_id | UUID | FK users.id, NOT NULL | 用户 |
| role_id | UUID | FK roles.id, NOT NULL | 角色 |
| created_at | TIMESTAMPTZ | NOT NULL | |

索引: `uk_user_roles UNIQUE (user_id, role_id)`

#### role_permissions — 角色权限关联表

| 字段 | 类型 | 约束 | 说明 |
|------|------|------|------|
| id | UUID | PK | 主键 |
| role_id | UUID | FK roles.id, NOT NULL | 角色 |
| permission_id | UUID | FK permissions.id, NOT NULL | 权限 |
| created_at | TIMESTAMPTZ | NOT NULL | |

索引: `uk_role_permissions UNIQUE (role_id, permission_id)`

#### orgs — 组织表

| 字段 | 类型 | 约束 | 说明 |
|------|------|------|------|
| id | UUID | PK | 主键 |
| org_name | VARCHAR(100) | NOT NULL | 组织名称 |
| org_code | VARCHAR(50) | UNIQUE | 组织编码 |
| contact_name | VARCHAR(50) | | 联系人 |
| contact_phone | VARCHAR(20) | | 联系电话 |
| address | VARCHAR(200) | | 地址 |
| status | SMALLINT | NOT NULL DEFAULT 1 | 1=启用 0=禁用 |
| created_at | TIMESTAMPTZ | NOT NULL | |
| updated_at | TIMESTAMPTZ | NOT NULL | |
| deleted_at | TIMESTAMPTZ | | |

### 4.3 基础数据

#### categories — 分类表（大类/小类二级树）

| 字段 | 类型 | 约束 | 说明 |
|------|------|------|------|
| id | UUID | PK | 主键 |
| parent_id | UUID | FK categories.id, NULLABLE | 父分类（NULL = 大类） |
| cate_name | VARCHAR(50) | NOT NULL | 分类名称 |
| cate_code | VARCHAR(20) | UNIQUE, NOT NULL | 分类编码（如 ZZ=珍珠, ED=耳坠） |
| level | SMALLINT | NOT NULL | 层级: 1=大类 2=小类 |
| sort_order | INT | DEFAULT 0 | 排序 |
| is_active | BOOLEAN | NOT NULL DEFAULT TRUE | 是否启用 |
| created_at | TIMESTAMPTZ | NOT NULL | |
| updated_at | TIMESTAMPTZ | NOT NULL | |
| created_by | UUID | | |
| updated_by | UUID | | |
| deleted_at | TIMESTAMPTZ | | |

索引:
- `idx_categories_parent_id (parent_id)`
- `uk_categories_code UNIQUE (cate_code) WHERE deleted_at IS NULL`

初始数据: 16 个大类（珍珠、钻石、其它宝石、琥珀、翡翠、配件、足金、改款镶嵌、木制品、赠送、活动、时尚珠宝、大牌、卡梅奥、非洲翠、和田玉）

#### styles — 款式表

| 字段 | 类型 | 约束 | 说明 |
|------|------|------|------|
| id | UUID | PK | 主键 |
| big_cate_id | UUID | FK categories.id, NOT NULL | 大类 |
| small_cate_id | UUID | FK categories.id | 小类 |
| series | VARCHAR(50) | | 系列 |
| style_no | VARCHAR(50) | UNIQUE, NOT NULL | 款式款号 |
| style_name | VARCHAR(100) | NOT NULL | 款式名称 |
| quality_no | VARCHAR(50) | | 金属成色 |
| shape | VARCHAR(50) | | 款式形状 |
| www_url | VARCHAR(500) | | 链接 |
| remark | TEXT | | 备注 |
| created_at | TIMESTAMPTZ | NOT NULL | |
| updated_at | TIMESTAMPTZ | NOT NULL | |
| created_by | UUID | | |
| updated_by | UUID | | |
| deleted_at | TIMESTAMPTZ | | |

索引:
- `uk_styles_no UNIQUE (style_no) WHERE deleted_at IS NULL`
- `idx_styles_cate (big_cate_id, small_cate_id)`

#### vendors — 客商表（22+ 字段，核心表之一）

| 字段 | 类型 | 约束 | 说明 |
|------|------|------|------|
| id | UUID | PK | 主键 |
| vendor_no | VARCHAR(30) | UNIQUE, NOT NULL | 客商编号 |
| vendor_name | VARCHAR(100) | NOT NULL | 客商名称 |
| vendor_type | VARCHAR(20) | NOT NULL | 类型: supplier(供应商) / factory(工厂) / customer(客户) |
| vendor_category | VARCHAR(20) | | 分类: personal(个人) / peer(同行) / bni(BNI) / noble(贵人圈) / video(视频号) |
| points | DECIMAL(12,2) | DEFAULT 0 | 可用积分 |
| wx_nickname | VARCHAR(100) | | 微信昵称 |
| wx_id | VARCHAR(100) | | 微信号 |
| referrer_name | VARCHAR(50) | | 推荐人姓名 |
| bind_mobile | VARCHAR(20) | | 绑定手机 |
| mobile | VARCHAR(20) | | 手机 |
| address | VARCHAR(200) | | 地址 |
| birthday | DATE | | 生日 |
| service_user_id | UUID | FK users.id | 客服管理员 |
| remark | TEXT | | 备注 |
| body_data | JSONB | | 客户身体数据（见下方 JSON 结构） |
| ext_data | JSONB | | 扩展字段（预留） |
| created_at | TIMESTAMPTZ | NOT NULL | |
| updated_at | TIMESTAMPTZ | NOT NULL | |
| created_by | UUID | | |
| updated_by | UUID | | |
| deleted_at | TIMESTAMPTZ | | |

body_data JSONB 结构（珠宝行业特有字段）:
```json
{
  "ring_sizes": [
    { "size": "12", "hand": "left", "finger": "ring" },
    { "size": "13", "hand": "right", "finger": "middle" }
  ],
  "wrist_circumference": "16.5",
  "ear_hole_distance": "8",
  "ear_lobe_thickness": "4"
}
```

索引:
- `uk_vendors_no UNIQUE (vendor_no) WHERE deleted_at IS NULL`
- `idx_vendors_type (vendor_type)`
- `idx_vendors_mobile (mobile)`
- `idx_vendors_name_trgm ON vendors USING gin (vendor_name gin_trgm_ops)` -- 模糊搜索

#### configs — 系统配置表

| 字段 | 类型 | 约束 | 说明 |
|------|------|------|------|
| id | UUID | PK | 主键 |
| config_group | VARCHAR(50) | NOT NULL | 配置分组（inbound/sale/finance/customer/purchase/payment） |
| config_key | VARCHAR(100) | NOT NULL | 配置键 |
| config_value | TEXT | NOT NULL | 配置值 |
| value_type | VARCHAR(20) | NOT NULL DEFAULT 'string' | 值类型: string / number / boolean / json |
| description | VARCHAR(200) | | 配置说明 |
| sort_order | INT | DEFAULT 0 | 排序 |
| created_at | TIMESTAMPTZ | NOT NULL | |
| updated_at | TIMESTAMPTZ | NOT NULL | |

索引: `uk_configs UNIQUE (config_group, config_key)`

初始配置分组（对应老系统 6 个 Tab 页）:
- inbound: 入库配置（默认库位、编码规则等）
- sale: 销售配置（默认收款方式、折扣限制等）
- finance: 财务费用配置
- customer: 顾客配置
- purchase: 采购配置
- payment: 收支配置

#### warehouses — 仓库/库位表

| 字段 | 类型 | 约束 | 说明 |
|------|------|------|------|
| id | UUID | PK | 主键 |
| warehouse_name | VARCHAR(100) | NOT NULL | 仓库名称 |
| warehouse_code | VARCHAR(20) | UNIQUE, NOT NULL | 仓库编码 |
| location | VARCHAR(200) | | 物理位置 |
| org_id | UUID | FK orgs.id, NOT NULL | 所属组织 |
| is_active | BOOLEAN | NOT NULL DEFAULT TRUE | 是否启用 |
| created_at | TIMESTAMPTZ | NOT NULL | |
| updated_at | TIMESTAMPTZ | NOT NULL | |
| deleted_at | TIMESTAMPTZ | | |

索引: `uk_warehouses_code UNIQUE (warehouse_code) WHERE deleted_at IS NULL`

### 4.4 物料/饰品（核心表）

#### materials — 饰品/物料表（24+ 字段，系统最核心的表）

| 字段 | 类型 | 约束 | 说明 |
|------|------|------|------|
| id | UUID | PK | 主键 |
| mater_code | VARCHAR(30) | UNIQUE, NOT NULL | 饰品编码（[大类]-[小类]-[流水号]） |
| barcode | VARCHAR(50) | UNIQUE | 饰品条码 |
| name | VARCHAR(100) | NOT NULL | 品名 |
| big_cate_id | UUID | FK categories.id, NOT NULL | 大类 |
| small_cate_id | UUID | FK categories.id | 小类 |
| series | VARCHAR(50) | | 系列 |
| style_id | UUID | FK styles.id | 款式 |
| mater_type | VARCHAR(20) | NOT NULL DEFAULT 'product' | 物料类型: product(成品) / raw(原料) / semi(半成品) |
| quantity | INT | NOT NULL DEFAULT 1 | 数量 |
| weight | DECIMAL(12,3) | | 总重量（克） |
| gold_weight | DECIMAL(12,3) | | 金重（克） |
| stone_weight | DECIMAL(12,3) | | 石重（克拉） |
| stone_count | INT | | 石头粒数 |
| cost_price | DECIMAL(14,2) | | 成本价 |
| sale_price | DECIMAL(14,2) | | 售价 |
| tag_price | DECIMAL(14,2) | | 标签价 |
| cert_no | VARCHAR(50) | | 证书号 |
| material | VARCHAR(50) | | 材质描述（如 18K白金、Pt950） |
| quality_no | VARCHAR(50) | | 金属成色 |
| warehouse_id | UUID | FK warehouses.id | 库位 |
| location | VARCHAR(50) | | 存放位置（具体货架/层） |
| status | VARCHAR(20) | NOT NULL DEFAULT 'in_stock' | 状态（见下方枚举） |
| pur_order_id | UUID | FK purchase_orders.id | 来源采购单 |
| in_date | DATE | | 入库日期 |
| image_urls | JSONB | | 图片路径数组 ["url1", "url2"] |
| ext_data | JSONB | | 扩展属性（原料规格等，预留） |
| remark | TEXT | | 备注 |
| created_at | TIMESTAMPTZ | NOT NULL | |
| updated_at | TIMESTAMPTZ | NOT NULL | |
| created_by | UUID | | |
| updated_by | UUID | | |
| deleted_at | TIMESTAMPTZ | | |

status 枚举:
- `in_stock`: 在库
- `sold`: 已售
- `lent`: 借出
- `disposed`: 已处置
- `modifying`: 改款中
- `returned`: 已退货

索引:
- `uk_materials_code UNIQUE (mater_code) WHERE deleted_at IS NULL`
- `uk_materials_barcode UNIQUE (barcode) WHERE deleted_at IS NULL`
- `idx_materials_status (status)`
- `idx_materials_cate (big_cate_id, small_cate_id)`
- `idx_materials_warehouse (warehouse_id)`
- `idx_materials_date (in_date)`
- `idx_materials_name_trgm ON materials USING gin (name gin_trgm_ops)` -- 模糊搜索

### 4.5 单据基类设计

单据共性字段抽象为 base_order 基类概念（TypeORM 使用 Class Inheritance），各具体单据继承并扩展。

#### 单据公共字段

| 字段 | 类型 | 约束 | 说明 |
|------|------|------|------|
| id | UUID | PK | 主键 |
| bill_no | VARCHAR(30) | UNIQUE, NOT NULL | 单据编号（自动生成，规则可配置） |
| bill_date | DATE | NOT NULL | 单据日期 |
| status | VARCHAR(20) | NOT NULL | 单据状态 |
| remark | TEXT | | 备注 |
| org_id | UUID | FK orgs.id, NOT NULL | 所属组织 |
| created_at | TIMESTAMPTZ | NOT NULL | |
| updated_at | TIMESTAMPTZ | NOT NULL | |
| created_by | UUID | | |
| updated_by | UUID | | |
| deleted_at | TIMESTAMPTZ | | |

#### purchase_orders — 采购单表

继承单据公共字段，额外字段:

| 字段 | 类型 | 约束 | 说明 |
|------|------|------|------|
| doc_no | VARCHAR(30) | | 凭证号 |
| vendor_id | UUID | FK vendors.id, NOT NULL | 供应商 |
| buyer_id | UUID | FK users.id, NOT NULL | 采购员 |
| currency | VARCHAR(10) | NOT NULL DEFAULT 'CNY' | 币种（CNY/USD/HKD/其他） |
| total_weight | DECIMAL(12,3) | | 采购总重量 |
| total_count | INT | | 采购总粒数 |
| total_amount | DECIMAL(14,2) | | 采购金额（外币） |
| rmb_amount | DECIMAL(14,2) | | 人民币金额 |
| exchange_rate | DECIMAL(10,4) | | 汇率 |

status 枚举: `draft`(草稿) / `confirmed`(已确认) / `inbound`(已入库) / `closed`(已关闭)

#### purchase_order_items — 采购单明细表

| 字段 | 类型 | 约束 | 说明 |
|------|------|------|------|
| id | UUID | PK | 主键 |
| order_id | UUID | FK purchase_orders.id, NOT NULL | 采购单 |
| big_cate_id | UUID | FK categories.id | 大类 |
| small_cate_id | UUID | FK categories.id | 小类 |
| style_id | UUID | FK styles.id | 款式 |
| quantity | INT | NOT NULL | 数量 |
| weight | DECIMAL(12,3) | | 重量 |
| gold_weight | DECIMAL(12,3) | | 金重 |
| stone_weight | DECIMAL(12,3) | | 石重 |
| cost_price | DECIMAL(14,2) | | 成本价 |
| remark | TEXT | | 备注 |
| created_at | TIMESTAMPTZ | NOT NULL | |
| updated_at | TIMESTAMPTZ | NOT NULL | |

#### inbound_orders — 入库单表（系统最复杂的表单）

继承单据公共字段，额外字段:

| 字段 | 类型 | 约束 | 说明 |
|------|------|------|------|
| vendor_id | UUID | FK vendors.id | 供应商 |
| pur_order_id | UUID | FK purchase_orders.id | 关联采购单 |
| in_type | VARCHAR(20) | NOT NULL DEFAULT 'purchase' | 入库类型: purchase(采购入库) / return(退货入库) / other(其他) |
| warehouse_id | UUID | FK warehouses.id, NOT NULL | 目标库位 |
| total_count | INT | | 入库总数量 |
| total_weight | DECIMAL(12,3) | | 入库总重量 |
| total_cost | DECIMAL(14,2) | | 入库总成本 |

status 枚举: `draft`(草稿) / `confirmed`(已确认) / `cancelled`(已取消)

#### inbound_order_items — 入库单明细表

| 字段 | 类型 | 约束 | 说明 |
|------|------|------|------|
| id | UUID | PK | 主键 |
| order_id | UUID | FK inbound_orders.id, NOT NULL | 入库单 |
| material_id | UUID | FK materials.id | 已入库饰品（确认后关联） |
| mater_code | VARCHAR(30) | | 饰品编码（可自动生成） |
| barcode | VARCHAR(50) | | 条码 |
| name | VARCHAR(100) | NOT NULL | 品名 |
| big_cate_id | UUID | FK categories.id | 大类 |
| small_cate_id | UUID | FK categories.id | 小类 |
| series | VARCHAR(50) | | 系列 |
| style_id | UUID | FK styles.id | 款式 |
| quantity | INT | NOT NULL DEFAULT 1 | 数量 |
| weight | DECIMAL(12,3) | | 重量 |
| gold_weight | DECIMAL(12,3) | | 金重 |
| stone_weight | DECIMAL(12,3) | | 石重 |
| cost_price | DECIMAL(14,2) | | 成本价 |
| sale_price | DECIMAL(14,2) | | 售价 |
| tag_price | DECIMAL(14,2) | | 标签价 |
| cert_no | VARCHAR(50) | | 证书号 |
| material | VARCHAR(50) | | 材质 |
| remark | TEXT | | 备注 |
| created_at | TIMESTAMPTZ | NOT NULL | |
| updated_at | TIMESTAMPTZ | NOT NULL | |

索引: `idx_inbound_items_order (order_id)`

#### sales — 销售单表

继承单据公共字段，额外字段:

| 字段 | 类型 | 约束 | 说明 |
|------|------|------|------|
| sale_user_id | UUID | FK users.id, NOT NULL | 销售人员 |
| vendor_id | UUID | FK vendors.id | 客户 |
| plan_send_date | DATE | | 预计发货时间 |
| total_amount | DECIMAL(14,2) | | 销售总金额 |
| discount_amount | DECIMAL(14,2) | DEFAULT 0 | 折扣金额 |
| received_amount | DECIMAL(14,2) | DEFAULT 0 | 已收金额 |
| payment_method | VARCHAR(50) | | 收款方式（可多选，存 JSON 数组） |
| send_status | VARCHAR(20) | DEFAULT 'pending' | 发货状态: pending(待发货) / sent(已发货) / received(已签收) |

status 枚举: `draft`(草稿) / `confirmed`(已确认) / `completed`(已完成) / `cancelled`(已取消)

#### sale_items — 销售明细表

| 字段 | 类型 | 约束 | 说明 |
|------|------|------|------|
| id | UUID | PK | 主键 |
| sale_id | UUID | FK sales.id, NOT NULL | 销售单 |
| material_id | UUID | FK materials.id, NOT NULL | 饰品 |
| price | DECIMAL(14,2) | NOT NULL | 售价 |
| original_price | DECIMAL(14,2) | | 原价（调价前） |
| discount | DECIMAL(5,2) | DEFAULT 100 | 折扣（100=无折扣） |
| quantity | INT | NOT NULL DEFAULT 1 | 数量 |
| remark | TEXT | | 备注 |
| created_at | TIMESTAMPTZ | NOT NULL | |

索引: `idx_sale_items_sale (sale_id)`, `idx_sale_items_material (material_id)`

#### outbound_orders — 出库单表（事务发料/借出归还/改款/处置的通用出库单）

继承单据公共字段，额外字段:

| 字段 | 类型 | 约束 | 说明 |
|------|------|------|------|
| out_type | VARCHAR(20) | NOT NULL | 出库类型: transaction(事务发料) / lend(借出) / return(归还) / modify(改款出库) / dispose(处置出库) |
| related_order_id | UUID | | 关联单据 ID（如借出归还关联的借出单） |
| receiver | VARCHAR(50) | | 领料人/借用人 |
| reason | VARCHAR(200) | | 事由/原因 |
| original_material_id | UUID | FK materials.id | 原饰品（改款场景） |
| new_material_id | UUID | FK materials.id | 新饰品（改款场景） |

#### outbound_order_items — 出库单明细表

| 字段 | 类型 | 约束 | 说明 |
|------|------|------|------|
| id | UUID | PK | 主键 |
| order_id | UUID | FK outbound_orders.id, NOT NULL | 出库单 |
| material_id | UUID | FK materials.id, NOT NULL | 饰品 |
| quantity | INT | NOT NULL DEFAULT 1 | 数量 |
| remark | TEXT | | 备注 |
| created_at | TIMESTAMPTZ | NOT NULL | |

### 4.6 库存

#### stock_logs — 库存流水表（纯追加，BIGSERIAL 主键）

| 字段 | 类型 | 约束 | 说明 |
|------|------|------|------|
| id | BIGSERIAL | PK | 自增主键 |
| material_id | UUID | FK materials.id, NOT NULL | 饰品 |
| warehouse_id | UUID | FK warehouses.id, NOT NULL | 库位 |
| change_type | VARCHAR(20) | NOT NULL | 变动类型: inbound(入库) / sale(销售出库) / outbound(其他出库) / check(盘点调整) / transfer(调拨) |
| change_quantity | INT | NOT NULL | 变动数量（正=增加，负=减少） |
| quantity_before | INT | NOT NULL | 变动前数量 |
| quantity_after | INT | NOT NULL | 变动后数量 |
| ref_order_type | VARCHAR(30) | | 关联单据类型 (inbound_order / sale / outbound_order / stock_check) |
| ref_order_id | UUID | | 关联单据 ID |
| ref_order_no | VARCHAR(30) | | 关联单据编号 |
| operator_id | UUID | FK users.id, NOT NULL | 操作人 |
| operated_at | TIMESTAMPTZ | NOT NULL DEFAULT NOW() | 操作时间 |
| remark | TEXT | | 备注 |

索引:
- `idx_stock_logs_material (material_id, operated_at DESC)`
- `idx_stock_logs_type_date (change_type, operated_at DESC)`
- `idx_stock_logs_ref (ref_order_type, ref_order_id)`

### 4.7 财务

#### charges — 费用表

| 字段 | 类型 | 约束 | 说明 |
|------|------|------|------|
| id | UUID | PK | 主键 |
| charge_date | DATE | NOT NULL | 费用日期 |
| charge_type | VARCHAR(50) | NOT NULL | 费用类型 |
| amount | DECIMAL(14,2) | NOT NULL | 金额 |
| summary | VARCHAR(200) | | 摘要 |
| handler_id | UUID | FK users.id, NOT NULL | 经办人 |
| check_status | VARCHAR(20) | NOT NULL DEFAULT 'pending' | 审核状态: pending(待审核) / approved(已通过) / rejected(已拒绝) |
| checker_id | UUID | FK users.id | 审核人 |
| checked_at | TIMESTAMPTZ | | 审核时间 |
| check_remark | TEXT | | 审核意见 |
| org_id | UUID | FK orgs.id, NOT NULL | 所属组织 |
| created_at | TIMESTAMPTZ | NOT NULL | |
| updated_at | TIMESTAMPTZ | NOT NULL | |
| created_by | UUID | | |
| updated_by | UUID | | |
| deleted_at | TIMESTAMPTZ | | |

索引: `idx_charges_date (charge_date)`, `idx_charges_status (check_status)`

#### receivables — 应收账款表

| 字段 | 类型 | 约束 | 说明 |
|------|------|------|------|
| id | UUID | PK | 主键 |
| vendor_id | UUID | FK vendors.id, NOT NULL | 客户 |
| sale_id | UUID | FK sales.id | 关联销售单 |
| receivable_amount | DECIMAL(14,2) | NOT NULL | 应收金额 |
| received_amount | DECIMAL(14,2) | NOT NULL DEFAULT 0 | 已收金额 |
| balance | DECIMAL(14,2) | NOT NULL | 余额（应收 - 已收） |
| due_date | DATE | | 到期日 |
| status | VARCHAR(20) | NOT NULL DEFAULT 'pending' | 状态: pending(待收款) / partial(部分收款) / settled(已结清) / overdue(逾期) |
| org_id | UUID | FK orgs.id, NOT NULL | |
| created_at | TIMESTAMPTZ | NOT NULL | |
| updated_at | TIMESTAMPTZ | NOT NULL | |
| created_by | UUID | | |
| updated_by | UUID | | |
| deleted_at | TIMESTAMPTZ | | |

索引: `idx_receivables_vendor (vendor_id)`, `idx_receivables_status (status)`, `idx_receivables_due (due_date)`

#### payables — 应付账款表

| 字段 | 类型 | 约束 | 说明 |
|------|------|------|------|
| id | UUID | PK | 主键 |
| vendor_id | UUID | FK vendors.id, NOT NULL | 供应商 |
| pur_order_id | UUID | FK purchase_orders.id | 关联采购单 |
| payable_amount | DECIMAL(14,2) | NOT NULL | 应付金额 |
| paid_amount | DECIMAL(14,2) | NOT NULL DEFAULT 0 | 已付金额 |
| balance | DECIMAL(14,2) | NOT NULL | 余额 |
| status | VARCHAR(20) | NOT NULL DEFAULT 'pending' | 状态: pending / partial / settled |
| org_id | UUID | FK orgs.id, NOT NULL | |
| created_at | TIMESTAMPTZ | NOT NULL | |
| updated_at | TIMESTAMPTZ | NOT NULL | |
| created_by | UUID | | |
| updated_by | UUID | | |
| deleted_at | TIMESTAMPTZ | | |

索引: `idx_payables_vendor (vendor_id)`, `idx_payables_status (status)`

#### transactions — 收付流水表（纯追加）

| 字段 | 类型 | 约束 | 说明 |
|------|------|------|------|
| id | BIGSERIAL | PK | 自增主键 |
| trans_date | DATE | NOT NULL | 收付日期 |
| trans_type | VARCHAR(10) | NOT NULL | 类型: income(收入) / expense(支出) |
| amount | DECIMAL(14,2) | NOT NULL | 金额 |
| payment_method | VARCHAR(30) | | 收款方式: cash(现金) / card(刷卡) / wechat(微信) / alipay(支付宝) / transfer(转账) |
| counterparty | VARCHAR(100) | | 对方 |
| ref_bill_type | VARCHAR(30) | | 关联单据类型 |
| ref_bill_id | UUID | | 关联单据 ID |
| ref_bill_no | VARCHAR(30) | | 关联单据编号 |
| handler_id | UUID | FK users.id, NOT NULL | 经办人 |
| org_id | UUID | FK orgs.id, NOT NULL | |
| remark | TEXT | | 备注 |
| created_at | TIMESTAMPTZ | NOT NULL | |

索引: `idx_transactions_date (trans_date)`, `idx_transactions_type (trans_type)`

### 4.8 审计日志

#### audit_logs — 操作审计表（纯追加，BIGSERIAL 主键，不可删除）

| 字段 | 类型 | 约束 | 说明 |
|------|------|------|------|
| id | BIGSERIAL | PK | 自增主键 |
| user_id | UUID | FK users.id | 操作人 |
| username | VARCHAR(50) | NOT NULL | 操作人用户名（冗余，防用户删除后丢失） |
| action | VARCHAR(50) | NOT NULL | 操作类型: CREATE / UPDATE / DELETE / LOGIN / LOGOUT / APPROVE / REJECT |
| module | VARCHAR(50) | NOT NULL | 所属模块 |
| target_type | VARCHAR(50) | | 目标实体类型 (Material / Sale / PurchaseOrder...) |
| target_id | UUID | | 目标实体 ID |
| target_name | VARCHAR(200) | | 目标实体名称/编号（冗余） |
| changes | JSONB | | 变更详情 { before: {...}, after: {...} } |
| ip_address | VARCHAR(50) | | 客户端 IP |
| user_agent | VARCHAR(500) | | 客户端 UA |
| request_id | UUID | | 请求追踪 ID |
| operated_at | TIMESTAMPTZ | NOT NULL DEFAULT NOW() | 操作时间 |

索引:
- `idx_audit_logs_user (user_id, operated_at DESC)`
- `idx_audit_logs_target (target_type, target_id)`
- `idx_audit_logs_module_action (module, action)`
- `idx_audit_logs_date (operated_at DESC)`

---

## 5. API 接口设计

### 5.1 认证模块

```
POST   /api/v1/auth/login
  请求: { username, password }
  响应: { accessToken, refreshToken, user: { id, username, realName, permissions } }
  错误: 10001 用户名或密码错误 / 10002 账户已锁定

POST   /api/v1/auth/refresh
  请求: Cookie 中携带 refreshToken
  响应: { accessToken, refreshToken }
  错误: 10003 Refresh Token 无效或已过期

POST   /api/v1/auth/logout
  请求: Cookie 中携带 refreshToken
  响应: 204 No Content

GET    /api/v1/auth/profile
  响应: { id, username, realName, org, roles, permissions }

PUT    /api/v1/auth/password
  请求: { oldPassword, newPassword }
  响应: { message: "密码修改成功" }
```

### 5.2 系统管理模块

```
--- 角色管理 ---
GET    /api/v1/roles
  查询: ?page=1&pageSize=20
  响应: 角色列表（含关联的权限数量和用户数量）

POST   /api/v1/roles
  请求: { roleName, roleDesc, dataScope, dataDays, viewCost, permissionIds: [] }

GET    /api/v1/roles/:id
  响应: 角色详情 + 关联的权限列表

PUT    /api/v1/roles/:id
  请求: { roleName, roleDesc, dataScope, dataDays, viewCost, permissionIds: [] }

DELETE /api/v1/roles/:id
  前提: 角色下无用户

--- 权限管理 ---
GET    /api/v1/permissions
  响应: 权限树（按模块分组，含菜单和操作权限）

POST   /api/v1/permissions
  请求: { permissionCode, permissionName, permissionType, module, parentId, sortOrder }

PUT    /api/v1/permissions/:id

--- 用户管理 ---
GET    /api/v1/users
  查询: ?page=1&pageSize=20&keyword=张&orgId=&status=

POST   /api/v1/users
  请求: { username, password, realName, phone, email, orgId, roleIds: [], status }

GET    /api/v1/users/:id
  响应: 用户详情 + 关联的角色列表

PUT    /api/v1/users/:id
  请求: { realName, phone, email, orgId, roleIds: [], status }

DELETE /api/v1/users/:id

PUT    /api/v1/users/:id/reset-password
  请求: { newPassword }

--- 审计日志 ---
GET    /api/v1/audit-logs
  查询: ?page=1&pageSize=20&module=&action=&userId=&startDate=&endDate=
  响应: 审计日志列表（只读，不可修改/删除）
```

### 5.3 基础设置模块

```
--- 分类管理 ---
GET    /api/v1/categories
  查询: ?level=1 (大类) / 无参数返回完整树
  响应: 分类树结构

POST   /api/v1/categories
  请求: { parent_id, cate_name, cate_code, sort_order }

PUT    /api/v1/categories/:id
DELETE /api/v1/categories/:id
  前提: 分类下无小类、无关联款式和饰品

--- 款式管理 ---
GET    /api/v1/styles
  查询: ?page=1&pageSize=20&bigCateId=&smallCateId=&keyword=
  支持导入/导出

POST   /api/v1/styles
  请求: { bigCateId, smallCateId, series, styleNo, styleName, qualityNo, shape, wwwUrl, remark }

GET    /api/v1/styles/:id
PUT    /api/v1/styles/:id
DELETE /api/v1/styles/:id

POST   /api/v1/styles/import     # Excel 批量导入
GET    /api/v1/styles/export      # Excel 导出

--- 客商管理 ---
GET    /api/v1/vendors
  查询: ?page=1&pageSize=20&vendorType=customer&keyword=张&category=
  响应: 客商列表（敏感字段如积分需权限控制）

POST   /api/v1/vendors
  请求: { vendorNo, vendorName, vendorType, vendorCategory, mobile, ..., bodyData: {...} }

GET    /api/v1/vendors/:id
  响应: 客商详情（含 bodyData 中的身体数据）

PUT    /api/v1/vendors/:id
DELETE /api/v1/vendors/:id

GET    /api/v1/vendors/:id/purchase-history  # 采购历史
GET    /api/v1/vendors/:id/sale-history       # 销售历史

--- 配置管理 ---
GET    /api/v1/configs
  查询: ?group=inbound (按分组查询)
  响应: 该分组下所有配置项

PUT    /api/v1/configs/:id
  请求: { configValue }

PUT    /api/v1/configs/batch
  请求: [{ id, configValue }, ...]    # 批量更新同组配置

--- 仓库管理 ---
GET    /api/v1/warehouses
POST   /api/v1/warehouses
PUT    /api/v1/warehouses/:id
DELETE /api/v1/warehouses/:id
```

### 5.4 采购管理模块

```
--- 采购单 ---
GET    /api/v1/purchase-orders
  查询: ?page=1&pageSize=20&status=&vendorId=&startDate=&endDate=&keyword=

POST   /api/v1/purchase-orders
  请求: {
    billDate, vendorId, buyerId, currency, exchangeRate,
    remark,
    items: [{ bigCateId, smallCateId, styleId, quantity, weight, goldWeight, stoneWeight, costPrice }]
  }

GET    /api/v1/purchase-orders/:id
  响应: 采购单详情 + 明细列表

PUT    /api/v1/purchase-orders/:id
  前提: status = draft（只有草稿状态可编辑）

PATCH  /api/v1/purchase-orders/:id/status
  请求: { status: "confirmed" | "closed" }
  业务规则:
    - draft → confirmed: 确认采购单
    - confirmed → closed: 关闭采购单（不再入库）
    - closed → confirmed: 重新打开（允许继续入库）

DELETE /api/v1/purchase-orders/:id
  前提: status = draft

--- 入库单（最复杂的表单） ---
GET    /api/v1/inbound-orders
  查询: ?page=1&pageSize=20&status=&vendorId=&inType=&startDate=&endDate=

POST   /api/v1/inbound-orders
  请求: {
    billDate, vendorId, purOrderId, inType, warehouseId, remark,
    items: [{
      materCode (可选，不填则自动生成),
      barcode (可选),
      name, bigCateId, smallCateId, series, styleId,
      quantity, weight, goldWeight, stoneWeight,
      costPrice, salePrice, tagPrice,
      certNo, material, remark
    }]
  }
  业务逻辑:
    1. 验证关联采购单状态（必须为 confirmed）
    2. 生成饰品编码（按编码规则）
    3. 创建入库单 + 入库单明细
    4. 入库单确认后: 创建 materials 记录 + 写入 stock_logs

GET    /api/v1/inbound-orders/:id
  响应: 入库单详情 + 明细列表 + 已生成的饰品信息

PUT    /api/v1/inbound-orders/:id
  前提: status = draft

PATCH  /api/v1/inbound-orders/:id/confirm
  确认入库:
    1. 为每个明细创建 material 记录
    2. 写入 stock_logs（入库流水）
    3. 更新关联采购单的已入库数量
    4. 生成审计日志

DELETE /api/v1/inbound-orders/:id
  前提: status = draft

--- 编码生成（内部接口） ---
GET    /api/v1/materials/next-code?bigCateId=&smallCateId=
  响应: { code: "ZZ-ED-000124" }
  说明: 根据大类代码 + 小类代码 + 当前最大流水号生成下一个编码
```

### 5.5 销售管理模块

```
--- 销售单 ---
GET    /api/v1/sales
  查询: ?page=1&pageSize=20&status=&sendStatus=&saleUserId=&vendorId=&startDate=&endDate=

POST   /api/v1/sales
  请求: {
    saleDate, saleUserId, vendorId, planSendDate,
    paymentMethod, remark,
    items: [{ materialId, price, discount, remark }]
  }
  业务逻辑:
    1. 验证所有饰品状态为 in_stock
    2. 计算总金额 = SUM(item.price * item.discount / 100)
    3. 创建销售单 + 销售明细
    4. 扣减库存（写入 stock_logs）— 时机可配置（开单即扣 / 发货扣减）
    5. 生成应收记录
    6. 生成审计日志

GET    /api/v1/sales/:id
  响应: 销售单详情 + 明细 + 收款记录 + 应收信息

PUT    /api/v1/sales/:id
  前提: status = draft

PATCH  /api/v1/sales/:id/confirm       # 确认销售
PATCH  /api/v1/sales/:id/cancel        # 取消销售（恢复库存）
PATCH  /api/v1/sales/:id/ship          # 标记已发货
PATCH  /api/v1/sales/:id/receive       # 标记已签收

POST   /api/v1/sales/:id/payments
  请求: { amount, paymentMethod, remark }
  说明: 记录一笔收款，更新 receivable 的 received_amount

--- 饰品搜索（销售开单时使用） ---
GET    /api/v1/materials/search
  查询: ?keyword= (编码/条码/品名) / ?barcode= (精确匹配)
  响应: 匹配的饰品列表（仅 status = in_stock）
  用途: 销售开单时的扫码/搜索添加饰品

--- 价格计算（辅助接口） ---
POST   /api/v1/sales/calculate-price
  请求: { materialId, price, discount, quantity }
  响应: { originalPrice, discountedPrice, totalPrice }
```

### 5.6 库存管理模块

```
--- 库存查询 ---
GET    /api/v1/materials
  查询: ?page=1&pageSize=20
        &status=in_stock
        &bigCateId=&smallCateId=
        &warehouseId=
        &keyword= (编码/条码/品名模糊搜索)
        &certNo= (证书号精确查找)
        &minWeight=&maxWeight= (重量范围)
        &minPrice=&maxPrice= (价格范围)
        &inDateStart=&inDateEnd= (入库日期范围)

GET    /api/v1/materials/:id
  响应: 饰品详情 + 库存流水历史 + 关联单据

PUT    /api/v1/materials/:id
  可修改字段: salePrice, tagPrice, warehouseId, location, remark
  注意: costPrice 需 view_cost 权限才能修改

PATCH  /api/v1/materials/batch-update
  请求: { materialIds: [], updates: { warehouseId, ... } }
  说明: 批量修改（调价、调拨库位等）

GET    /api/v1/materials/:id/stock-logs
  查询: ?page=1&pageSize=50
  响应: 该饰品的完整出入库流水

--- 库存统计 ---
GET    /api/v1/inventory/summary
  查询: ?warehouseId=&bigCateId=
  响应: { totalQuantity, totalWeight, totalCostValue, totalSaleValue, byCategory: [...] }

GET    /api/v1/inventory/alerts
  响应: 库存预警列表（低库存、超期未售、滞销品）

--- 盘点单（Phase 2） ---
GET    /api/v1/stock-checks
POST   /api/v1/stock-checks
  请求: { checkDate, warehouseId, remark }
  说明: 创建盘点单时，自动生成该库位下所有在库饰品的盘点明细

GET    /api/v1/stock-checks/:id
PATCH  /api/v1/stock-checks/:id/complete
  请求: { items: [{ materialId, actualQuantity }] }
  业务逻辑:
    1. 对比 system_qty 和 actual_qty
    2. 生成差异报告
    3. 确认后自动调整库存（写入 stock_logs）
```

---

## 6. 可扩展性设计

### 6.1 插件化模块注册机制

```
设计目标: 新增业务模块（如原料管理）时，只需开发模块代码并注册，无需修改框架层

模块注册接口:
  interface ERPModule {
    name: string;                          // 模块名（如 'raw-material'）
    version: string;                       // 版本号

    // 后端注册（NestJS Module）
    backend: {
      module: Type<NestModule>;            // NestJS 模块类
      entities: Type<Entity>[];            // TypeORM 实体类
      permissions: PermissionDef[];        // 模块自带权限定义
    };

    // 前端注册（路由 + 菜单）
    frontend: {
      routes: RouteDef[];                  // 路由定义
      menuItems: MenuItemDef[];            // 菜单项定义
    };
  }

注册流程:
  1. 后端: AppModule 中动态 import 模块的 NestJS Module
  2. 前端: config/routes.ts 中添加路由和菜单配置
  3. 权限: 模块安装时自动插入 permissions 表

Phase 1 实现:
  - 权限定义以配置文件形式存在于各模块中
  - 系统启动时自动同步到 permissions 表
  - 路由和菜单通过配置文件管理

Phase 3 增强:
  - 支持运行时动态加载模块
  - 模块独立打包和部署
```

### 6.2 物料类型抽象

```
当前: materials 表通过 mater_type 字段区分类型

Phase 1 (MVP):
  mater_type = 'product' (成品饰品)
  所有业务逻辑只处理成品

Phase 2 (原料管理):
  新增 mater_type:
    - 'raw_metal' (金料: 黄金/白金/铂金)
    - 'raw_stone' (石料: 钻石/宝石/珍珠)
    - 'raw_other' (辅料: 配件/包装)

  通过 ext_data JSONB 存储原料特有属性:
    金料: { "purity": "999.9", "weight_unit": "g", "source": "上海金交所" }
    石料: { "carat": 1.5, "cut": "圆钻", "color": "D", "clarity": "VVS1", "cert": "GIA" }

  物料类型注册表:
    CREATE TABLE mater_types (
      id UUID PRIMARY KEY,
      type_code VARCHAR(30) UNIQUE NOT NULL,
      type_name VARCHAR(100) NOT NULL,
      schema_def JSONB,          -- 类型专属字段的 JSON Schema 定义
      form_config JSONB,         -- 对应的前端表单配置
      is_active BOOLEAN DEFAULT TRUE
    );

Phase 3 (BOM + 加工):
  新增 BOM 表 (bills_of_materials):
    - 成品 = N 个原料的组成关系
    - 加工单关联 BOM，跟踪原料消耗
```

### 6.3 配置化表单

```
设计目标: 通过 JSON Schema 定义不同物料类型的表单，避免硬编码

表单 Schema 示例（入库单 - 成品）:
{
  "type": "product",
  "steps": [
    {
      "title": "基础信息",
      "fields": [
        { "name": "bigCateId", "label": "大类", "type": "tree-select", "required": true, "source": "/categories?level=1" },
        { "name": "smallCateId", "label": "小类", "type": "tree-select", "required": true, "dependsOn": "bigCateId" },
        { "name": "styleId", "label": "款式", "type": "select", "source": "/styles?bigCateId={{bigCateId}}" },
        { "name": "name", "label": "品名", "type": "text", "required": true }
      ]
    },
    {
      "title": "规格参数",
      "fields": [
        { "name": "quantity", "label": "数量", "type": "number", "required": true, "default": 1 },
        { "name": "weight", "label": "重量(克)", "type": "number", "precision": 3 },
        { "name": "goldWeight", "label": "金重(克)", "type": "number", "precision": 3 },
        { "name": "stoneWeight", "label": "石重(克拉)", "type": "number", "precision": 3 },
        { "name": "certNo", "label": "证书号", "type": "text" }
      ]
    },
    {
      "title": "价格信息",
      "fields": [
        { "name": "costPrice", "label": "成本价", "type": "money", "required": true, "permission": "view_cost" },
        { "name": "salePrice", "label": "售价", "type": "money" },
        { "name": "tagPrice", "label": "标签价", "type": "money" }
      ]
    }
  ]
}

表单渲染器:
  前端开发一个 SchemaForm 组件
  - 根据 JSON Schema 自动渲染分步表单
  - 支持: text, number, money, select, tree-select, date, textarea, barcode
  - 支持: 联动 (dependsOn)、权限控制 (permission)、默认值 (default)
  - 不同物料类型加载不同的 Schema

存储位置:
  - 表单 Schema 存储在 mater_types 表的 form_config 字段
  - 系统内置的 Schema 通过数据库迁移脚本初始化
```

### 6.4 规则引擎

```
设计目标: 将业务规则从代码中抽离为可配置项

Phase 1 实现的规则:
  1. 编号规则
     - 存储在 configs 表: { group: 'bill_no', key: 'purchase_order', value: '{TYPE}{YYYYMMDD}{SEQ:4}' }
     - 类型: CG(采购) / RK(入库) / XS(销售) / CK(出库) / PD(盘点)
     - SEQ 为当日流水号，4 位数字，如 CG202605250001
     - 编号生成服务: BillNoGenerator.generate('purchase_order')

  2. 价格计算
     - 存储在 configs 表: { group: 'price_calc', key: 'sale_price_formula', value: 'tag_price * discount / 100' }
     - Phase 1 使用简单的表达式解析
     - Phase 3 可升级为完整的公式引擎

  3. 审批流程
     - 简单审批: 费用提交 → 管理员审核（状态变更）
     - 审批规则: { group: 'approval', key: 'charge_threshold', value: '10000' }
     - 金额 > 10000 的费用需高级管理员审核

  4. 库存预警
     - 阈值配置: { group: 'stock_alert', key: 'min_quantity', value: '1' }
     - 超期天数: { group: 'stock_alert', key: 'max_days', value: '180' }

Phase 2 增强:
  - 审批流程可视化配置
  - 多级审批支持
  - 条件触发规则

Phase 3 增强:
  - 完整规则引擎（如 json-rules-engine）
  - 支持复杂业务规则（促销规则、会员等级、折扣策略）
```

---

## 7. 部署架构

### 7.1 Docker Compose 配置要点

```yaml
# docker-compose.yml

version: '3.8'

services:
  # --- Nginx 反向代理 ---
  nginx:
    image: nginx:1.24-alpine
    ports:
      - "80:80"
      - "443:443"
    volumes:
      - ./nginx/nginx.conf:/etc/nginx/nginx.conf:ro
      - ./nginx/ssl:/etc/nginx/ssl:ro            # SSL 证书
      - ./web/dist:/usr/share/nginx/html:ro       # 前端构建产物
    depends_on:
      - api
    restart: always

  # --- NestJS API ---
  api:
    build:
      context: ./server
      dockerfile: Dockerfile
    environment:
      NODE_ENV: production
      DATABASE_URL: postgresql://erp:password@postgres:5432/we_erp
      REDIS_URL: redis://redis:6379
      JWT_PUBLIC_KEY: /run/secrets/jwt_public_key
      JWT_PRIVATE_KEY: /run/secrets/jwt_private_key
      STORAGE_ENDPOINT: minio:9000
      STORAGE_ACCESS_KEY: minioadmin
      STORAGE_SECRET_KEY: minioadmin
      STORAGE_BUCKET: we-erp
    depends_on:
      postgres:
        condition: service_healthy
      redis:
        condition: service_healthy
    restart: always
    deploy:
      resources:
        limits:
          memory: 512M

  # --- PostgreSQL ---
  postgres:
    image: postgres:16-alpine
    environment:
      POSTGRES_DB: we_erp
      POSTGRES_USER: erp
      POSTGRES_PASSWORD: password
    volumes:
      - pgdata:/var/lib/postgresql/data
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U erp -d we_erp"]
      interval: 10s
      timeout: 5s
      retries: 5
    restart: always

  # --- Redis ---
  redis:
    image: redis:7-alpine
    command: redis-server --appendonly yes --maxmemory 256mb --maxmemory-policy allkeys-lru
    volumes:
      - redisdata:/data
    healthcheck:
      test: ["CMD", "redis-cli", "ping"]
      interval: 10s
    restart: always

  # --- MinIO（开发环境使用，生产环境用阿里云 OSS） ---
  minio:
    image: minio/minio:latest
    command: server /data --console-address ":9001"
    environment:
      MINIO_ROOT_USER: minioadmin
      MINIO_ROOT_PASSWORD: minioadmin
    volumes:
      - miniodata:/data
    ports:
      - "9001:9001"    # MinIO 管理控制台（仅开发环境暴露）
    restart: always

volumes:
  pgdata:
  redisdata:
  miniodata:
```

### 7.2 CI/CD 流程建议

```
推荐工具: GitHub Actions（如使用 GitHub）或 GitLab CI

分支策略:
  main        → 生产分支（受保护，仅通过 PR 合入）
  develop     → 开发分支（日常开发合入）
  feature/*   → 功能分支（从 develop 创建，完成后 PR 回 develop）
  hotfix/*    → 紧急修复（从 main 创建，修复后合入 main + develop）

CI Pipeline（develop 分支触发）:
  1. checkout
  2. install dependencies (npm ci)
  3. lint (eslint + prettier --check)
  4. type check (tsc --noEmit)
  5. unit tests (jest --coverage)
  6. build (npm run build)

CD Pipeline（main 分支触发）:
  1. 执行 CI 全部步骤
  2. build Docker images (api + web)
  3. push to Container Registry
  4. SSH 到服务器执行 docker-compose pull && docker-compose up -d
  5. 健康检查（curl /api/v1/health）
  6. 失败自动回滚（docker-compose down，恢复上一版本镜像）

数据库迁移:
  - 使用 TypeORM migrations
  - 每次 CD 自动执行 npm run migration:run
  - 回滚使用 npm run migration:revert（需人工确认）
  - 迁移脚本纳入版本控制
```

### 7.3 环境分离策略

```
三个环境:

1. Development（本地开发）
   - docker-compose up 启动全套服务
   - 热重载: api 使用 nodemon，web 使用 webpack dev server
   - 数据库使用本地 PostgreSQL Docker 容器
   - 文件存储使用本地 MinIO
   - 日志输出到控制台

2. Staging（预发布）
   - 独立服务器或云 ECS
   - 使用生产同款 Docker Compose 配置
   - 数据使用脱敏后的生产数据副本
   - 用于 UAT 测试和客户验收
   - 域名: staging.we-erp.com

3. Production（生产）
   - 阿里云 ECS 或独立服务器
   - 数据库: RDS PostgreSQL（自动备份、监控）
   - 缓存: 云 Redis（高可用）
   - 存储: 阿里云 OSS（CDN 加速）
   - Nginx + SSL（Let's Encrypt 自动续签）
   - 域名: erp.company.com
   - 数据库每日自动备份到 OSS
   - 日志持久化到文件 + 7 天轮转

环境变量管理:
  - .env.example 提供模板（不入库）
  - .env.local 本地覆盖（不入库）
  - 生产环境变量通过服务器环境变量或 secrets 注入
  - 敏感信息（JWT 密钥、数据库密码）使用 Docker Secrets 或云 KMS
```

---

## 8. 技术风险与缓解

基于 GAP 分析中的技术差距，识别以下关键技术风险并制定缓解措施。

### 8.1 高概率 - 高影响风险

| 风险 ID | 风险描述 | 概率 | 影响 | 缓解措施 |
|---------|---------|------|------|---------|
| R01 | **无源码导致业务规则遗漏** — 老系统 100% 无源码参考，编号规则、库存扣减逻辑、汇率计算、积分规则等业务逻辑只能从运行系统逆向推导 | 高 | 高 | 1. 与客户逐模块确认关键逻辑，形成业务规则清单文档 2. 对入库单/销售开单等复杂流程做端到端场景测试 3. 保留老系统作为参照，新功能实现后对比验证 |
| R02 | **数据迁移失败或不完整** — 数据库表结构未知，数据量未知，部分模块可能无导出功能 | 中 | 高 | 1. 优先争取老系统数据库直接访问权限（方案 A） 2. 开发迁移工具支持增量迁移和回滚 3. 准备方案 B（UI 批量导出）作为备选 4. 数据迁移预留 2 周专项时间 |
| R03 | **入库单/销售开单复杂度超预期** — 入库单 32 字段、销售单 21 字段且含扫码实时算价等交互，是系统最复杂的两个页面 | 高 | 中 | 1. 这两个页面分配 2 周专项开发时间 2. 先实现核心流程再打磨细节 3. 入库单采用分步表单降低单步复杂度 4. 销售开单先桌面端后移动端 |

### 8.2 中概率 - 中/高影响风险

| 风险 ID | 风险描述 | 概率 | 影响 | 缓解措施 |
|---------|---------|------|------|---------|
| R04 | **配置项未完整提取** — 6 个配置管理 Tab 页的具体配置值清单未获取 | 中 | 高 | 上线前逐一核对配置页截图，建立配置清单 Checklist，逐项确认 |
| R05 | **移动端体验不达标** — 老系统零移动端支持，新系统移动端是核心增量但 ERP 类应用移动化天然困难 | 中 | 中 | 核心流程（销售开单、入库、盘点）优先移动适配；非核心页面（配置、报表）Phase 2 再适配 |
| R06 | **用户抵触新系统** — UI 变化巨大（Ext JS → React），用户习惯被打破 | 中 | 中 | 新老系统并行运行 1-2 周；提前安排用户培训；保留关键操作的键盘快捷键 |
| R07 | **条码/扫码兼容性** — 现有扫码枪型号和接口方式未确认，条码格式未确认 | 中 | 中 | 扫码组件设计为通用输入（监听键盘事件），兼容主流扫码枪；支持多种条码格式（Code128/EAN-13/QR） |
| R08 | **多币种精度问题** — 采购涉及外币和汇率，金额计算精度容易出错 | 低 | 高 | 金额统一使用 DECIMAL(14,2)；汇率使用 DECIMAL(10,4)；所有金额计算在 Service 层集中处理，使用 decimal.js 库避免浮点精度问题 |

### 8.3 低概率 - 高影响风险

| 风险 ID | 风险描述 | 概率 | 影响 | 缓解措施 |
|---------|---------|------|------|---------|
| R09 | **珠宝特有字段遗漏** — 客商维护 22 个字段、身体数据等遗漏会影响业务 | 低 | 高 | 字段已从老系统完整提取（见 erp-data-model.md），开发前与客户逐一确认 |
| R10 | **并发库存扣减冲突** — 多人同时操作同一饰品可能导致库存数据不一致 | 低 | 高 | 使用 PostgreSQL 行级锁（SELECT FOR UPDATE）+ 乐观锁（version 字段）；库存扣减在事务内完成 |
| R11 | **微信集成受阻** — 公众号/小程序的 AppID 和权限未确认，可能影响 Phase 3 | 低 | 中 | Phase 3 启动前确认微信账号和权限；微信相关功能设计为独立模块，不影响核心业务 |

### 8.4 待确认事项对架构的影响

以下待确认事项可能影响架构决策，需要在 Phase 1 开发启动前确认。

| 待确认事项 | 架构影响 | 默认假设 |
|-----------|---------|---------|
| 老系统数据库访问权限 | 决定数据迁移方案（直接导出 vs UI 导出） | 按方案 B 准备，争取方案 A |
| 单据编号生成规则 | 编号生成服务的实现 | 假设 {TYPE}{YYYYMMDD}{SEQ:4} 格式 |
| 库存扣减时机 | 库存模块的状态机设计 | 假设开单即扣，可通过配置切换 |
| 汇率来源 | 采购模块是否需要对接外部汇率 API | 假设手动输入汇率 |
| 系统并发用户数 | 是否需要考虑性能优化（连接池、缓存策略） | 假设 <= 20 并发用户，单体架构足够 |
| 原料管理具体需求 | 影响可扩展性设计的优先级 | Phase 1 只做成品，但预留扩展接口 |

---

## 附录 A: 数据库 Migration 策略

```
初始迁移:
  migration:001_create_extensions     → 安装 uuid-ossp, pg_trgm 扩展
  migration:002_create_system_tables  → orgs, users, roles, permissions, user_roles, role_permissions
  migration:003_create_base_tables    → categories, styles, vendors, configs, warehouses
  migration:004_create_materials      → materials
  migration:005_create_orders         → purchase_orders, purchase_order_items, inbound_orders, inbound_order_items
  migration:006_create_sales          → sales, sale_items, outbound_orders, outbound_order_items
  migration:007_create_inventory      → stock_logs
  migration:008_create_finance        → charges, receivables, payables, transactions
  migration:009_create_audit          → audit_logs
  migration:010_seed_data             → 初始化角色、权限、管理员账号、16 个大类、系统配置

后续迁移（Phase 2）:
  migration:011_create_stock_checks   → stock_checks, stock_check_items
  migration:012_create_files          → files, file_relations
  migration:013_create_labels         → labels, label_items

后续迁移（Phase 3）:
  migration:014_create_wechat         → wx_exchanges, wx_exchange_items, wx_policies, mobile_binds
  migration:015_create_mater_types    → mater_types（物料类型注册表）
```

## 附录 B: 关键技术版本锁定

```
运行时:
  Node.js         >= 20.x LTS
  PostgreSQL      = 16.x
  Redis           = 7.x

后端依赖:
  @nestjs/core    ^10.x
  typeorm         ^0.3.x
  pg              ^8.x
  ioredis         ^5.x
  bullmq          ^5.x
  bcrypt          ^5.x
  jsonwebtoken    ^9.x
  class-validator ^0.14.x
  decimal.js      ^10.x

前端依赖:
  react           ^18.x
  typescript      ^5.x
  antd            ^5.x
  @ant-design/pro-components ^2.x
  @tanstack/react-query  ^5.x
  zustand         ^4.x
  axios           ^1.x
  ahooks          ^3.x
```

## 附录 C: 核心业务状态机

```
饰品 (Material) 状态流转:

  [采购入库] → in_stock (在库)
                  │
                  ├──→ sold (已售)          ← 销售开单确认
                  ├──→ lent (借出)          ← 借出单确认
                  │       └──→ in_stock     ← 归还单确认
                  │       └──→ sold         ← 借出后销售
                  ├──→ modifying (改款中)   ← 改款单确认
                  │       └──→ in_stock     ← 改款完成（新饰品入库）
                  └──→ disposed (已处置)    ← 处置单确认

  [退货入库] → in_stock                     ← 退货后重新入库

采购单 (PurchaseOrder) 状态流转:

  draft → confirmed → inbound → closed
                          ↑         │
                          └─────────┘ (重新打开)

入库单 (InboundOrder) 状态流转:

  draft → confirmed → (不可逆)
              │
              └──→ cancelled (仅草稿可取消)

销售单 (Sale) 状态流转:

  draft → confirmed → completed
              │
              └──→ cancelled (恢复库存)

发货子状态:
  pending → sent → received

费用 (Charge) 审批流转:

  pending → approved
         → rejected
```