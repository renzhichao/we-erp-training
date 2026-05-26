# FIP-000: 技术实现方案总览

> FIP = Feature Implementation Plan — 技术实现方案文档，用于指导 ERP 系统的具体开发工作。

## 文档体系

| 编号 | 文档 | 内容 |
|------|------|------|
| FIP-000 | [总览](fip-000-overview.md) | 文档体系、架构决策、开发规范 |
| FIP-001 | [数据库设计](fip-001-database.md) | 完整表结构、索引、约束、迁移顺序 |
| FIP-002 | [API 规范](fip-002-api.md) | RESTful 接口定义、请求/响应格式、错误码 |
| FIP-003 | [前端架构](fip-003-frontend.md) | 组件结构、路由、状态管理、页面布局 |
| FIP-004 | [后端模块](fip-004-backend.md) | NestJS 模块设计、Service/Controller/DTO |
| FIP-005 | [安全实现](fip-005-security.md) | JWT 认证、RBAC 权限、数据保护、输入校验 |
| FIP-006 | [DevOps](fip-006-devops.md) | Docker 配置、CI/CD 流水线、监控告警、备份策略 |
| FIP-007 | [数据迁移](fip-007-migration.md) | 迁移阶段、校验规则、并行运行方案、回滚流程 |

## 架构决策记录

### ADR-001: 模块化单体优先

**背景**: Phase 1 用户量 20 人以内，微服务引入不必要的运维复杂度。

**决定**: Phase 1 采用 NestJS 模块化单体架构，模块间通过接口通信。预留模块边界，Phase 3 后可拆分为微服务。

**约束**:
- 模块间禁止直接引用 Service 实现，必须通过接口
- 每个模块有独立的 DTO、Entity、Module 定义
- 跨模块调用统一通过 `ModuleRef` 或事件机制

### ADR-002: PostgreSQL 16 + JSONB

**背景**: 珠宝行业饰品属性差异大（珍珠 vs 钻石 vs 翡翠），且部分字段（手寸、耳距、金重）仅特定类别需要。

**决定**: 核心字段用固定列，扩展属性用 `JSONB` + GIN 索引存储。兼顾查询性能和灵活性。

**应用场景**:
- `materials.ext_data`: 饰品扩展属性（主石信息、副石信息等）
- `vendors.body_data`: 客户身体数据（手寸、耳距、手腕周长）
- `audit_logs.metadata`: 审计日志附加信息

### ADR-003: JWT 精简 + 权限缓存

**背景**: 评审发现权限条目 100-300 条，全部放入 JWT 导致 Token 过大。

**决定**: JWT 仅包含 `userId`、`orgId`、`roleId`，权限列表通过 Redis 缓存，角色变更时主动刷新。

### ADR-004: UUID v7 主键

**背景**: 需要分布式友好、时间排序、安全性（避免 ID 枚举）。

**决定**: 所有业务表使用 UUID v7 作为主键，审计日志和库存流水使用 BIGSERIAL（纯追加表不需要 UUID 优势）。

### ADR-005: 开单即扣库存

**背景**: 评审指出库存扣减时机未确定，影响库存准确性。

**决定**: 默认"开单即扣"模式——销售单确认时扣减库存。通过配置可切换为"发货时扣"。使用 `SELECT FOR UPDATE` 行级锁保证并发安全。

### ADR-006: 前端 Ant Design Pro 6 + ProComponents

**背景**: ERP 系统表单密集、列表密集，ProTable/ProForm 能大幅提升开发效率。

**决定**: 基于 Ant Design Pro 6 + ProComponents，搭配 Zustand（UI 状态）和 TanStack Query（服务端状态）。

## 技术栈确认

### 运行时

```
Node.js     >= 20.x LTS
PostgreSQL  = 16.x
Redis       = 7.x
```

### 后端依赖

```
@nestjs/core              ^10.x
typeorm                   ^0.3.x
pg                        ^8.x
ioredis                   ^5.x
bullmq                    ^5.x
bcrypt                    ^5.x
jsonwebtoken              ^9.x
class-validator           ^0.14.x
class-transformer         ^0.5.x
decimal.js                ^10.x
@nestjs/passport          ^10.x
@nestjs/jwt               ^10.x
xlsx (exceljs)            ^0.18.x  # Excel 导入导出
```

### 前端依赖

