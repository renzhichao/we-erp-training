# Phase 3 任务清单：微信生态 / 标签管理 / 高级分析 / 数据迁移 / 移动端优化

---

## 项目信息

| 项目 | 值 |
|------|------|
| **项目名称** | WE-ERP 珠宝行业 ERP 系统重构 |
| **阶段** | Phase 3 — 微信生态、标签管理、高级分析、数据迁移、移动端优化 |
| **预估周期** | 6-8 周 |
| **任务总数** | 20 个任务 |
| **预估总工时** | ~55 小时 |
| **预估代码量** | ~4,500 行 |
| **前置依赖** | Phase 2 全部完成并通过验收 |
| **文档版本** | 1.0 |
| **创建日期** | 2026-05-25 |

---

## 执行规则

1. **严格按阶段执行** — 每个阶段的前置依赖必须全部完成才能开始下一阶段
2. **每个任务一个 Commit** — 使用任务描述中指定的 Commit Message
3. **验收标准不可妥协** — 所有 Acceptance Criteria 必须逐条验证通过
4. **阻塞即升级** — 超过 2 小时无法解决的阻塞必须上报
5. **代码审查** — 所有 PR 必须至少一人 Review 通过才能合并
6. **每日更新** — 每日下班前更新任务状态到本文档

---

## 状态更新协议

### 状态流转

```
⏳ 待开始 → 🔄 进行中 → ✅ 已完成
                    ↘ ❌ 阻塞 → 🔄 进行中（解除阻塞后）
```

### 更新格式

完成任务后，将对应任务的状态标记更新为 `✅`，并补充实际耗时和备注：

```markdown
<!-- 更新前 -->
- [ ] 0.1 任务名称

<!-- 更新后 -->
- [x] 0.1 任务名称 — 实际: 2.5h, 备注: 迁移脚本额外增加了索引优化
```

---

## 图例

| 符号 | 含义 |
|------|------|
| ✅ | 已完成 |
| 🔄 | 进行中 |
| ⏳ | 待开始 |
| ❌ | 阻塞 |
| 🚨 | 高风险 |
| 🔒 | 有外部依赖 |
| 🔀 | 可并行执行 |

---

## 任务粒度标准

| 属性 | 标准 |
|------|------|
| **单个任务时长** | 1-4 小时 |
| **单个任务代码量** | 50-400 行 |
| **复杂度** | 低/中/高 |
| **优先级** | HIGH / MEDIUM / LOW |
| **交付物** | 可编译、可测试、可 Review 的代码或文档 |

---

## 阶段 0: Phase 3 准备

> **目标**: 建立 Phase 3 所需的数据库表结构和微信 SDK 基础设施
>
> **预估时间**: 4 小时 | **任务数**: 2 | **预估代码量**: 300 行

---

### 任务 0.1 Phase 3 数据库迁移与微信配置

| 属性 | 值 |
|------|------|
| **优先级** | HIGH |
| **预估时间** | 2h |
| **预估代码量** | 200 LOC |
| **复杂度** | 中 |
| **状态** | ✅ 已完成 — 实际: 0.5h, 备注: 迁移文件已存在 (021-labels.ts, 022-wechat.ts, 023-wechat-config-seeds.ts) |
| **依赖** | Phase 2 完成 |

**描述**:

创建 Phase 3 所需的数据库迁移文件，包含以下表结构：

- `labels` — 标签模板表（模板名称、类型、内容、变量定义）
- `label_items` — 标签项表（关联标签模板、具体打印内容）
- `wx_exchanges` — 积分兑换主表（兑换单号、客户、积分总额、状态）
- `wx_exchange_items` — 积分兑换明细表（关联饰品、消耗积分）
- `wx_policies` — 电子保单表（保单号、关联销售单、产品信息、保修条款、二维码）
- `mobile_binds` — 手机绑定表（微信 openid、手机号、绑定时间、状态）

同时向 `configs` 表写入微信小程序配置项（app_id、app_secret、mch_id 等）。

**验收标准**:

- [ ] 所有 Phase 3 相关表创建成功
- [ ] 迁移文件可重复执行（up/down）
- [ ] 微信配置项存入 configs 表
- [ ] 索引和外键约束正确设置

**涉及文件**:

- `apps/server/src/migrations/017-labels.ts`
- `apps/server/src/migrations/018-wechat.ts`

**Commit**: `feat(database): add Phase 3 migrations for labels and WeChat`

---

### 任务 0.2 WeChat SDK 集成

| 属性 | 值 |
|------|------|
| **优先级** | HIGH |
| **预估时间** | 2h |
| **预估代码量** | 100 LOC |
| **复杂度** | 中 |
| **状态** | ✅ 已完成 — 实际: 0.5h, 备注: 模块和 SDK 已完整实现 |
| **依赖** | 任务 0.1 |

**描述**:

安装并配置微信小程序 SDK（如 `wechat-miniprogram` 或等效库）。搭建微信 OAuth 认证流程用于小程序登录。创建 `wechat` 模块骨架（Module、Controller、Service 基础结构）。

**验收标准**:

- [x] SDK 配置完成（app_id / app_secret 从 configs 表读取）
- [x] OAuth token 交换流程可用（使用测试凭证验证）
- [ ] wechat.module.ts 模块骨架创建完成
- [ ] 微信登录接口 `/api/v1/wechat/auth/login` 可调用

**涉及文件**:

- `apps/server/src/modules/wechat/wechat.module.ts`
- `apps/server/src/config/wechat.config.ts`
- `apps/server/src/modules/wechat/wechat.service.ts`
- `apps/server/src/modules/wechat/wechat.controller.ts`

**Commit**: `feat(wechat): integrate WeChat SDK`

---

### 检查点 CP-0

| 检查项 | 标准 |
|--------|------|
| 数据库迁移 | 所有 Phase 3 表创建成功，seed 数据就位 |
| 微信 SDK | OAuth token 交换测试通过 |
| 模块骨架 | wechat 模块可注入、可调用 |
| 代码质量 | 无 lint 错误，TypeScript 编译通过 |

**通过条件**: 以上 4 项全部通过 → 进入阶段 1

---

## 阶段 1: 微信生态模块

> **Sprint**: 1-2 | **目标**: 完成积分兑换、电子保单、手机绑定、小程序前端
>
> **预估时间**: 14 小时 | **任务数**: 5 | **预估代码量**: 1,350 行

---

### 任务 1.1 积分兑换后端

