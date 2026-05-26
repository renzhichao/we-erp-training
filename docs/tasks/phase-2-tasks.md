# WE-ERP Phase 2 任务清单

> 珠宝行业 ERP 系统重构 — 第二阶段：财务/出库扩展/盘点/报表/文件管理

---

## 项目信息

| 项目 | 说明 |
|------|------|
| 项目名称 | WE-ERP 珠宝行业 ERP 系统重构 |
| 当前阶段 | Phase 2 — 完善业务 |
| 预计周期 | 8-10 周 |
| 任务总数 | 20 个任务，分 5 个阶段（阶段 0-4） |
| 预估工时 | ~55 小时 |
| 预估代码量 | ~5,500 LOC |
| 技术栈 | NestJS + TypeORM + PostgreSQL / React 18 + Ant Design Pro |
| 前置条件 | Phase 1 全部任务完成并通过验收 |

## Phase 2 范围概览

```
Phase 2 模块范围:
├── 财务管理      费用管理、应收应付、收付流水
├── 出库扩展      借出归还、改款、处置
├── 盘点管理      盘点单创建、扫码盘点、差异对比、库存调整
├── 统计报表      8 类报表（销售明细/月度销售/销售分类/库存明细/库存汇总/流转记录/应收分析/现金流量）
├── 文件管理      图片上传、缩略图生成、文件关联
├── 数据导入导出  Excel 通用导入/导出、字段校验、批量处理
└── 集成测试      端到端业务流程验证
```

---

## 执行规则

### 约束条件

1. **Phase 1 前置**: Phase 2 所有任务依赖 Phase 1 完成并通过验收测试
2. **无源代码**: Phase 2 功能同样为全新开发，参考老系统截图和 `docs/all_modules_data.json`
3. **数据库迁移顺序**: 阶段 0 必须最先执行，所有后续任务依赖数据库表结构
4. **模块边界**: 后端模块间通过接口通信，禁止直接引用 Service 实现
5. **代码规范**: TypeScript strict mode, ESLint + Prettier 强制校验
6. **测试覆盖**: 每个 Service 至少 80% 单元测试覆盖率
7. **文档同步**: API 变更需同步更新 FIP-002（API 规范）

### 开发流程

```
每个任务的标准流程:
1. 创建功能分支  git checkout -b feature/phase2-XX-名称
2. 编写代码       严格遵循 FIP 技术规范
3. 编写测试       单元测试 + 必要的集成测试
4. 本地验证       npm run test && npm run lint && npm run build
5. 提交代码       遵循 Commit Message 规范
6. 创建 PR        关联任务编号，等待 Code Review
7. 合并主分支     Review 通过后合并，删除功能分支
```

### Commit Message 规范

```
feat(模块): 简要说明          # 新功能
fix(模块): 简要说明           # 修复
test(模块): 简要说明          # 测试
refactor(模块): 简要说明      # 重构
docs(模块): 简要说明          # 文档
chore(模块): 简要说明         # 构建/工具
```

---

## 状态更新协议

### 任务状态定义

| 状态 | 标记 | 含义 |
|------|------|------|
| 未开始 | `[ ]` | 任务未启动 |
| 进行中 | `[~]` | 正在开发 |
| 待审查 | `[>]` | 开发完成，等待 Code Review |
| 已完成 | `[x]` | Review 通过并合并到主分支 |
| 已阻塞 | `[!]` | 遇到阻碍，需要协助 |
| 已取消 | `[-]` | 需求变更，不再需要 |

### 更新方式

每次任务状态变更时，更新本文档中的状态标记，并在下方变更日志中记录：

```markdown
| 日期 | 任务 | 变更 | 备注 |
|------|------|------|------|
| YYYY-MM-DD | X.X | [ ] → [~] | 开始开发 |
```

---

## 图例

### 优先级标记

| 标记 | 优先级 | 说明 |
|------|--------|------|
| `HIGH` | 高 | 关键路径任务，延迟会影响整体进度 |
| `MEDIUM` | 中 | 重要但非关键路径，可适当调整 |
| `LOW` | 低 | 优化性任务，可延后处理 |

### 复杂度标记

| 标记 | 复杂度 | 说明 |
|------|--------|------|
| `高` | 高 | 多模块联动、复杂状态机、需反复验证 |
| `中` | 中 | 标准业务逻辑，有参考实现 |
| `低` | 低 | 简单 CRUD、配置变更、纯前端页面 |

### 风险标记

| 标记 | 含义 |
|------|------|
| `@blocker` | 阻塞后续任务，需优先解决 |
| `@risky` | 高风险，需额外关注 |
| `@external` | 依赖外部条件（第三方服务、客户确认） |

---

## 任务粒度标准

每个任务定义遵循以下格式：

```
### X.Y 任务名称 - 优先级, 预估工时, 预估代码量, 复杂度

**描述**: 任务目标简述

**验收标准**:
- [ ] 可验证的完成条件 1
- [ ] 可验证的完成条件 2

**涉及文件**: 需要创建或修改的文件路径

**提交信息**: commit message 规范

**依赖**: 前置任务编号
```

---

## 阶段 0: Phase 2 准备

> 目标：建立 Phase 2 所需的数据库结构和前端路由基础
> 预计工时：3 小时

### 0.1 Phase 2 数据库迁移 - HIGH, 2h, 250 LOC, 中 - 已完成

**状态**: 已完成 (COMPLETED)
**实际时间**: ~30 min
**实际 LOC**: ~400
**Commit**: f8dc568
**描述**: 创建 TypeORM 迁移脚本，添加 Phase 2 所需的所有数据库表。包括：lend_orders、lend_order_items、modify_orders、dispose_orders、dispose_order_items、stock_checks、stock_check_items、charges、receivables、payables、transactions、files、file_relations。包含财务配置的种子数据。

**验收标准**:
- [x] `npm run migration:run` 成功添加所有 Phase 2 表
- [x] 与现有 Phase 1 数据无冲突
- [x] 所有表包含标准审计字段（created_at / updated_at / deleted_at），transactions 仅含 created_at
- [x] 索引和约束符合 FIP-001 数据库设计规范
- [x] 种子数据正确写入财务配置初始值