```
react                     ^18.x
typescript                ^5.x
antd                      ^5.x
@ant-design/pro-components ^2.x
@tanstack/react-query     ^5.x
zustand                   ^4.x
react-router-dom          ^6.x
ahooks                    ^3.x
dayjs                     ^1.x
```

## 开发规范

### 命名规则

| 层级 | 规则 | 示例 |
|------|------|------|
| 数据库表/列 | snake_case | `purchase_orders`, `mater_code` |
| Entity 类 | PascalCase | `PurchaseOrder`, `materCode` |
| REST API 路径 | kebab-case | `/purchase-orders` |
| TypeScript 变量/函数 | camelCase | `createPurchaseOrder` |
| React 组件 | PascalCase | `PurchaseOrderForm` |
| CSS 类名 | kebab-case | `purchase-order-form` |
| 文件名 | kebab-case | `purchase-order.service.ts` |
| 测试文件 | 源文件名.spec.ts | `purchase-order.service.spec.ts` |

### 目录结构

```
we-erp/
├── apps/
│   ├── server/                    # NestJS 后端
│   │   ├── src/
│   │   │   ├── modules/
│   │   │   │   ├── auth/
│   │   │   │   │   ├── auth.module.ts
│   │   │   │   │   ├── auth.controller.ts
│   │   │   │   │   ├── auth.service.ts
│   │   │   │   │   ├── dto/
│   │   │   │   │   ├── guards/
│   │   │   │   │   └── strategies/
│   │   │   │   ├── system/        # 角色/权限/用户/日志
│   │   │   │   ├── base/          # 分类/款式/客商/配置/仓库
│   │   │   │   ├── purchase/      # 采购单/入库单
│   │   │   │   ├── sale/          # 销售开单/支付
│   │   │   │   ├── inventory/     # 库存维护/盘点
│   │   │   │   ├── finance/       # 费用/应收/应付
│   │   │   │   ├── report/        # 统计报表
│   │   │   │   ├── wechat/        # 微信生态(Phase 3)
│   │   │   │   └── upload/        # 文件上传(Phase 2)
│   │   │   ├── common/
│   │   │   │   ├── decorators/
│   │   │   │   ├── filters/
│   │   │   │   ├── guards/
│   │   │   │   ├── interceptors/
│   │   │   │   ├── pipes/
│   │   │   │   └── types/
│   │   │   ├── config/
│   │   │   └── migrations/
│   │   ├── test/
│   │   ├── nest-cli.json
│   │   ├── tsconfig.json
│   │   └── package.json
│   │
│   └── web/                       # React 前端
│       ├── src/
│       │   ├── components/        # 通用组件
│       │   ├── layouts/           # 布局组件
│       │   ├── pages/
│       │   │   ├── dashboard/
│       │   │   ├── system/        # 角色/权限/用户/日志
│       │   │   ├── base/          # 分类/款式/客商/配置
│       │   │   ├── purchase/      # 采购/入库
│       │   │   ├── sale/          # 销售
│       │   │   ├── inventory/     # 库存/盘点
│       │   │   ├── finance/       # 费用/应收/应付
│       │   │   ├── report/        # 报表
│       │   │   └── login/
│       │   ├── services/          # API 调用封装
│       │   ├── stores/            # Zustand stores
│       │   ├── hooks/             # 自定义 hooks
│       │   ├── utils/
│       │   ├── types/             # TypeScript 类型定义
│       │   ├── constants/
│       │   └── styles/
│       ├── public/
│       ├── vite.config.ts
│       ├── tsconfig.json
│       └── package.json
│
├── packages/                      # 共享包
│   └── shared/                    # 前后端共享类型/常量
│       ├── types/
│       ├── constants/
│       └── utils/
│
├── docker/
│   ├── docker-compose.yml
│   ├── docker-compose.dev.yml
│   ├── Dockerfile.server
│   ├── Dockerfile.web
│   └── nginx/
│       └── default.conf
│
├── scripts/                       # 工具脚本
├── docs/
└── package.json                   # Monorepo root (pnpm workspace)
```

### Monorepo 管理

```bash
# 使用 pnpm workspace
pnpm add <package> --filter=server
pnpm add <package> --filter=web

# 运行命令
pnpm --filter=server dev          # 启动后端开发
pnpm --filter=web dev             # 启动前端开发
pnpm --filter=server test         # 运行后端测试
pnpm --filter=web build           # 构建前端
```