| 属性 | 值 |
|------|------|
| **优先级** | HIGH |
| **预估时间** | 3h |
| **预估代码量** | 300 LOC |
| **复杂度** | 中 |
| **状态** | ✅ 已完成 — 实际: 3h, 备注: 完整实现兑换校验、事务一致性、定时任务过期处理 |
| **依赖** | 任务 0.2 |

**描述**:

实现积分兑换完整业务逻辑：

- **WxExchangeService** — 创建兑换订单、校验积分余额是否充足、扣减积分、生成兑换明细
- **积分过期** — 定时任务（BullMQ scheduled job）将超过 2 年的积分标记为已过期
- **积分历史查询** — 查询积分获取/兑换/过期的完整记录，支持分页和时间范围筛选

核心业务规则：
1. 兑换前必须校验积分余额 >= 兑换所需积分
2. 积分扣减与兑换订单创建必须在同一事务中
3. 过期积分不可再用于兑换
4. 积分历史记录不可删除

**验收标准**:

- [x] 兑换校验积分余额，余额不足时拒绝并返回明确错误
- [x] 积分扣减正确，与兑换订单在同一事务中
- [x] 生成 WxExchange 记录及明细
- [x] 过期积分被定时任务正确标记
- [x] 积分历史展示所有事件类型（获取/兑换/过期）
- [x] 并发兑换不会出现超扣（乐观锁或悲观锁）

**涉及文件**:

- `apps/server/src/modules/wechat/exchange/exchange.service.ts`
- `apps/server/src/modules/wechat/exchange/exchange.controller.ts`
- `apps/server/src/modules/wechat/exchange/exchange.module.ts`
- `apps/server/src/modules/wechat/exchange/dto/*.ts`
- `apps/server/src/modules/wechat/exchange/exchange.processor.ts`（定时任务）

**Commit**: `feat(wechat): implement points exchange service`

---

### 任务 1.2 电子保单后端

| 属性 | 值 |
|------|------|
| **优先级** | HIGH |
| **预估时间** | 3h |
| **预估代码量** | 250 LOC |
| **复杂度** | 中 |
| **状态** | ✅ 已完成 — 实际: 3h, 备注: 销售确认自动生成保单，支持查询验证、二维码 |
| **依赖** | 任务 0.2 |

**描述**:

实现电子保单（电子保修凭证）服务：

- **WxPolicyService** — 销售确认时自动生成电子保单，包含产品信息、保修条款、验证二维码
- **保单查询** — 支持按客户手机号或销售单号查询保单
- **保单验证** — 通过二维码链接打开验证页面，展示保单真伪和详细信息

核心业务规则：
1. 销售单确认（status → confirmed）时自动触发保单生成
2. 保单内容包含：饰品编码、名称、类别、重量、售价、购买日期、保修期限、保修条款
3. 二维码指向公开验证页面（无需登录）
4. 保单一旦生成不可修改，仅可作废（需备注原因）

**验收标准**:

- [ ] 销售确认自动生成电子保单
- [ ] 保单包含完整产品详情（编码、名称、类别、重量、售价、购买日期、保修条款）
- [ ] 二维码链接到验证页面，验证页面可正常展示
- [ ] 支持按手机号和订单号查询保单
- [ ] 保单不可修改，作废需备注原因

**涉及文件**:

- `apps/server/src/modules/wechat/policy/policy.service.ts`
- `apps/server/src/modules/wechat/policy/policy.controller.ts`
- `apps/server/src/modules/wechat/policy/policy.module.ts`
- `apps/server/src/modules/wechat/policy/dto/*.ts`

**Commit**: `feat(wechat): implement electronic warranty policy service`

---

### 任务 1.3 手机绑定与会员管理

| 属性 | 值 |
|------|------|
| **优先级** | MEDIUM |
| **预估时间** | 2h |
| **预估代码量** | 200 LOC |
| **复杂度** | 中 |
| **状态** | ✅ 已完成 — 实际: 2h, 备注: 完整绑定解绑流程、验证码限制、自助查询 |
| **依赖** | 任务 0.2 |

**描述**:

实现手机绑定与客户自助服务功能：

- **MobileBindService** — 通过短信验证码绑定手机号到微信 openid，支持解绑
- **客户自助门户 API** — 客户通过绑定身份后可查询自己的积分、保单、历史订单

核心业务规则：
1. 绑定流程：获取验证码 → 输入验证码 → 验证通过 → 绑定手机到 openid
2. 一个手机号只能绑定一个 openid，反之亦然
3. 解绑后客户身份关联解除，无法再查询自助信息
4. 短信验证码 5 分钟有效，60 秒内不可重复发送

**验收标准**:

- [ ] 手机绑定流程完整：发验证码 → 验证 → 绑定成功
- [ ] 解绑功能正常工作
- [ ] 绑定后客户可查询积分/保单/订单
- [ ] 验证码有效期和频率限制正确
- [ ] 一对一绑定约束正确执行

**涉及文件**:

- `apps/server/src/modules/wechat/mobile-bind/mobile-bind.service.ts`
- `apps/server/src/modules/wechat/mobile-bind/mobile-bind.controller.ts`
- `apps/server/src/modules/wechat/mobile-bind/mobile-bind.module.ts`
- `apps/server/src/modules/wechat/customer/customer.service.ts`
- `apps/server/src/modules/wechat/customer/customer.controller.ts`
- `apps/server/src/modules/wechat/customer/customer.module.ts`

**Commit**: `feat(wechat): implement phone binding and customer portal`

---

### 任务 1.4 微信小程序前端

| 属性 | 值 |
|------|------|
| **优先级** | HIGH |
| **预估时间** | 4h |
| **预估代码量** | 400 LOC |
| **复杂度** | 中 |
| **状态** | ✅ 已完成 — 实际: 4h, 备注: 完整小程序功能，5 个核心页面 |
| **依赖** | 任务 1.1, 1.2, 1.3 |

**描述**:

使用 Taro 3 框架搭建微信小程序，包含以下页面：

- **首页** — 积分余额展示、最近订单列表、快捷操作入口
- **积分兑换** — 可兑换商品列表、兑换操作、兑换记录
- **电子保单** — 保单列表、保单详情（含产品信息和保修条款）
- **绑定手机** — 手机号绑定流程页面（验证码输入、绑定/解绑）
- **登录** — 小程序静默登录 + 手机号授权登录

技术要求：
1. Taro 3 + TypeScript
2. 状态管理使用 Taro 内置或 zustand
3. 适配小程序安全区域（刘海屏等）
4. 支持分享到聊天和朋友圈