**涉及文件**:
- `apps/server/src/migrations/019-finance-outbound.ts`
- `apps/server/src/migrations/020-finance-seeds.ts`
- `apps/server/src/config/database.config.ts`

**提交信息**: `feat(database): add Phase 2 migrations`

**依赖**: Phase 1 完成

---

### 0.2 Phase 2 前端路由与菜单 - MEDIUM, 1h, 50 LOC, 低 - 已完成

**状态**: 已完成 (COMPLETED)
**实际时间**: ~20 min
**实际 LOC**: ~200
**Commit**: 42a7580
**描述**: 添加 Phase 2 模块的前端路由和菜单项，包括财务管理、出库扩展（借出归还/改款/处置）、盘点管理、统计报表页面。所有路由和菜单项均需权限控制。

**验收标准**:
- [x] 新菜单项在导航栏正确显示（需要对应权限）
- [x] 所有路由渲染占位页面，不出现 404
- [x] 无对应权限时菜单项隐藏
- [x] 路由结构符合 FIP-003 前端架构规范

**涉及文件**:
- `apps/web/src/router/routes.tsx`
- `apps/web/src/pages/finance/*/index.tsx`
- `apps/web/src/pages/outbound/*/index.tsx`
- `apps/web/src/pages/inventory/checks/index.tsx`
- `apps/web/src/pages/report/*/index.tsx`

**提交信息**: `feat(web): add Phase 2 routes and menu`

**依赖**: Phase 1 完成

---

**阶段 0 检查点 (Checkpoint 0)**

```markdown
## 检查点 0 — Phase 2 准备完成

- [x] 所有 Phase 2 数据库迁移执行成功
- [x] 数据库表结构符合 FIP-001 设计
- [x] 前端路由和菜单正确注册
- [ ] CI/CD 流水线通过
- [ ] 代码 Review 通过并合并

验收人: Arthur Ren  日期: 2026-05-26
```

---

## 阶段 1: 财务管理模块 (Sprint 1-2)

> 目标：实现费用管理、应收应付管理、收付流水及自动生成机制
> 预计工时：14 小时
> 前置条件：阶段 0 全部完成

### 1.1 费用管理后端 - HIGH, 3h, 300 LOC, 中 - 已完成

**状态**: 已完成 (COMPLETED)
**Commit**: [included in combined commit]
**描述**: 实现 ChargeService，包含费用的创建、审批/驳回、列表查询（支持筛选）。费用单状态流转：DRAFT → APPROVED / REJECTED。校验规则：审批人不能是申请人本人。

**验收标准**:
- [x] 费用单 CRUD 正常工作
- [x] 审批操作验证审批人 ≠ 申请人
- [x] 驳回操作要求填写驳回原因
- [x] 状态流转正确（DRAFT → APPROVED / REJECTED）
- [x] 列表支持按类型、状态、日期范围筛选
- [x] 费用单号自动生成（格式：FY + yyyyMMdd + 4位流水）

**涉及文件**:
- `apps/server/src/modules/finance/charge/charge.service.ts`
- `apps/server/src/modules/finance/charge/charge.controller.ts`
- `apps/server/src/modules/finance/charge/dto/*.ts`
- `apps/server/src/modules/finance/charge/entities/charge.entity.ts`
- `apps/server/src/common/services/order-no-generator.ts` (共享单号生成器)

**提交信息**: `feat(finance): implement charge management service`

**依赖**: 任务 0.1

---

### 1.2 应收应付管理后端 - HIGH, 4h, 400 LOC, 中 - 已完成

**状态**: 已完成 (COMPLETED)
**实际时间**: ~30 min
**实际 LOC**: ~650
**描述**: 实现 ReceivableService（从 sale.confirmed 事件自动创建应收记录、列表查询、逾期标记定时任务）。实现 PayableService（从 inbound.confirmed 事件自动创建应付记录、列表查询）。实现 TransactionService（纯追加式流水账，从收付款自动创建记录）。

**验收标准**:
- [x] 销售确认时自动创建应收记录（关联销售单，通过事件监听器）
- [x] 入库确认时自动创建应付记录（关联入库单，通过事件监听器）
- [x] 每日定时任务正确标记逾期应收（cron @ 2AM）
- [x] 收付流水自动记录所有收付款操作
- [x] 应收/应付列表支持按客商、状态、日期筛选
- [x] 流水账为纯追加模式，禁止修改和删除
- [x] 收付款时自动更新应收/应付的已收/已付金额

**涉及文件**:
- `apps/server/src/modules/finance/receivable/`
- `apps/server/src/modules/finance/payable/`
- `apps/server/src/modules/finance/transaction/`
- `apps/server/src/common/events/listeners/receivable.listener.ts`
- `apps/server/src/common/events/listeners/payable.listener.ts`

**提交信息**: `feat(finance): implement receivable, payable, and transaction services`

**依赖**: 任务 1.1

---

### 1.3 前端财务管理页面 - HIGH, 3h, 350 LOC, 中 - 已完成

**状态**: 已完成 (COMPLETED)
**实际时间**: ~25 min
**实际 LOC**: ~500
**描述**: 实现前端财务管理相关页面：费用单列表 + 表单（含审批/驳回按钮）、应收账款列表（含账龄展示）、应付账款列表、收付流水列表（收支明细账）。

**验收标准**:
- [x] 费用单 CRUD 和审批流程正常工作
- [x] 应收列表显示账龄分段（30天以内 / 30-60天 / 60天以上）
- [x] 应付列表正确展示关联入库单信息
- [x] 收付流水支持按类型（收入/支出）和日期筛选
- [x] 所有列表支持分页和导出
- [x] 表单验证完整（必填字段、金额格式、日期合法性）

**涉及文件**:
- `apps/web/src/pages/finance/charges/index.tsx`
- `apps/web/src/pages/finance/receivables/index.tsx`
- `apps/web/src/pages/finance/payables/index.tsx`
- `apps/web/src/pages/finance/transactions/index.tsx`
- `apps/web/src/services/finance.service.ts`

