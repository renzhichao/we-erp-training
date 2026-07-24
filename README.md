# WE-ERP（Spec Coding 培训版）

> ⚠️ **培训用脱敏仓库** — 本仓库为 **国金证券 Spec Coding 培训** 专用，已对全部历史进行数据脱敏（客户名、IP、手机号均为占位符），与生产系统**无关**。
> 不要在此仓库提交任何真实业务数据、真实凭证或内部主机信息。

珠宝行业 ERP 系统重构项目，基于老系统「示例珠宝公司ERP系统」进行现代化重建。

---

## 🎓 培训说明

本仓库用于 **Spec Coding 实操**：练习"先写规格（Spec），再从 Spec 生成/实现代码"的工作流。

- **完整 commit 历史保留**（58 个 commit）—— 可对照查看 spec → commit → 演进全过程
- **默认登录**：`admin / Admin@123`（仅 seed 种子密码，非真实凭证）
- **练习题**：见 [Issues](../../issues) 标签区，按难度分级
- **0→1 Vibe Coding 演练**：如需从零起手练习，请前往沙盒仓库 [`vibe-coding-sandbox`](https://github.com/renzhichao/vibe-coding-sandbox)

### 快速开始

```bash
pnpm install
pnpm dev          # server (:3000) + web (:5173)
```

详细命令见 [`CLAUDE.md`](CLAUDE.md)。

---

## 背景

老系统使用 PHP + Ext JS 开发（2016年），存在技术栈过时、无移动端支持、安全风险等问题。
本仓库用于新系统的设计和开发。

## 项目结构

```
we-ERP/
├── docs/
│   ├── erp-modules.md       # 老 ERP 功能清单（完整走查记录）
│   ├── erp-data-model.md    # 数据模型设计（实体关系 + 字段定义）
│   ├── erp-new-design.md    # 新系统设计方案
│   ├── erp-gap-analysis.md  # GAP 分析（功能/技术/UI/迁移差距）
│   ├── menu_structure.json  # 老 ERP 菜单结构
│   ├── modules_summary.json # 各模块字段/表格摘要
│   ├── all_modules_data.json# 全量模块探索数据
│   └── screenshots/         # 47 张老系统截图
└── README.md
```

## 核心文档

| 文档 | 说明 |
|------|------|
| [功能清单](docs/erp-modules.md) | 8 大模块、43 个子功能的完整记录 |
| [数据模型](docs/erp-data-model.md) | 实体关系图 + 30+ 表的字段定义 |
| [新系统设计方案](docs/erp-new-design.md) | 技术选型、架构设计、API 设计、实施计划 |
| [GAP 分析](docs/erp-gap-analysis.md) | 功能/技术/UI/迁移差距分析与待确认事项 |

## 技术选型

| 层级 | 技术 |
|------|------|
| 前端 | React 18 + TypeScript + Ant Design Pro |
| 后端 | NestJS (Node.js) + TypeScript |
| 数据库 | PostgreSQL 16 |
| 缓存 | Redis |
| 部署 | Docker Compose |