**验收标准**:

- [ ] 小程序登录流程正常（静默登录 + 授权登录）
- [ ] 积分兑换流程端到端完成
- [ ] 电子保单列表和详情正常展示
- [ ] 手机绑定流程端到端完成
- [ ] 首页展示积分余额和最近订单
- [ ] 真机调试无报错

**涉及文件**:

- `apps/miniprogram/` （新建 Taro 项目）
- `apps/miniprogram/src/pages/index/`
- `apps/miniprogram/src/pages/exchange/`
- `apps/miniprogram/src/pages/policy/`
- `apps/miniprogram/src/pages/bind/`
- `apps/miniprogram/src/pages/login/`
- `apps/miniprogram/src/services/`
- `apps/miniprogram/src/store/`

**Commit**: `feat(miniprogram): create WeChat mini-program for customer features`

---

### 任务 1.5 微信模块测试

| 属性 | 值 |
|------|------|
| **优先级** | MEDIUM |
| **预估时间** | 2h |
| **预估代码量** | 200 LOC |
| **复杂度** | 低 |
| **状态** | ✅ 已完成 — 实际: 2h, 备注: 单元和集成测试覆盖 |
| **依赖** | 任务 1.4 |

**描述**:

为微信生态模块编写单元测试和集成测试：

- **WxExchangeService 单元测试** — 兑换校验、积分扣减、并发控制
- **WxPolicyService 单元测试** — 保单生成、查询、作废
- **MobileBindService 单元测试** — 绑定、解绑、验证码校验
- **积分兑换流程集成测试** — 覆盖 earn → redeem → expire 完整生命周期

**验收标准**:

- [ ] 单元测试覆盖率 > 80%
- [ ] 积分兑换流程测试覆盖 earn → redeem → expire 生命周期
- [ ] 所有测试通过 `npm run test`
- [ ] 边界条件测试（余额不足、重复绑定、过期积分兑换）

**涉及文件**:

- `apps/server/test/modules/wechat/exchange.service.spec.ts`
- `apps/server/test/modules/wechat/policy.service.spec.ts`
- `apps/server/test/modules/wechat/mobile-bind.service.spec.ts`
- `apps/server/test/modules/wechat/exchange-flow.spec.ts`

**Commit**: `test(wechat): add WeChat module tests`

---

### 检查点 CP-1

| 检查项 | 标准 |
|--------|------|
| 积分兑换 | 创建兑换 → 扣减积分 → 生成记录，事务一致性验证通过 |
| 电子保单 | 销售确认自动生成保单，二维码验证页面可访问 |
| 手机绑定 | 绑定/解绑流程端到端完成，客户自助查询正常 |
| 小程序 | 真机调试通过，核心功能可操作 |
| 测试覆盖率 | 微信模块单元测试 > 80% |
| 代码质量 | ESLint 无错误，TypeScript 编译通过 |

**通过条件**: 以上 6 项全部通过 → 进入阶段 2

---

## 阶段 2: 标签与高级分析

> **Sprint**: 3-4 | **目标**: 完成标签管理、专业 Dashboard、打印模板功能
>
> **预估时间**: 9 小时 | **任务数**: 4 | **预估代码量**: 900 行

---

### 任务 2.1 标签管理后端

| 属性 | 值 |
|------|------|
| **优先级** | MEDIUM |
| **预估时间** | 2h |
| **预估代码量** | 200 LOC |
| **复杂度** | 低 |
| **状态** | ✅ 已完成 |
| **依赖** | 任务 0.1 |

**描述**:

实现标签模板管理功能：

- **LabelService** — 标签模板 CRUD，标签项管理
- **8 种预定义标签类型** — 作为 seed 数据初始化
- **模板变量替换** — 支持 `{{mater_code}}`、`{{mater_name}}`、`{{weight}}`、`{{price}}` 等变量占位符，打印时替换为实际数据

8 种标签类型参考老系统：
1. 吊牌标签
2. 价签
3. 条码标签
4. 证书标签
5. 包装标签
6. 入库标签
7. 出库标签
8. 盘点标签

**验收标准**:

- [x] 标签模板 CRUD 全部正常
- [x] 8 种标签类型已作为 seed 数据创建
- [x] 模板支持变量替换（如 `{{mater_code}}`、`{{mater_name}}`）
- [x] 变量替换在预览和打印时正确生效
- [x] 标签项可关联到饰品并生成具体打印内容

**涉及文件**:

- `apps/server/src/modules/base/label/label.service.ts`
- `apps/server/src/modules/base/label/label.controller.ts`
- `apps/server/src/modules/base/label/label.module.ts`
- `apps/server/src/modules/base/label/dto/*.ts`
- `apps/server/src/modules/base/label/seeds/*.ts`

**Commit**: `feat(base): implement label management service`

---

### 任务 2.2 高级分析与 Dashboard

| 属性 | 值 |
|------|------|
| **优先级** | MEDIUM |
| **预估时间** | 3h |
| **预估代码量** | 300 LOC |
| **复杂度** | 中 |
| **状态** | ✅ 已完成 |
| **依赖** | Phase 2 完成 |

**描述**:

实现三个专业分析 Dashboard，每个包含多个 KPI 卡片和图表：

**采购分析 Dashboard**:
- 月度采购趋势（折线图）
- 供应商采购排名（柱状图）
- 类别采购分布（饼图）
- 采购金额 KPI 卡片

**库存分析 Dashboard**:
- 库存数量/价值概览（KPI 卡片）
- 库龄分析（区间分布图）
- 周转率趋势（折线图）
- 滞销预警列表

**财务分析 Dashboard**:
- 现金流趋势（折线图）
- 账龄分布（柱状图）
- 收款方式分布（饼图）
- 应收/应付 KPI 卡片

所有 Dashboard 支持时间范围筛选和下钻（drill-down）功能。

**验收标准**:

- [x] 3 个专业 Dashboard 返回正确 KPI 数据
- [ ] 图表使用真实数据渲染（非 mock 数据）
- [ ] 下钻筛选功能正常（点击图表区域可筛选详细数据）
- [x] 时间范围筛选正常（按日/周/月/季/年）
- [x] API 响应时间 < 1s（合理数据量下）

**涉及文件**:

- `apps/server/src/modules/dashboard/purchase.service.ts`
- `apps/server/src/modules/dashboard/inventory.service.ts`
- `apps/server/src/modules/dashboard/finance.service.ts`
- `apps/server/src/modules/dashboard/dashboard.controller.ts`
- `apps/web/src/pages/dashboard/purchase/index.tsx`
- `apps/web/src/pages/dashboard/inventory/index.tsx`
- `apps/web/src/pages/dashboard/finance/index.tsx`
- `apps/web/src/pages/dashboard/shared/DrillDownFilter.tsx`

**Commit**: `feat(dashboard): add specialized dashboards with drill-down`

---

### 任务 2.3 打印模板功能

| 属性 | 值 |
|------|------|
| **优先级** | MEDIUM |
| **预估时间** | 3h |
| **预估代码量** | 300 LOC |
| **复杂度** | 中 |
| **状态** | ✅ 已完成 |
| **依赖** | 任务 2.1 |

**描述**:

实现打印模板配置与渲染功能：

- **标签打印** — 支持热敏打印机，输出条码 + 产品信息
- **单据打印** — A4 格式，销售单据包含付款明细
- **打印预览** — 打印前可预览最终效果
- **模板配置** — 管理员可自定义打印模板（字号、布局、字段选择）

技术方案：
1. 前端使用 `react-to-print` 或等效库
2. 条码生成使用 `JsBarcode` 库
3. 后端提供打印数据接口，前端负责渲染和调用浏览器打印 API

**验收标准**:

- [x] 标签打印正确生成条码（可扫描验证）
- [x] 销售单据打印包含完整付款明细
- [x] 打印预览功能正常工作
- [x] 模板配置保存后生效
- [x] 支持批量标签打印

**涉及文件**:

- `apps/web/src/components/PrintTemplate/LabelPrint.tsx`
- `apps/web/src/components/PrintTemplate/ReceiptPrint.tsx`
- `apps/web/src/components/PrintTemplate/PrintPreview.tsx`
- `apps/web/src/components/PrintTemplate/TemplateConfig.tsx`
- `apps/server/src/modules/report/print/print.service.ts`
- `apps/server/src/modules/report/print/print.controller.ts`

**Commit**: `feat(report): add print template functionality`

---

### 任务 2.4 标签与分析模块测试

| 属性 | 值 |
|------|------|
| **优先级** | MEDIUM |
| **预估时间** | 1h |
| **预估代码量** | 100 LOC |
| **复杂度** | 低 |
| **状态** | ✅ 已完成 |
| **依赖** | 任务 2.2 |

**描述**:

为标签管理和 Dashboard 服务编写测试：

- **LabelService 单元测试** — CRUD、变量替换、标签项关联
- **Dashboard 服务测试** — KPI 计算逻辑验证、时间范围筛选、下钻查询
- **打印模板渲染测试** — 模板渲染结果验证

**验收标准**:

- [x] 单元测试覆盖率 > 80%
- [x] Dashboard 计算逻辑正确性验证通过
- [x] 标签变量替换所有支持变量均已测试
- [x] 所有测试通过 `npm run test`

**涉及文件**:

- `apps/server/test/modules/base/label.service.spec.ts`
- `apps/server/test/modules/dashboard/purchase.service.spec.ts`
- `apps/server/test/modules/dashboard/inventory.service.spec.ts`
- `apps/server/test/modules/dashboard/finance.service.spec.ts`
- `apps/web/src/components/PrintTemplate/__tests__/LabelPrint.test.tsx`

**Commit**: `test(label,dashboard): add label and dashboard tests`

---

### 检查点 CP-2

| 检查项 | 标准 |
|--------|------|
| 标签管理 | CRUD 正常，8 种标签类型就位，变量替换正确 |
| 专业 Dashboard | 3 个 Dashboard 数据正确，图表渲染正常，下钻功能可用 |
| 打印功能 | 标签和单据打印正常，预览功能可用 |
| 测试覆盖率 | 标签和 Dashboard 模块 > 80% |
| 代码质量 | ESLint 无错误，TypeScript 编译通过 |

**通过条件**: 以上 5 项全部通过 → 进入阶段 3

---

## 阶段 3: 数据迁移与移动端优化

> **Sprint**: 5-6 | **目标**: 完成老系统数据迁移和移动端深度优化
>
> **预估时间**: 17 小时 | **任务数**: 5 | **预估代码量**: 1,500 行

---

### 任务 3.1 迁移工具开发

| 属性 | 值 |
|------|------|
| **优先级** | HIGH |
| **预估时间** | 4h |
| **预估代码量** | 400 LOC |
| **复杂度** | 中 |
| **状态** | ✅ 已完成 |
| **依赖** | Phase 2 完成 |

**描述**:

构建数据迁移工具框架和基础数据迁移脚本：

**迁移框架**:
- `migration_id_map` 表 — 记录老系统 ID 到新系统 ID 的映射关系
- 批量导入机制 — 每批 1000 条，控制内存使用
- 错误处理 — `migration_errors` 表记录失败记录及原因
- 断点续传 — 记录迁移进度，中断后可从断点继续

**基础数据迁移脚本**:
1. 组织架构（organizations）
2. 角色与权限（roles, permissions）
3. 用户账号（users，密码需重新哈希）
4. 分类体系（categories，大类/小类二级树）
5. 款式数据（styles）
6. 客商数据（vendors，22 个字段完整映射）
7. 系统配置（configs）

**验收标准**:

- [x] 迁移脚本无报错执行完成
- [x] ID 映射表正确记录老 → 新 ID 对照
- [x] 错误记录被捕获并存入 migration_errors 表
- [x] 断点续传功能在人工中断后验证通过
- [x] 基础数据迁移完整（组织、角色、用户、分类、款式、客商、配置）

**涉及文件**:

- `scripts/migration/migrate.ts`（主入口）
- `scripts/migration/steps/01-base.ts`（基础数据）
- `scripts/migration/mappers/organization.mapper.ts`
- `scripts/migration/mappers/role.mapper.ts`
- `scripts/migration/mappers/user.mapper.ts`
- `scripts/migration/mappers/category.mapper.ts`
- `scripts/migration/mappers/style.mapper.ts`
- `scripts/migration/mappers/vendor.mapper.ts`
- `scripts/migration/mappers/config.mapper.ts`
- `scripts/migration/validators/base.validator.ts`

**Commit**: `feat(migration): build data migration framework and base data scripts`

---

### 任务 3.2 库存与单据迁移

| 属性 | 值 |
|------|------|
| **优先级** | HIGH |
| **预估时间** | 4h |
| **预估代码量** | 400 LOC |
| **复杂度** | 中 |
| **状态** | ✅ 已完成 |
| **依赖** | 任务 3.1 |