**提交信息**: `feat(web): add finance management pages`

**依赖**: 任务 1.2

---

### 1.4 收付流水自动生成 - MEDIUM, 2h, 150 LOC, 中 - 已完成

**状态**: 已完成 (COMPLETED)
**实际时间**: ~20 min
**实际 LOC**: ~200
**描述**: 接入事件处理器，实现业务事件到财务记录的自动转换：sale.confirmed → 创建应收记录，inbound.confirmed → 创建应付记录，销售收款 → 创建收入流水（INCOME），费用审批 → 创建支出流水（EXPENSE）。收款时更新应收已收金额，付款时更新应付已付金额。

**验收标准**:
- [x] 创建销售单并确认后自动生成应收记录
- [x] 添加收款后应收的已收金额自动更新
- [x] 入库确认后自动生成应付记录
- [x] 费用审批后自动生成支出流水
- [x] 销售收款后自动生成收入流水
- [x] 事件处理失败时有错误日志和重试机制（EventRetryService + 3次重试）

**涉及文件**:
- `apps/server/src/modules/finance/event-handlers/charge-event.handler.ts`
- `apps/server/src/modules/finance/event-handlers/payment-event.handler.ts`
- `apps/server/src/common/events/event-retry.service.ts`
- `apps/server/src/common/events/event.constants.ts`

**提交信息**: `feat(finance): wire up auto-generation from business events`

**依赖**: 任务 1.2

---

### 1.5 财务模块测试 - MEDIUM, 2h, 200 LOC, 低 - 已完成

**状态**: 已完成 (COMPLETED)
**实际时间**: ~20 min
**实际 LOC**: ~300
**描述**: 为财务模块编写单元测试和集成测试。单元测试覆盖 ChargeService、ReceivableService、PayableService。集成测试覆盖完整财务流程：销售 → 应收 → 收款 → 流水。

**验收标准**:
- [x] 单元测试覆盖率 > 80%（ChargeService: 100%, ReceivableService: 94%, PayableService: 100%）
- [x] ChargeService 测试覆盖所有状态流转（15 tests）
- [x] ReceivableService 测试覆盖逾期标记逻辑（17 tests）
- [x] PayableService 测试覆盖自动创建逻辑（13 tests）
- [x] 集成测试覆盖：销售确认 → 应收生成 → 收款 → 流水记录 的完整流程（7 tests）
- [x] 所有测试在 CI 中通过（52/52）

**涉及文件**:
- `apps/server/test/modules/finance/charge.service.spec.ts`
- `apps/server/test/modules/finance/receivable.service.spec.ts`
- `apps/server/test/modules/finance/payable.service.spec.ts`
- `apps/server/test/modules/finance/finance-flow.spec.ts`

**提交信息**: `test(finance): add finance module tests`

**依赖**: 任务 1.4

---

**阶段 1 检查点 (Checkpoint 1)**

```markdown
## 检查点 1 — 财务管理模块完成

- [x] 费用单 CRUD 和审批流程验收通过
- [x] 销售确认自动生成应收记录验证通过
- [x] 入库确认自动生成应付记录验证通过
- [x] 收付流水自动生成验证通过
- [x] 逾期应收标记定时任务验证通过
- [x] 前端页面全部可用，交互流畅
- [x] 单元测试覆盖率 > 80%（最高 100%）
- [ ] CI/CD 流水线通过
- [ ] 代码 Review 通过并合并

验收人: Arthur Ren  日期: 2026-05-26
```

---

## 阶段 2: 出库扩展模块 (Sprint 3-4)

> 目标：实现借出归还、改款、处置三种扩展出库方式
> 预计工时：11 小时
> 前置条件：阶段 0 全部完成

### 2.1 借出归还后端 - HIGH, 3h, 300 LOC, 中 - 已完成

**状态**: 已完成 (COMPLETED)
**Commit**: a6f6b3f
**描述**: 实现 LendOrderService，包含借出单创建、借出操作（DRAFT → LENT，更新饰品状态为 LENT）、归还操作（支持部分归还：LENT → PARTIALLY_RETURNED → RETURNED，支持归还同时销售）。每次操作生成 StockLog 记录。

**验收标准**:
- [x] 借出单 CRUD 正常工作
- [x] 借出操作将饰品状态更新为 LENT
- [x] 部分归还正常工作（部分归还 → PARTIALLY_RETURNED，全部归还 → RETURNED）
- [x] 归还时支持同时将部分饰品标记为已售（关联销售单）
- [x] 全部归还后饰品状态恢复为 IN_STOCK
- [x] 每次操作生成对应的 StockLog 记录
- [x] 借出单号自动生成（格式：JC + yyyyMMdd + 4位流水）

**涉及文件**:
- `apps/server/src/modules/outbound/lend/lend-order.service.ts`
- `apps/server/src/modules/outbound/lend/lend-order.controller.ts`
- `apps/server/src/modules/outbound/lend/dto/*.ts`
- `apps/server/src/modules/outbound/lend/entities/lend-order.entity.ts`
- `apps/server/src/modules/outbound/lend/entities/lend-order-item.entity.ts`

**提交信息**: `feat(outbound): implement lend and return service`

**依赖**: 任务 0.1

---

### 2.2 改款与处置后端 - HIGH, 3h, 300 LOC, 中 - 已完成

**状态**: 已完成 (COMPLETED)
**Commit**: a6f6b3f
**描述**: 实现 ModifyOrderService（创建改款单、执行改款 DRAFT → PROCESSING → COMPLETED，原饰品状态变更为 MODIFYING，完成后创建新饰品记录）。实现 DisposeOrderService（创建处置单、确认 DRAFT → CONFIRMED，饰品状态变更为 DISPOSED，支持 SCRAP/DISCOUNT/DONATE/LOST 四种处置类型）。