### Git 分支策略

```
main        ── 生产分支 (保护)
  └── develop   ── 开发分支
       ├── feature/xxx
       ├── feature/yyy
       └── hotfix/xxx  ── 从 main 拉取，合并回 main + develop
```

### 提交信息规范

```
<type>(<scope>): <subject>

type: feat | fix | refactor | docs | style | test | chore | ci
scope: auth | system | base | purchase | sale | inventory | finance | report | devops

示例:
feat(purchase): add purchase order creation API
fix(inventory): correct stock deduction on sale cancellation
refactor(auth): extract JWT strategy to shared module
```

## 开发阶段计划

### Phase 1: 核心功能 (预估 12-16 周)

| 迭代 | 内容 | 交付物 |
|------|------|--------|
| Sprint 1-2 | 项目脚手架 + Auth + 系统管理 | 登录/角色/权限/用户管理 |
| Sprint 3-4 | 基础设置模块 | 分类/款式/客商/配置管理 |
| Sprint 5-6 | 采购管理 | 采购单/入库单 CRUD |
| Sprint 7-8 | 库存 + 销售 | 库存维护 + 销售开单 + 条码 |
| Sprint 9-10 | Dashboard + 集成测试 | 数据看板 + E2E 测试 |

### Phase 2: 业务增强 (预估 8-10 周)

| 迭代 | 内容 |
|------|------|
| Sprint 1-2 | 财务模块（费用/应收/应付） |
| Sprint 3-4 | 出库扩展（借还/改款/处置） |
| Sprint 5-6 | 盘点 + 报表 + 消息通知 |
| Sprint 7-8 | 数据导入导出 + 图片管理 |

### Phase 3: 生态扩展 (预估 6-8 周)

| 迭代 | 内容 |
|------|------|
| Sprint 1-2 | 微信生态（积分兑换/电子保单） |
| Sprint 3-4 | 标签打印 + 高级分析 |
| Sprint 5-6 | 移动端优化 + 数据迁移 |

## 与需求文档的对应关系

| 需求编号 | 需求名称 | 实现 FIP | Phase |
|----------|----------|----------|-------|
| BR-SYS-001~005 | 系统管理 | FIP-004 §system | 1 |
| BR-BAS-001~004 | 基础设置 | FIP-004 §base | 1 |
| BR-BAS-005~006 | 标签/图片 | FIP-004 §upload | 2-3 |
| BR-PUR-001~002 | 采购管理 | FIP-004 §purchase | 1 |
| BR-OUT-001 | 销售开单 | FIP-004 §sale | 1 |
| BR-OUT-002~006 | 出库扩展 | FIP-004 §outbound | 2 |
| BR-OUT-007~010 | 微信生态 | FIP-004 §wechat | 3 |
| BR-INV-001 | 库存维护 | FIP-004 §inventory | 1 |
| BR-INV-002~003 | 库存扩展 | FIP-004 §inventory | 2 |
| BR-FIN-001~006 | 财务管理 | FIP-004 §finance | 2 |
| BR-RPT-001~008 | 统计报表 | FIP-004 §report | 2 |
| BR-GLB-001~005 | 全局功能 | FIP-003 + FIP-005 | 1-3 |

## 评审问题处理状态

以下为需求评审中发现的关键问题及其在技术方案中的处理位置：

| 问题 | 严重级别 | 处理位置 |
|------|----------|----------|
| 采购-入库核对逻辑缺失 | BLOCKER | FIP-004 §purchase 采购核对规则 |
| 销售退货流程缺失 | CRITICAL | FIP-004 §sale 退货流程设计 |
| 状态机跨文档不一致 | CRITICAL | FIP-004 各模块状态机定义 |
| 折扣计算公式矛盾 | CRITICAL | FIP-002 API 规范 / FIP-004 §sale |
| 并发库存扣减方案缺乏 | CRITICAL | FIP-005 并发控制 / FIP-001 库存表设计 |
| Docker 明文密码 | BLOCKER | FIP-006 Docker Secrets 方案 |
| CORS 生产白名单 | BLOCKER | FIP-005 CORS 配置 |
| JWT Token 体积过大 | CRITICAL | FIP-005 JWT 精简设计 |
| 监控方案缺失 | CRITICAL | FIP-006 监控方案 |
| 备份策略不匹配 | CRITICAL | FIP-006 备份策略 |