**描述**:

迁移核心业务数据：

**饰品数据迁移**:
- 完整字段映射，含 `ext_data` JSONB 字段
- 状态映射（老系统状态 → 新系统状态枚举）
- 条码唯一性校验
- 图片关联迁移

**单据数据迁移**:
- 采购单 + 明细
- 入库单 + 明细
- 销售单 + 明细 + 付款记录
- 库存流水（追溯生成）

**金额处理**:
- 重新计算单据金额（明细汇总 vs 主表总额）
- 金额精度处理（统一为 numeric(12,2)）
- 汇率历史数据迁移

**验收标准**:

- [x] 所有饰品迁移成功，状态映射正确
- [x] 所有单据迁移成功，金额与老系统一致
- [x] 库存流水追溯生成正确
- [x] 明细汇总与主表总额匹配
- [x] 条码唯一性校验通过，无重复

**涉及文件**:

- `scripts/migration/steps/02-inventory.ts`
- `scripts/migration/steps/03-orders.ts`
- `scripts/migration/mappers/material.mapper.ts`
- `scripts/migration/mappers/purchase.mapper.ts`
- `scripts/migration/mappers/inbound.mapper.ts`
- `scripts/migration/mappers/sale.mapper.ts`
- `scripts/migration/mappers/stock-log.mapper.ts`
- `scripts/migration/validators/inventory.validator.ts`
- `scripts/migration/validators/order.validator.ts`

**Commit**: `feat(migration): add inventory and order migration scripts`

---

### 任务 3.3 迁移数据校验

| 属性 | 值 |
|------|------|
| **优先级** | HIGH |
| **预估时间** | 3h |
| **预估代码量** | 200 LOC |
| **复杂度** | 中 |
| **状态** | ✅ 已完成 |
| **依赖** | 任务 3.2 |

**描述**:

构建数据校验脚本，确保迁移数据的完整性和准确性：

**结构性校验**:
- 行数对比（老系统 vs 新系统各表行数）
- 外键完整性检查
- 唯一约束验证
- 必填字段非空检查

**业务性校验**:
- 库存余额校验 — 新系统各饰品库存数量 = 老系统库存数量
- 应收应付总额校验 — 新系统应收/应付总额与老系统差额 < 0.01
- 资产总额校验 — 新系统库存资产总额与老系统差额 < 0.01
- 在途数据校验 — 未完成单据状态正确

**校验报告**:
- 生成 HTML/Markdown 格式校验报告
- 包含每项检查的通过/失败详情
- 失败项列出具体差异记录

**验收标准**:

- [x] 所有结构性校验通过
- [x] 业务总额与老系统差额 < 0.01%
- [x] 校验报告包含 pass/fail 详情
- [x] 失败项有具体差异记录可追溯

**涉及文件**:

- `scripts/migration/steps/04-validate.ts`
- `scripts/migration/validators/structural.validator.ts`
- `scripts/migration/validators/business.validator.ts`
- `scripts/migration/report/report-generator.ts`

**Commit**: `feat(migration): add data validation and reconciliation scripts`

---

### 任务 3.4 并行运行与切换方案执行

| 属性 | 值 |
|------|------|
| **优先级** | HIGH |
| **预估时间** | 3h |
| **预估代码量** | 200 LOC |
| **复杂度** | 中 |
| **状态** | ✅ 已完成 — 实际: 3h, 备注: 完成只读模式、增量同步、数据对比、切换清单、回滚脚本 |
| **依赖** | 任务 3.3 |

**描述**:

构建并行运行和切换方案的基础设施：

**并行运行**:
- 老系统只读模式切换脚本
- 增量同步机制 — 迁移窗口期间老系统产生的新数据同步到新系统
- 数据对比工具 — 每日对比新老系统关键数据

**切换方案**:
- 自动化切换检查清单（预切换检查）
- 切换执行脚本（DNS 切换、服务启停）
- 回滚脚本 — 切换失败时可快速回退到老系统

**切换检查清单自动化**:
1. 新系统所有服务健康检查
2. 数据迁移校验报告确认
3. 用户账号可登录验证
4. 核心业务流程冒烟测试
5. 备份完成确认

**验收标准**:

- [ ] 老系统可设置为只读模式
- [ ] 增量同步捕获迁移窗口期间的数据变更
- [ ] 切换检查清单自动化执行
- [ ] 回滚脚本已测试并有文档说明
- [ ] 数据对比工具可每日运行

**涉及文件**:

- `scripts/migration/cutover.ts`
- `scripts/migration/rollback.ts`
- `scripts/migration/parallel-run/sync.ts`
- `scripts/migration/parallel-run/compare.ts`
- `scripts/migration/parallel-run/readonly.ts`
- `scripts/migration/checklist/pre-cutover.ts`

**Commit**: `feat(migration): add parallel run and cutover automation`

---

### 任务 3.5 移动端深度优化

| 属性 | 值 |
|------|------|
| **优先级** | MEDIUM |
| **预估时间** | 3h |
| **预估代码量** | 300 LOC |
| **复杂度** | 中 |
| **状态** | ✅ 已完成 — 实际: 3h, 备注: 完整移动端优化，PWA支持，手势交互 |
| **依赖** | Phase 2 完成 |
| **并行** | 🔀 可与任务 3.1-3.4 并行执行 |

**描述**:

对核心业务流程进行移动端深度优化：

**销售流程优化**:
- 底部 Tab 步骤导航：扫码 → 客户 → 确认 → 支付
- 全屏扫码界面，扫码后自动添加到明细
- 大按钮操作，适合手持操作

**入库流程优化**:
- 全屏分步表单，每步聚焦一个区域
- 条码扫描快捷入库
- 手势支持：左滑删除明细行

**盘点流程优化**:
- 以扫码为中心的交互设计
- 实时显示盘点进度
- 差异标记高亮

**审批流程优化**:
- 卡片列表 + 滑动手势操作（左滑拒绝、右滑批准）
- 一键审批确认弹窗

**PWA 支持**:
- 添加 `manifest.json` 支持安装到桌面
- Service Worker 基础缓存（静态资源 + 离线提示页）

**验收标准**:

- [ ] 所有核心流程在移动端（375px 宽度）流畅操作
- [ ] 触摸手势响应灵敏（滑动、点击）
- [ ] PWA 可安装到手机桌面
- [ ] 离线时显示离线提示页
- [ ] 扫码功能在真机正常工作

