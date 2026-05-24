# WE-ERP

珠宝行业 ERP 系统重构项目，基于老系统「示例珠宝公司ERP系统」进行现代化重建。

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