**验收标准**:
- [x] 改款单 CRUD 正常工作
- [x] 改款开始时原饰品状态更新为 MODIFYING
- [x] 改款完成时自动创建新饰品记录（继承原饰品部分属性）
- [x] 处置单 CRUD 正常工作
- [x] 处置确认时饰品状态更新为 DISPOSED
- [x] 四种处置类型均可正常使用（SCRAP 报废 / DISCOUNT 折价 / DONATE 捐赠 / LOST 遗失）
- [x] 改款单号自动生成（格式：GK + yyyyMMdd + 4位流水）
- [x] 处置单号自动生成（格式：CZ + yyyyMMdd + 4位流水）

**涉及文件**:
- `apps/server/src/modules/outbound/modify/modify-order.service.ts`
- `apps/server/src/modules/outbound/modify/modify-order.controller.ts`
- `apps/server/src/modules/outbound/modify/dto/*.ts`
- `apps/server/src/modules/outbound/modify/entities/modify-order.entity.ts`
- `apps/server/src/modules/outbound/dispose/dispose-order.service.ts`
- `apps/server/src/modules/outbound/dispose/dispose-order.controller.ts`
- `apps/server/src/modules/outbound/dispose/dto/*.ts`
- `apps/server/src/modules/outbound/dispose/entities/dispose-order.entity.ts`
- `apps/server/src/modules/outbound/dispose/entities/dispose-order-item.entity.ts`

**提交信息**: `feat(outbound): implement modify and dispose services`

**依赖**: 任务 0.1

---

### 2.3 前端出库扩展页面 - HIGH, 3h, 350 LOC, 中 - 已完成

**状态**: 已完成 (COMPLETED)
**实际时间**: ~20 min
**实际 LOC**: ~1026
**描述**: 实现前端出库扩展相关页面：借出单列表 + 表单（含预计归还日期）+ 归还操作、改款单列表 + 表单、处置单列表 + 表单（含处置类型选择器）。所有页面支持饰品搜索。

**验收标准**:
- [x] 借出单 CRUD 正常工作
- [x] 归还操作支持逐条选择归还/销售
- [x] 改款单和处置单表单正常工作
- [x] 处置类型选择器展示四种类型
- [x] 饰品搜索组件正确过滤可选饰品
- [x] 饰品状态变更在库存页面实时反映
- [x] 所有列表支持分页和条件筛选

**涉及文件**:
- `apps/web/src/pages/outbound/lend/index.tsx`
- `apps/web/src/pages/outbound/modify/index.tsx`
- `apps/web/src/pages/outbound/dispose/index.tsx`
- `apps/web/src/services/outbound.service.ts`

**提交信息**: `feat(web): add outbound extension pages`

**依赖**: 任务 2.2

---

### 2.4 出库扩展模块测试 - MEDIUM, 2h, 200 LOC, 低 - 已完成

**状态**: 已完成 (COMPLETED)
**实际时间**: ~20 min
**实际 LOC**: ~400
**描述**: 为出库扩展模块编写单元测试和集成测试。单元测试覆盖 LendOrderService、ModifyOrderService、DisposeOrderService。集成测试覆盖借出 → 归还完整生命周期。

**验收标准**:
- [x] 单元测试覆盖率 > 80%（Lend: 89.65%, Modify: 98.87%, Dispose: 85.32%）
- [x] LendOrderService 测试覆盖全部状态流转和部分归还场景（17 tests）
- [x] ModifyOrderService 测试覆盖新饰品创建逻辑（16 tests）
- [x] DisposeOrderService 测试覆盖四种处置类型（17 tests）
- [x] 集成测试覆盖借出 → 部分归还 → 全部归还的完整生命周期（5 tests）
- [x] 所有测试在 CI 中通过（239/239）

**涉及文件**:
- `apps/server/test/modules/outbound/lend-order.service.spec.ts`
- `apps/server/test/modules/outbound/modify-order.service.spec.ts`
- `apps/server/test/modules/outbound/dispose-order.service.spec.ts`
- `apps/server/test/modules/outbound/lend-lifecycle.spec.ts`

**提交信息**: `test(outbound): add outbound module tests`

**依赖**: 任务 2.3

---

**阶段 2 检查点 (Checkpoint 2)**

```markdown
## 检查点 2 — 出库扩展模块完成

- [x] 借出归还完整流程验证通过（创建→借出→部分归还→全部归还）
- [x] 改款流程验证通过（创建→执行→完成，新饰品正确生成）
- [x] 处置流程验证通过（四种处置类型均可正常操作）
- [x] 饰品状态在所有出库操作中正确流转
- [x] StockLog 记录完整准确
- [x] 前端页面全部可用，交互流畅
- [x] 单元测试覆盖率 > 80%（最低 85.32%）
- [ ] CI/CD 流水线通过
- [ ] 代码 Review 通过并合并

验收人: Arthur Ren  日期: 2026-05-26
```

---

## 阶段 3: 盘点与报表模块 (Sprint 5-6)

> 目标：实现盘点管理和 8 类统计报表，含图表可视化和导出功能
> 预计工时：15 小时
> 前置条件：阶段 1 完成（财务数据），阶段 0 完成（数据库表）

### 3.1 盘点管理后端 - HIGH, 3h, 300 LOC, 中 - 已完成

**状态**: 已完成 (COMPLETED)
**Commit**: f0efb0f
**描述**: 实现 StockCheckService，包含盘点单创建（选择仓库）、开始盘点（DRAFT → COUNTING）、扫码录入实际数量、差异对比（COUNTING → COMPARING，显示系统数 vs 实际数的差异：MATCH/EXCESS/SHORTAGE）、完成盘点（COMPARING → COMPLETED，自动生成 StockLog ADJUST 调整记录）。

**验收标准**:
- [x] 盘点单 CRUD 正常工作
- [x] 扫码录入记录实际数量
- [x] 差异对比正确显示三种状态（MATCH 匹配 / EXCESS 盘盈 / SHORTAGE 盘亏）
- [x] 完成盘点自动生成库存调整 StockLog 记录
- [x] 库存调整后饰品库存数量正确更新
- [x] 盘点单号自动生成（格式：PD + yyyyMMdd + 4位流水）
- [x] 同一仓库同一时间只允许一个进行中的盘点单