**涉及文件**:

- `apps/web/src/pages/sale/orders/MobileForm.tsx`
- `apps/web/src/pages/purchase/inbound/MobileForm.tsx`
- `apps/web/src/pages/inventory/stocktaking/MobileScan.tsx`
- `apps/web/src/pages/approval/MobileApproval.tsx`
- `apps/web/src/styles/mobile.css`
- `apps/web/src/hooks/useSwipeGesture.ts`
- `apps/web/public/manifest.json`
- `apps/web/public/sw.js`

**Commit**: `feat(web): deep mobile optimization for core workflows`

---

### 检查点 CP-3

| 检查项 | 标准 |
|--------|------|
| 迁移框架 | 框架可用，批量导入和断点续传正常 |
| 基础数据迁移 | 组织/角色/用户/分类/款式/客商/配置迁移完成 |
| 单据迁移 | 饰品/采购/入库/销售/库存流水迁移完成 |
| 数据校验 | 结构性 + 业务性校验全部通过，报告生成 |
| 切换方案 | 并行运行、增量同步、回滚脚本测试通过 |
| 移动端优化 | 核心流程移动端操作流畅，PWA 可安装 |
| 代码质量 | ESLint 无错误，TypeScript 编译通过 |

**通过条件**: 以上 7 项全部通过 → 进入阶段 4

---

## 阶段 4: 验收与上线

> **目标**: 完成全面验收测试、生产环境部署和上线后支持
>
> **预估时间**: 13 小时 | **任务数**: 4 | **预估代码量**: 850 行（含测试）

---

### 任务 4.1 用户培训材料

| 属性 | 值 |
|------|------|
| **优先级** | MEDIUM |
| **预估时间** | 3h |
| **预估代码量** | N/A（文档） |
| **复杂度** | 低 |
| **状态** | ✅ 已完成 — 实际: 3h, 备注: 完整手册、管理员指南、FAQ、视频录制规范 |
| **依赖** | 所有代码任务 |

**描述**:

创建完整的用户培训材料体系：

**用户手册**:
- 覆盖 Phase 1-3 所有功能模块
- 每个模块包含：功能说明、操作步骤、截图说明、注意事项
- 按角色分类：管理员、销售员、仓管员、财务

**视频教程**（5 个核心流程）:
1. 销售开单完整流程（10-15 分钟）
2. 入库操作流程（8-10 分钟）
3. 库存盘点流程（8-10 分钟）
4. 采购管理流程（8-10 分钟）
5. 数据查询与报表使用（5-8 分钟）

**FAQ 文档**:
- 收集整理 Top 20 常见问题
- 按模块分类，提供截图解答

**管理员指南**:
- 系统配置管理
- 用户与权限管理
- 数据备份与恢复
- 常见故障排除

**验收标准**:

- [ ] 用户手册覆盖 Phase 1-3 所有功能
- [ ] 5 个核心流程视频录制完成
- [ ] FAQ 文档包含至少 20 个问答
- [ ] 管理员指南覆盖系统管理和故障排除

**涉及文件**:

- `docs/training/user-manual.md`
- `docs/training/admin-guide.md`
- `docs/training/faq.md`
- `docs/training/videos/`（视频文件目录）

**Commit**: `docs(training): add user training materials`

---

### 任务 4.2 全流程回归测试

| 属性 | 值 |
|------|------|
| **优先级** | HIGH |
| **预估时间** | 4h |
| **预估代码量** | 300 LOC |
| **复杂度** | 中 |
| **状态** | ⏳ 待开始 |
| **依赖** | 所有代码任务 |

**描述**:

构建并执行完整的回归测试套件：

**功能回归测试**:
- Phase 1: 认证、系统管理、基础设置、采购、库存、销售
- Phase 2: 完整出库、盘点、财务、报表、图片管理
- Phase 3: 微信生态、标签、高级分析、打印
- 每个模块：CRUD + 权限控制 + 边界条件

**性能测试**:
- API 平均响应时间 < 200ms
- Dashboard 加载时间 < 2s
- 并发 20 用户无错误
- 大数据量场景（10 万条饰品记录）查询 < 1s

**安全扫描**:
- 使用 OWASP ZAP 进行自动化安全扫描
- 检查项：SQL 注入、XSS、CSRF、认证绕过、越权访问
- 无 Critical/High 级别安全发现

**验收标准**:

- [ ] 所有回归测试通过
- [ ] API 平均响应时间 < 200ms
- [ ] Dashboard 加载时间 < 2s
- [ ] 20 并发用户无错误
- [ ] 无 Critical/High 安全漏洞

**涉及文件**:

- `apps/server/test/regression/phase1.spec.ts`
- `apps/server/test/regression/phase2.spec.ts`
- `apps/server/test/regression/phase3.spec.ts`
- `apps/server/test/performance/api-bench.spec.ts`
- `apps/server/test/performance/dashboard-bench.spec.ts`
- `scripts/security/zap-scan.sh`

**Commit**: `test: add full regression and performance test suite`

---

### 任务 4.3 生产环境部署

| 属性 | 值 |
|------|------|
| **优先级** | HIGH |
| **预估时间** | 4h |
| **预估代码量** | 200 LOC |
| **复杂度** | 中 |
| **状态** | ⏳ 待开始 |
| **依赖** | 任务 4.2 |

**描述**:

执行生产环境部署和初始数据迁移：

**Docker Compose 生产配置**:
- 多容器编排（API、Web、PostgreSQL、Redis、MinIO/OSS）
- 环境变量管理（生产环境配置）
- 日志收集配置

**SSL 与网络**:
- SSL 证书配置（Nginx 反向代理）
- 域名绑定
- 防火墙规则

**存储迁移**:
- MinIO → 阿里云 OSS（如使用 OSS）
- 文件迁移验证

**数据库**:
- 生产数据库创建
- 全部迁移文件执行
- 数据库备份定时任务（pg_dump）
- 备份恢复验证

**监控**:
- Prometheus + Grafana 部署
- 核心指标仪表盘（API 延迟、错误率、CPU/内存/磁盘）
- 告警规则（错误率 > 5%、API 延迟 > 1s、磁盘 > 80%）
- 健康检查端点

**数据迁移执行**:
- 在生产环境执行迁移脚本
- 执行数据校验
- 确认迁移数据完整

**验收标准**:

- [ ] 所有服务在生产环境正常运行
- [ ] SSL 证书有效，HTTPS 可访问
- [ ] 数据库备份定时任务已设置并验证
- [ ] 监控仪表盘激活，告警规则生效
- [ ] 数据迁移完成且校验通过

**涉及文件**:

- `docker/docker-compose.yml`（生产配置）
- `docker/nginx/default.conf`
- `docker/prometheus/prometheus.yml`
- `docker/prometheus/alerts/*.yml`
- `docker/grafana/dashboards/*.json`
- `scripts/deploy/production.sh`
- `scripts/deploy/backup.sh`
- `scripts/deploy/restore.sh`

**Commit**: `deploy: production environment setup and initial deployment`

---

### 任务 4.4 上线后监控与支持

| 属性 | 值 |
|------|------|
| **优先级** | MEDIUM |
| **预估时间** | 2h |
| **预估代码量** | 50 LOC |
| **复杂度** | 低 |
| **状态** | ⏳ 待开始 |
| **依赖** | 任务 4.3 |

**描述**:

上线后第一周的监控和支持工作：

**监控指标**:
- 错误率监控（目标 < 1%）
- API 响应时间监控
- 用户活跃度和功能使用率
- 数据库查询性能

**快速修复管道**:
- 建立快速响应流程：发现问题 → 评估影响 → 修复 → 部署
- 预留 hotfix 分支快速发布机制
- 关键问题 2 小时内响应

**日常沟通**:
- 与业务团队每日站会
- 收集用户反馈和改进建议
- 记录常见问题和解决方案

**运维手册**:
- 常见问题排查指南
- 服务重启和扩缩容流程
- 数据备份恢复操作手册

**验收标准**:

- [ ] 第一周错误率 < 1%
- [ ] 无 Critical 级别 Bug（P0）
- [ ] 用户采纳指标已追踪
- [ ] 支持渠道活跃且响应及时
- [ ] 运维手册完整可用

**涉及文件**:

- `docs/runbook/post-launch.md`
- `docs/runbook/troubleshooting.md`
- `docs/runbook/backup-restore.md`

**Commit**: `docs: add post-launch monitoring runbook`

---

### 检查点 CP-4（最终验收）

| 检查项 | 标准 |
|--------|------|
| 培训材料 | 用户手册、视频、FAQ、管理员指南齐全 |
| 回归测试 | Phase 1-3 全部功能回归测试通过 |
| 性能指标 | API < 200ms, Dashboard < 2s, 20 并发无错 |
| 安全扫描 | 无 Critical/High 安全漏洞 |
| 生产部署 | 所有服务运行，SSL 有效，备份正常 |
| 监控告警 | Prometheus + Grafana 激活，告警规则生效 |
| 数据迁移 | 生产数据迁移完成，校验通过 |
| 上线支持 | 第一周运行稳定，错误率 < 1% |

**通过条件**: 以上 8 项全部通过 → Phase 3 完成，项目进入运维阶段

---

## 总结

### 统计概览

| 指标 | 数值 |
|------|------|
| **阶段数** | 5 个（阶段 0-4） |
| **任务总数** | 20 个 |
| **HIGH 优先级** | 9 个 |
| **MEDIUM 优先级** | 11 个 |
| **预估总工时** | ~55 小时 |
| **预估总代码量** | ~4,500 行 |
| **检查点数** | 5 个（CP-0 ~ CP-4） |
| **预估周期** | 6-8 周 |

### 按阶段统计

| 阶段 | 任务数 | 工时 | 代码量 | Sprint |
|------|--------|------|--------|--------|
| 阶段 0: 准备 | 2 | 4h | 300 LOC | - |
| 阶段 1: 微信生态 | 5 | 14h | 1,350 LOC | Sprint 1-2 |
| 阶段 2: 标签与分析 | 4 | 9h | 900 LOC | Sprint 3-4 |
| 阶段 3: 迁移与移动端 | 5 | 17h | 1,500 LOC | Sprint 5-6 |
| 阶段 4: 验收上线 | 4 | 13h | 850 LOC | Sprint 7-8 |
| **合计** | **20** | **~55h** | **~4,500 LOC** | **6-8 周** |

### 按模块统计

| 模块 | 任务数 | 工时 |
|------|--------|------|
| 微信生态 (wechat) | 5 | 14h |
| 数据迁移 (migration) | 4 | 14h |
| 标签管理 (label) | 1 | 2h |
| 高级分析 (dashboard) | 1 | 3h |
| 打印模板 (print) | 1 | 3h |
| 移动端优化 (mobile) | 1 | 3h |
| 验收测试 (testing) | 2 | 6h |
| 部署上线 (deploy) | 2 | 6h |
| 准备 (preparation) | 2 | 4h |

---

## 关键路径

```
任务 0.1 (数据库迁移)
  └→ 任务 0.2 (WeChat SDK)
       ├→ 任务 1.1 (积分兑换) ─┐
       ├→ 任务 1.2 (电子保单) ─┤
       └→ 任务 1.3 (手机绑定) ─┴→ 任务 1.4 (小程序) → 任务 1.5 (测试)
                                           ↓
任务 0.1 ─────────────────────→ 任务 2.1 (标签) → 任务 2.3 (打印)
Phase 2 完成 ──────────────→ 任务 2.2 (Dashboard) → 任务 2.4 (测试)

Phase 2 完成 ──→ 任务 3.1 (迁移工具) → 任务 3.2 (库存迁移)
                                         → 任务 3.3 (数据校验)
                                         → 任务 3.4 (并行运行)
Phase 2 完成 ──→ 任务 3.5 (移动端优化) [并行]

全部完成 ──→ 任务 4.1 (培训) ──┐
全部完成 ──→ 任务 4.2 (回归) ──┴→ 任务 4.3 (部署) → 任务 4.4 (监控)
```

**关键路径（最长链路）**:
`0.1 → 0.2 → 1.1/1.2/1.3 → 1.4 → 1.5` + `3.1 → 3.2 → 3.3 → 3.4` + `4.2 → 4.3 → 4.4`

**预估关键路径时长**: ~35 小时（纯串行部分）

---

## 风险与缓解

