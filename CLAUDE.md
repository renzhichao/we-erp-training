# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Jewelry industry ERP system rebuild (珠宝行业 ERP 系统重构). The old system (示例珠宝公司ERP系统) was built with PHP + Ext JS in 2016. This repo contains the **design and exploration phase** — no application code exists yet.

## Current State

The repository is in pre-development: it holds exploration scripts, documentation, and design specs. The only executable code is `explore-erp.mjs`, a Playwright script that scrapes the legacy ERP (hosted at a remote server) to capture screenshots and extract form fields, table structures, and menu hierarchies.

## Running the Exploration Script

```bash
# Install dependencies
npm install

# Run the legacy system scraper (requires network access to old ERP server)
node explore-erp.mjs
```

Output goes to `docs/screenshots/` (PNGs) and `docs/*.json` (structured data).

## Documentation Structure

All design docs live in `docs/`:

| File | Purpose |
|------|---------|
| `erp-modules.md` | Complete walkthrough of all 43 legacy modules across 8 groups |
| `erp-data-model.md` | Entity relationships + field definitions for 30+ tables |
| `erp-new-design.md` | Full new-system design: tech stack, architecture, API spec, phasing |
| `erp-gap-analysis.md` | Functional/technical/migration gaps between old and new systems |
| `all_modules_data.json` | Raw scraped data from all legacy pages |
| `modules_summary.json` | Per-module summary of fields, tables, buttons |
| `menu_structure.json` | Legacy menu tree |
| `screenshots/` | 47 full-page screenshots of the old system |

## Target Architecture (for future development)

- **Frontend**: React 18 + TypeScript + Ant Design Pro
- **Backend**: NestJS (Node.js) + TypeScript, monolith-first
- **Database**: PostgreSQL 16 (UUIDs, soft deletes, JSONB for flexible attrs)
- **Cache/Queue**: Redis + BullMQ
- **File Storage**: MinIO or Alibaba Cloud OSS
- **Auth**: JWT (access 15min + refresh 7d), RBAC (user → role → permissions)
- **API**: RESTful, `/api/v1` prefix, OpenAPI 3.0
- **Deploy**: Docker Compose

### Planned Backend Module Layout

```
src/
├── modules/
│   ├── auth/          # Login/logout/token refresh
│   ├── system/        # Roles, permissions, users, orgs, audit logs
│   ├── base/          # Categories, styles, vendors, configs, labels
│   ├── purchase/      # Purchase orders, inbound
│   ├── sale/          # Sales orders, outbound, lend/return
│   ├── inventory/     # Stock management, stocktaking
│   ├── finance/       # Charges, receivables, payables
│   ├── report/        # Statistical reports
│   ├── wechat/        # WeChat ecosystem (exchange, e-policy, phone binding)
│   └── upload/        # File/image management
├── common/            # Guards, filters, interceptors, decorators
└── config/            # Configuration management
```

### Key Domain Concepts

- **Material (饰品)**: The core entity with lifecycle: 采购入库 → 在库 → 销售出库/借出/改款/处置. Encoding: `[大类]-[小类]-[流水号]`.
- **Category (分类)**: Two-level tree (大类/小类). 16 major categories including 珍珠, 钻石, 翡翠, 足金, etc.
- **Vendor (客商)**: 22 fields including jewelry-specific body measurements (手寸, 耳距).
- **Inbound order (入库单)**: Most complex form at 32 fields — planned as multi-step wizard.

### Development Phases

- **Phase 1 (MVP)**: Auth, system mgmt, base settings, purchase, inventory, sales, dashboard
- **Phase 2**: Full outbound, stocktaking, finance, reports, image management
- **Phase 3**: WeChat, advanced analytics, labels, data import, mobile (Taro mini-program)

## Language

Documentation and UI are in Chinese (简体中文). Code, commit messages, and technical discussions are in English.