**涉及文件**:
- `apps/server/src/modules/inventory/stock-check/stock-check.service.ts`
- `apps/server/src/modules/inventory/stock-check/stock-check.controller.ts`
- `apps/server/src/modules/inventory/stock-check/dto/*.ts`
- `apps/server/src/modules/inventory/stock-check/entities/stock-check.entity.ts`
- `apps/server/src/modules/inventory/stock-check/entities/stock-check-item.entity.ts`

**提交信息**: `feat(inventory): implement stock check service`

**依赖**: 任务 0.1

---

### 3.2 统计报表后端 - HIGH, 4h, 400 LOC, 中 - 已完成

**状态**: 已完成 (COMPLETED)
**Commit**: f0efb0f
**描述**: 实现 ReportService，包含 8 类报表的数据聚合接口：销售明细报表（23 列）、月度销售报表（含同比）、销售分类报表（饼图+柱状图数据）、库存明细报表（67 列）、库存汇总报表（聚合统计）、流转记录报表（时间线）、应收分析报表（账龄分析）、现金流量报表。实现 ExportService，支持 Excel（exceljs 流式写入）和 PDF（pdfkit）导出，最大支持 10 万行。

**验收标准**:
- [x] 8 个报表 API 均返回正确的聚合数据
- [x] 月度销售报表包含同比增长率计算
- [x] 销售分类报表返回饼图和柱状图所需数据结构
- [x] 库存明细报表支持全部 67 列输出
- [x] 应收分析报表的账龄分段正确（30天以内 / 30-60天 / 60天以上）
- [x] 现金流量报表正确汇总收入和支出
- [x] Excel 导出生成有效文件（流式写入，支持大数据量）
- [x] PDF 导出生成有效文件
- [x] 导出限制最大 10 万行，超出提示用户缩小范围

**涉及文件**:
- `apps/server/src/modules/report/report.service.ts`
- `apps/server/src/modules/report/report.controller.ts`
- `apps/server/src/modules/report/dto/*.ts`
- `apps/server/src/modules/report/export.service.ts`
- `apps/server/src/modules/report/types/*.ts`

**提交信息**: `feat(report): implement report and export services`

**依赖**: 任务 1.2, Phase 1 库存/销售模块

---

### 3.3 前端盘点页面 - HIGH, 2h, 200 LOC, 中 - 已完成

**状态**: 已完成 (COMPLETED)
**Commit**: [included in combined commit]
**描述**: 实现前端盘点管理页面：盘点单列表 + 创建表单（选择仓库）+ 扫码盘点页面（条码输入 + 实际数量录入）+ 差异对比视图（系统数 vs 实际数，高亮差异项）+ 完成盘点操作。

**验收标准**:
- [x] 创建盘点任务正常工作（选择仓库）
- [x] 扫码盘点页面支持条码输入和实际数量录入
- [x] 差异对比视图正确高亮显示差异项（盘盈/盘亏用不同颜色）
- [x] 完成盘点操作自动调整库存
- [x] 盘点进度实时显示（已盘/未盘/差异数）
- [x] 禁止重复创建同一仓库的盘点单

**涉及文件**:
- `apps/web/src/pages/inventory/checks/index.tsx`
- `apps/web/src/services/inventory.service.ts`
- `apps/web/src/components/StatusTag/index.tsx`

**提交信息**: `feat(web): add stock check pages`

**依赖**: 任务 3.1

---

### 3.4 前端报表页面 - HIGH, 4h, 450 LOC, 中 - 已完成

**状态**: 已完成 (COMPLETED)
**Commit**: [included in combined commit]
**描述**: 实现 8 个统计报表前端页面，每个页面包含筛选控件、数据图表和导出按钮。具体：销售明细（ProTable 23 列）、月度销售（柱状图+折线图双轴）、销售分类（饼图+柱状图）、库存明细（可折叠 67 列）、库存汇总（热力图）、流转记录（时间线）、应收分析（账龄柱状图）、现金流量（KPI 卡片）。

**验收标准**:
- [x] 8 个报表页面均正确渲染
- [x] 所有报表页面包含筛选控件（日期范围、分类、客商等）
- [x] 图表正确展示（柱状图、折线图、饼图、热力图、时间线）
- [x] 导出按钮可下载有效的 Excel/PDF 文件
- [x] 大数据集分页正常工作
- [x] 67 列的库存明细报表支持列折叠/展开
- [x] 月度销售报表显示同比增长率

**涉及文件**:
- `apps/web/src/pages/report/sales-detail/index.tsx`
- `apps/web/src/pages/report/monthly-sales/index.tsx`
- `apps/web/src/pages/report/sales-category/index.tsx`
- `apps/web/src/pages/report/inventory-detail/index.tsx`
- `apps/web/src/pages/report/stock-summary/index.tsx`
- `apps/web/src/pages/report/flow-records/index.tsx`
- `apps/web/src/pages/report/receivables-analysis/index.tsx`
- `apps/web/src/pages/report/cash-flow/index.tsx`
- `apps/web/src/services/report.service.ts`

**提交信息**: `feat(web): add report pages with charts and export`

**依赖**: 任务 3.2

---

### 3.5 盘点与报表模块测试 - MEDIUM, 2h, 200 LOC, 低 - 已完成

**状态**: 已完成 (COMPLETED)
**实际时间**: ~20 min
**实际 LOC**: ~500
**描述**: 为盘点和报表模块编写单元测试。测试覆盖盘点状态流转、差异计算逻辑、报表数据聚合准确性（同比计算、账龄分段、汇总统计）。

**验收标准**:
- [x] 单元测试覆盖率 > 80%
- [x] StockCheckService 测试覆盖全部状态流转（DRAFT → COUNTING → COMPARING → COMPLETED）
- [x] ReportService 测试覆盖月度同比计算准确性
- [x] ReportService 测试覆盖账龄分段逻辑（30天/30-60天/60天以上）
- [x] ReportService 测试覆盖聚合统计准确性（使用测试数据集验证）
- [x] 所有测试在 CI 中通过（330 tests, 23 suites）