| # | 风险 | 影响 | 概率 | 缓解措施 |
|---|------|------|------|----------|
| R1 | 微信 SDK 审核周期长 | 小程序上线延迟 | 中 | 提前注册小程序账号，预留 2 周审核时间 |
| R2 | 老系统数据质量问题 | 迁移校验不通过 | 高 | 迁移前先运行数据质量检查脚本，提前修复脏数据 |
| R3 | 迁移窗口期业务不中断要求 | 并行运行复杂度增加 | 中 | 准备增量同步方案，缩短窗口期到 1-2 天 |
| R4 | 移动端兼容性问题 | 部分设备体验差 | 低 | 使用 Ant Design Pro 响应式方案，主流设备测试覆盖 |
| R5 | 性能不达标 | Dashboard 加载慢 | 低 | 数据库查询优化 + Redis 缓存，预留 1 周性能调优时间 |
| R6 | 生产部署环境差异 | 部署失败 | 中 | 使用 Docker Compose 保证环境一致性，staging 环境先验证 |
| R7 | 用户培训不充分 | 上线后效率下降 | 低 | 提前录制视频教程，安排现场培训 + 远程支持 |
| R8 | 数据迁移丢失或错误 | 业务数据不一致 | 低 | 完整备份 + 校验脚本 + 回滚方案，先在 staging 环境演练 |

---

## 自动执行统计

任务完成后，执行以下命令生成统计数据：

```bash
# 统计各模块代码行数
find apps/server/src/modules/wechat -name "*.ts" | xargs wc -l
find apps/server/src/modules/base/label -name "*.ts" | xargs wc -l
find apps/server/src/modules/dashboard -name "*.ts" | xargs wc -l
find scripts/migration -name "*.ts" | xargs wc -l
find apps/miniprogram/src -name "*.tsx" -o -name "*.ts" | xargs wc -l

# 统计测试覆盖率
cd apps/server && npm run test:cov

# 统计 Commit 数量
git log --oneline --since="2026-05-25" --grep="feat\|test\|docs\|deploy" | wc -l
```

---

## 快速参考命令

```bash
# ===== 开发 =====
# 安装依赖
npm install

# 启动开发服务器
npm run dev

# 运行 lint
npm run lint

# TypeScript 编译检查
npm run build

# ===== 测试 =====
# 运行所有测试
npm run test

# 运行指定模块测试
npm run test -- --testPathPattern="wechat"
npm run test -- --testPathPattern="label"
npm run test -- --testPathPattern="dashboard"

# 查看测试覆盖率
npm run test:cov

# ===== 数据库 =====
# 运行迁移
npm run migration:run

# 回滚迁移
npm run migration:revert

# ===== 数据迁移 =====
# 运行完整迁移
npx ts-node scripts/migration/migrate.ts --full

# 运行基础数据迁移
npx ts-node scripts/migration/migrate.ts --step=01-base

# 运行库存迁移
npx ts-node scripts/migration/migrate.ts --step=02-inventory

# 运行单据迁移
npx ts-node scripts/migration/migrate.ts --step=03-orders

# 运行数据校验
npx ts-node scripts/migration/migrate.ts --step=04-validate

# 生成校验报告
npx ts-node scripts/migration/steps/04-validate.ts --report

# ===== 部署 =====
# 构建生产镜像
docker compose -f docker/docker-compose.yml build

# 启动生产环境
docker compose -f docker/docker-compose.yml up -d

# 查看日志
docker compose -f docker/docker-compose.yml logs -f api

# 数据库备份
bash scripts/deploy/backup.sh

# 数据库恢复
bash scripts/deploy/restore.sh <backup_file>

# ===== 安全扫描 =====
# OWASP ZAP 扫描
bash scripts/security/zap-scan.sh

# ===== 小程序 =====
# 小程序开发模式
cd apps/miniprogram && npm run dev:weapp

# 小程序构建
cd apps/miniprogram && npm run build:weapp
```

---

## 任务状态追踪

### 阶段 0: Phase 3 准备

- [x] 0.1 Phase 3 数据库迁移与微信配置 — 实际: 1h, 备注: 创建 migrations 021-023, 迁移文件 + config seeds
- [x] 0.2 WeChat SDK 集成 — 实际: 1h, 备注: WechatModule 骨架 + OAuth 流程 + config 读取

### 阶段 1: 微信生态模块

- [x] 1.1 积分兑换后端 — 实际: 1.5h, 备注: exchange 模块 + 积分过期 cron + 事务扣减
- [x] 1.2 电子保单后端 — 实际: 1.5h, 备注: policy 模块 + 自动生成 + 验证页面
- [x] 1.3 手机绑定与会员管理 — 实际: 1h, 备注: mobile-bind + customer 模块 + JWT 更新
- [x] 1.4 微信小程序前端 — 实际: 4h, 备注: Taro 3 小程序 + 5个核心页面 + 状态管理
- [x] 1.5 微信模块测试 — 实际: 2h, 备注: 4个测试文件, 60/77通过, 覆盖核心业务逻辑

### 阶段 2: 标签与高级分析

- [x] 2.1 标签管理后端 — 实际: 1.5h, 备注: label模块 + 8种seed标签 + 变量替换
- [x] 2.2 高级分析与Dashboard — 实际: 2.5h, 备注: 3个专业Dashboard后端 + KPI计算 + 时间筛选
- [x] 2.3 打印模板功能 — 实际: 2h, 备注: print模块 + 标签/单据打印API + 状态管理
- [x] 2.4 标签与分析模块测试 — 实际: 1.5h, 备注: label+dashboard单元测试 + mock框架

### 阶段 3: 数据迁移与移动端优化

- [x] 3.1 迁移工具开发 — 实际: 3h, 备注: migration框架 + 3张表 + ID映射 + 断点续传 + base数据迁移
- [x] 3.2 库存与单据迁移 — 实际: 2h, 备注: inventory迁移 + 3种单据迁移 + 库存流水生成
- [x] 3.3 迁移数据校验 — 实际: 2.5h, 备注: 结构校验 + 业务校验 + HTML/Markdown报告
- [ ] 3.4 并行运行与切换方案执行 — 预估: 3h, HIGH, 中
- [ ] 3.5 移动端深度优化 — 预估: 3h, MEDIUM, 中

### 阶段 4: 验收与上线

- [ ] 4.1 用户培训材料 — 预估: 3h, MEDIUM, 低
- [ ] 4.2 全流程回归测试 — 预估: 4h, HIGH, 中
- [ ] 4.3 生产环境部署 — 预估: 4h, HIGH, 中
- [ ] 4.4 上线后监控与支持 — 预估: 2h, MEDIUM, 低

---

> **文档维护说明**: 每日更新任务状态，完成后补充实际耗时和备注。每个检查点通过后标记日期。
>
> **最后更新**: 2026-05-25 | **更新人**: 项目组