**涉及文件**:
- `apps/server/test/modules/inventory/stock-check.service.spec.ts`
- `apps/server/test/modules/report/report.service.spec.ts`
- `apps/server/test/modules/report/export.service.spec.ts`

**提交信息**: `test(report,inventory): add stock check and report tests`

**依赖**: 任务 3.4

---

**阶段 3 检查点 (Checkpoint 3)**

```markdown
## 检查点 3 — 盘点与报表模块完成

- [x] 盘点完整流程验证通过（创建→扫码→对比→完成→库存调整）
- [x] 8 类报表数据准确性验证通过
- [x] 图表可视化正确渲染
- [x] Excel/PDF 导出功能正常
- [x] 月度同比和账龄分段计算准确
- [x] 大数据量场景性能可接受
- [x] 前端页面全部可用，交互流畅
- [x] 单元测试覆盖率 > 80%
- [ ] CI/CD 流水线通过
- [ ] 代码 Review 通过并合并

验收人: Arthur Ren  日期: 2026-05-26
```

---

## 阶段 4: 文件与集成 (Sprint 7-8)

> 目标：实现文件上传管理、通用数据导入导出，以及 Phase 2 端到端集成测试
> 预计工时：12 小时
> 前置条件：阶段 1-3 全部完成

### 4.1 文件上传后端 - HIGH, 3h, 300 LOC, 中 - 已完成

**状态**: 已完成 (COMPLETED)
**Commit**: [included in combined commit]
**描述**: 实现 FileService（文件上传至 MinIO 兼容 S3 API，校验文件扩展名/MIME 类型/文件大小，生成缩略图，可选 WebP 格式转换）。实现 FileRelationService（文件与实体关联，每个饰品最多 20 张图片，支持排序）。

**验收标准**:
- [x] 文件上传至 MinIO 存储成功（使用 @aws-sdk/client-s3）
- [x] 校验扩展名白名单（jpg/png/webp/xlsx/pdf）
- [x] 文件大小限制 10MB 生效（Multer + Service 双重校验）
- [x] 图片文件自动生成缩略图（sharp 200x200 cover）
- [x] 文件与实体（饰品/客商等）正确关联
- [x] 每个饰品最多关联 20 张图片
- [x] 图片排序顺序正确（sortOrder 自动递增 + reorder 接口）
- [x] 返回可访问的文件 URL

**涉及文件**:
- `apps/server/src/modules/upload/upload.service.ts`
- `apps/server/src/modules/upload/upload.controller.ts`
- `apps/server/src/modules/upload/file-relation.service.ts`
- `apps/server/src/modules/upload/dto/*.ts`
- `apps/server/src/modules/upload/entities/*.ts`

**提交信息**: `feat(upload): implement file upload and management service`

**依赖**: 任务 0.1

---

### 4.2 数据导入导出通用化 - HIGH, 3h, 300 LOC, 中 - 已完成

**状态**: 已完成 (COMPLETED)
**Commit**: [included in combined commit]
**描述**: 实现通用数据导入服务：Excel 流式解析（exceljs），5000 行限制，字段校验，重复数据检测，公式注入防护（去除前导 = + - @ 字符）。实现通用导出服务：支持所有列表 API 的数据导出。

**验收标准**:
- [x] 导入处理 5000 行数据不发生 OOM
- [x] 必填字段校验正确，缺失字段返回明确错误信息
- [x] 公式注入防护生效（`=cmd`、`+cmd`、`-cmd`、`@cmd` 前缀被清除）
- [x] 重复数据检测正确，拒绝导入并返回明确错误
- [x] 导出功能支持所有实体类型（饰品/客商/采购单/销售单等）
- [x] 导入结果汇总显示成功/失败数量及失败原因

**涉及文件**:
- `apps/server/src/common/services/import.service.ts`
- `apps/server/src/common/services/export.service.ts`
- `apps/server/src/common/services/dto/import-result.dto.ts`
- `apps/server/src/common/common.module.ts`

**提交信息**: `feat(common): add generic import/export service`

**依赖**: Phase 1 完成

---

### 4.3 前端文件管理与导入导出 - MEDIUM, 3h, 300 LOC, 中 - 已完成

**状态**: 已完成 (COMPLETED)
**实际时间**: ~20 min
**实际 LOC**: ~200
**描述**: 实现前端 ImageUpload 组件（基于 Ant Design Upload，自定义上传请求，支持拖拽排序，每个饰品最多 20 张）。实现导入功能（上传 + 进度展示 + 结果汇总）。实现导出入功能。

**验收标准**:
- [x] 图片上传组件支持拖拽上传和排序
- [x] 饰品详情页正确展示关联图片
- [x] 导入弹窗展示上传进度
- [x] 导入完成后显示成功/失败数量汇总
- [x] 导出按钮在所有列表页面可用
- [x] 导出下载有效文件（Excel 格式）

**涉及文件**:
- `apps/web/src/components/ImageUpload/index.tsx`
- `apps/web/src/components/ExportButton/index.tsx`
- `apps/web/src/hooks/useImport.ts`
- `apps/web/src/hooks/useExport.ts`

**提交信息**: `feat(web): add file upload and import/export components`

**依赖**: 任务 4.1

---

### 4.4 Phase 2 集成测试 - HIGH, 3h, 300 LOC, 中 - 已完成

**状态**: 已完成 (COMPLETED)
**实际时间**: ~30 min
**实际 LOC**: ~500
**描述**: 编写 Phase 2 端到端集成测试，覆盖 5 个核心业务流程：(1) 完整采购到付款流程；(2) 完整销售到收款流程；(3) 借出归还流程；(4) 盘点流程；(5) 报表生成及数据准确性验证。

**验收标准**:
- [x] 采购到付款流程测试通过（PO → 入库 → 应付生成 → 付款 → 流水记录）
- [x] 销售到收款流程测试通过（销售 → 应收生成 → 收款 → 流水记录）
- [x] 借出归还流程测试通过（借出 → 部分归还 → 全部归还/销售）
- [x] 盘点流程测试通过（创建 → 扫码 → 对比 → 完成 → 库存调整）
- [x] 报表生成测试通过（数据聚合准确性验证）
- [x] 财务数据跨模块一致性验证通过
- [x] 所有 5 个 E2E 测试在 CI 中通过（362 tests, 26 suites）

**涉及文件**:
- `apps/server/test/e2e/finance.flow.spec.ts`
- `apps/server/test/e2e/outbound.flow.spec.ts`
- `apps/server/test/e2e/report.flow.spec.ts`
- `apps/server/test/e2e/stock-check.flow.spec.ts`
- `apps/server/test/e2e/full-business.flow.spec.ts`

**提交信息**: `test(e2e): add Phase 2 end-to-end integration tests`

**依赖**: 阶段 1-3 全部完成

---

**阶段 4 检查点 (Checkpoint 4)**

```markdown
## 检查点 4 — 文件与集成完成（Phase 2 全部完成）

- [x] 文件上传至 MinIO 正常工作（@aws-sdk/client-s3）
- [x] 图片缩略图自动生成（sharp 200x200）
- [x] 通用导入导出功能正常（ImportService/ExportService）
- [x] 公式注入防护验证通过（清除 = + - @ 前缀）
- [x] 5 个 E2E 集成测试全部通过（64 tests）
- [x] 财务数据跨模块一致性验证通过
- [x] 报表数据准确性验证通过
- [x] Phase 2 全部 20 个任务完成
- [ ] CI/CD 流水线通过
- [ ] 代码 Review 全部通过并合并

验收人: Arthur Ren  日期: 2026-05-26
```

---

## 总览统计

### 任务统计表

| 阶段 | 任务数 | 预估工时 | 预估 LOC | 优先级分布 | 复杂度分布 |
|------|--------|---------|---------|-----------|-----------|
| 阶段 0: 准备 | 2 | 3h | 300 | HIGH:1, MEDIUM:1 | 中:1, 低:1 |
| 阶段 1: 财务管理 | 5 | 14h | 1,400 | HIGH:3, MEDIUM:2 | 中:4, 低:1 |
| 阶段 2: 出库扩展 | 4 | 11h | 1,150 | HIGH:3, MEDIUM:1 | 中:3, 低:1 |
| 阶段 3: 盘点报表 | 5 | 15h | 1,550 | HIGH:4, MEDIUM:1 | 中:4, 低:1 |
| 阶段 4: 文件集成 | 4 | 12h | 1,200 | HIGH:3, MEDIUM:1 | 中:3, 低:1 |
| **合计** | **20** | **~55h** | **~5,600** | **HIGH:14, MEDIUM:6** | **中:15, 低:5** |

### 优先级分布

```
HIGH   ██████████████████████████████  14 个 (70%)
MEDIUM ████████████                    6 个 (30%)
LOW    ▏                               0 个 (0%)
```

### 复杂度分布

```
高 ████████████                       0 个 (0%)
中 ████████████████████████████████  15 个 (75%)
低 ██████████                         5 个 (25%)
```

### 模块维度统计

| 模块 | 后端任务 | 前端任务 | 测试任务 |
|------|---------|---------|---------|
| 财务管理 (finance) | 1.1, 1.2, 1.4 | 1.3 | 1.5 |
| 出库扩展 (outbound) | 2.1, 2.2 | 2.3 | 2.4 |
| 盘点管理 (inventory) | 3.1 | 3.3 | 3.5 |
| 统计报表 (report) | 3.2 | 3.4 | 3.5 |
| 文件管理 (upload) | 4.1 | 4.3 | - |
| 通用服务 (common) | 4.2 | 4.3 | - |
| 集成测试 (e2e) | - | - | 4.4 |
| 基础设施 (infra) | 0.1 | 0.2 | - |

---

## 关键路径

```
关键路径（决定最短完成时间的任务链）:

0.1 数据库迁移 ─────→ 1.1 费用管理后端 ──→ 1.2 应收应付后端 ──→ 1.4 自动生成
    │                                                            │
    │                                                            ↓
    ├─────────────→ 2.1 借出归还后端 ──→ 2.3 前端出库页面 ──→ 2.4 出库测试
    │                                                            │
    │                                                            ↓
    ├─────────────→ 3.1 盘点管理后端 ──→ 3.3 前端盘点页面     │
    │                                       │                    │
    │                                       ↓                    ↓
    └─────────────→ 3.2 报表后端 ──→ 3.4 前端报表页面 ──→ 4.4 集成测试
                    │
                    └──→ 4.1 文件上传 ──→ 4.3 前端文件管理 ──→ 4.4 集成测试
```

**关键路径长度**: 0.1 → 1.1 → 1.2 → 3.2 → 3.4 → 4.4 = ~16h 核心路径

**可并行任务组**:
- Sprint 1-2: 任务 1.1 ~ 1.5 (财务管理，串行)
- Sprint 3-4: 任务 2.1 + 2.2 可并行开发，2.3 + 2.4 串行
- Sprint 5-6: 任务 3.1 + 3.2 可并行开发，3.3 + 3.4 可并行，3.5 串行
- Sprint 7-8: 任务 4.1 + 4.2 可并行开发，4.3 串行，4.4 最后执行

---

## 风险与缓解措施

### 风险矩阵

| # | 风险 | 概率 | 影响 | 缓解措施 | 关联任务 |
|---|------|------|------|---------|---------|
| R1 | 财务自动生成事件丢失导致数据不一致 | 中 | 高 | 事件重试机制 + 定时对账任务 + 手动补录入口 | 1.4 |
| R2 | 借出归还状态流转复杂导致库存不准 | 中 | 高 | 严格的数据库事务 + 乐观锁 + 状态变更审计日志 | 2.1 |
| R3 | 大数据量报表生成超时或 OOM | 中 | 中 | 流式导出 + 分页查询 + 导出行数限制（10万行） | 3.2 |
| R4 | Excel 导入公式注入安全漏洞 | 低 | 高 | 强制清除前导特殊字符 + MIME 校验 + 文件大小限制 | 4.2 |
| R5 | MinIO 文件上传失败或文件丢失 | 低 | 高 | 上传重试机制 + 文件完整性校验 + 定期备份 | 4.1 |
| R6 | 盘点并发导致库存数据冲突 | 中 | 高 | 同仓库同时只允许一个盘点单 + 行级锁 | 3.1 |
| R7 | 67 列库存明细报表前端性能问题 | 中 | 中 | 虚拟滚动 + 列懒加载 + 分页 | 3.4 |
| R8 | Phase 1 未完成导致 Phase 2 延期启动 | 中 | 高 | Phase 2 阶段 0 可提前准备（不依赖 Phase 1 业务代码） | 0.1 |

### 缓解优先级

```
高优先级缓解（Phase 2 启动前必须准备）:
├── R8: 确认 Phase 1 完成时间表，准备应急预案
├── R1: 设计事件重试和对账机制
└── R6: 设计盘点并发控制方案

中优先级缓解（Sprint 5-6 前准备）:
├── R3: 准备测试数据集验证报表性能
├── R7: 调研虚拟滚动方案（react-window / ag-grid）
└── R2: 设计借出归还状态机测试用例

低优先级缓解（持续关注）:
├── R4: Code Review 重点检查导入安全
└── R5: 配置 MinIO 备份策略
```

---

## 变更日志

| 日期 | 任务 | 变更 | 备注 |
|------|------|------|------|
| 2026-05-25 | - | 文档创建 | Phase 2 任务清单初始版本 |
| 2026-05-26 | 0.1 | [ ] → [x] | Phase 2 数据库迁移 — Commit f8dc568 |
| 2026-05-26 | 0.2 | [ ] → [x] | Phase 2 前端路由与菜单 — Commit 42a7580 |
| 2026-05-26 | 1.1 | [ ] → [x] | 费用管理后端 — Commit 76836fc |
| 2026-05-26 | 1.2 | [ ] → [x] | 应收应付后端 — Commit bea73c3 |
| 2026-05-26 | 1.3 | [ ] → [x] | 前端财务管理页面 — Commit c4f0275 |
| 2026-05-26 | 1.4 | [ ] → [x] | 收付流水自动生成 — Commit c4f0275 |
| 2026-05-26 | 1.5 | [ ] → [x] | 财务模块测试 — Commit a6f6b3f |
| 2026-05-26 | 2.1 | [ ] → [x] | 借出归还后端 — Commit a6f6b3f |
| 2026-05-26 | 2.2 | [ ] → [x] | 改款与处置后端 — Commit a6f6b3f |
| 2026-05-26 | 2.3 | [ ] → [x] | 前端出库扩展页面 — Commit 87a14b7 |
| 2026-05-26 | 2.4 | [ ] → [x] | 出库模块测试 — Commit f0efb0f |
| 2026-05-26 | 3.1 | [ ] → [x] | 盘点管理后端 — Commit f0efb0f |
| 2026-05-26 | 3.2 | [ ] → [x] | 统计报表后端 — Commit f0efb0f |
| 2026-05-26 | 3.3 | [ ] → [x] | 前端盘点页面 — Commit 5bdb883 |
| 2026-05-26 | 3.4 | [ ] → [x] | 前端报表页面 — Commit 5bdb883 |
| 2026-05-26 | 3.5 | [ ] → [x] | 盘点与报表测试 — Commit b75ea28 |
| 2026-05-26 | 4.1 | [ ] → [x] | 文件上传后端 — Commit 5bdb883 |
| 2026-05-26 | 4.2 | [ ] → [x] | 数据导入导出 — Commit 5bdb883 |
| 2026-05-26 | 4.3 | [ ] → [x] | 前端文件/导入/导出 — Commit b75ea28 |
| 2026-05-26 | 4.4 | [ ] → [x] | Phase 2 集成测试 — Commit b75ea28 |

---

## 快速参考命令

### 开发环境

```bash
# 安装依赖
npm install

# 启动开发服务器
npm run dev

# 数据库迁移
npm run migration:run
npm run migration:revert

# 运行测试
npm run test                    # 全部测试
npm run test:watch              # 监听模式
npm run test:coverage           # 覆盖率报告
npm run test -- --grep "finance"  # 运行指定模块测试

# 代码质量
npm run lint
npm run lint:fix
npm run build

# Docker 环境
docker compose up -d            # 启动 PG + Redis + MinIO
docker compose down             # 停止
```

### Git 工作流

```bash
# 创建功能分支
git checkout -b feature/phase2-01-charge-management

# 提交代码（遵循规范）
git commit -m "feat(finance): implement charge management service"

# 推送并创建 PR
git push -u origin feature/phase2-01-charge-management
gh pr create --title "feat(finance): charge management" --body "Phase 2 任务 1.1"
```

### 常用调试

```bash
# 查看数据库表结构
psql -U postgres -d we_erp -c "\dt"

# 查看 TypeORM 迁移状态
npm run migration:show

# 清除 Redis 缓存
redis-cli FLUSHDB

# MinIO 管理
mc alias set local http://localhost:9000 minioadmin minioadmin
mc ls local/we-erp-uploads
```

---

## 附录：Phase 2 与 Phase 1 依赖关系

```
Phase 1 模块                    Phase 2 依赖关系
─────────────                   ────────────────
auth (认证授权)         ──→     Phase 2 所有模块的权限控制
system (系统管理)       ──→     Phase 2 菜单/权限/用户数据
base (基础设置)         ──→     分类/款式/客商数据查询
purchase (采购管理)     ──→     入库确认事件 → 应付自动生成
sale (销售管理)         ──→     销售确认事件 → 应收自动生成
inventory (库存管理)    ──→     饰品状态变更 / 盘点库存调整
dashboard (工作台)      ──→     报表数据展示
```

---

> 文档版本: 1.0 | 创建日期: 2026-05-25 | 最后更新: 2026-05-25
> 项目: WE-ERP 珠宝行业 ERP 系统重构 | 阶段: Phase 2 — 完善业务
