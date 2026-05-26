# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Jewelry industry ERP system (珠宝行业 ERP 系统重构) — a rebuild of a 2016 PHP + Ext JS system. Chinese-first UI and business logic; code, commit messages, and technical discussions in English.

## Development Commands

```bash
# Install dependencies (requires Node >=20, pnpm >=9)
pnpm install

# Run both server and web in parallel
pnpm dev

# Run individually
pnpm dev:server          # NestJS on :3000 with --watch
pnpm dev:web             # Vite on :5173, proxies /api → :3000

# Build
pnpm build               # builds both
pnpm build:server        # nest build
pnpm build:web           # tsc + vite build

# Type checking
pnpm typecheck           # runs tsc --noEmit in all packages

# Linting & formatting
pnpm lint                # eslint . --ext .ts,.tsx
pnpm lint:fix            # eslint with --fix
pnpm format              # prettier --write
pnpm format:check        # prettier --check

# Database migrations (run from apps/server/)
cd apps/server
pnpm migration:run       # run pending migrations
pnpm migration:revert    # revert last migration
pnpm migration:create src/migrations/MigrationName  # create new migration
pnpm seed:run            # run seed scripts

# Tests (run from apps/server/)
cd apps/server
pnpm test                # jest (unit + spec files in src/)
pnpm test:watch          # jest --watch
pnpm test:cov            # jest --coverage
# E2E tests live in test/e2e/, regression in test/regression/

# Docker (local infrastructure)
docker-compose -f docker/docker-compose.dev.yml up   # PostgreSQL, Redis, MinIO
```

## Architecture

pnpm workspace monorepo with three apps:

- **`apps/server/`** — NestJS 10 backend (CommonJS, decorators). Path alias `@/*` → `src/*`.
- **`apps/web/`** — React 18 + Vite + Ant Design 5 frontend. Path alias `@/*` → `src/*`.
- **`apps/miniprogram/`** — Taro WeChat mini-program (Phase 3).
- **`packages/shared/`** — Shared TypeScript types (`@we-erp/shared`).

### Backend (`apps/server/src/`)

```
modules/
  auth/          # JWT login/logout/refresh (passport-jwt)
  system/        # Users, roles, permissions, organizations, audit logs
  base/          # Categories, styles, vendors, warehouses, configs
  purchase/      # Purchase orders, inbound
  inventory/     # Materials (饰品), stock checks
  sale/          # Sales orders, point events
  outbound/      # Lend, modify, dispose operations
  finance/       # Charges, receivables, payables, transactions
  report/        # Business reports
  dashboard/     # Dashboard statistics
  upload/        # File upload (S3/MinIO via @aws-sdk)
  wechat/        # WeChat integration
config/          # database.config.ts, data-source.ts, wechat.config.ts
common/          # Guards, filters, interceptors, decorators, redis, events
migrations/      # 24 TypeORM migrations (numbered 001-xxx.ts)
```

**Database**: TypeORM + PostgreSQL 16. Entities auto-loaded from `modules/**/*.entity{.ts,.js}`. UUIDs, soft deletes, JSONB fields. Migrations run via TypeORM CLI against `src/config/data-source.ts`.

**Auth flow**: JWT access token (15m) + refresh token (7d). `bcrypt` password hashing. RBAC: user → roles → permissions. Guards check permission codes.

**Other infrastructure**: Redis (ioredis) for caching/sessions, BullMQ for queues, MinIO/S3 for file storage, EventEmitter for domain events.

### Frontend (`apps/web/src/`)

```
pages/           # One directory per backend module (login, dashboard, purchase, sale, etc.)
layouts/         # BasicLayout with sidebar navigation
router/          # React Router 6, route guards with permission checking
services/        # axios instance (request.ts) with auto token refresh + queue
stores/          # Zustand stores (authStore manages token + permissions)
components/      # Shared UI components
hooks/           # Custom hooks
types/           # TypeScript type definitions
```

**Auth state**: Zustand `authStore` holds token, user profile, permission codes. `hasPermission(code)` / `hasAnyPermission(codes[])` for UI gating. Token refresh uses a request queue to avoid duplicate refresh calls.

**API proxy**: Vite dev server proxies `/api` → `http://localhost:3000`. API prefix is `/api/v1`.

### Environment

Copy `.env.example` to `.env` (or `.env.local` for local overrides). Key variables: `DATABASE_*`, `REDIS_*`, `JWT_SECRET`, `S3_*`, `BACKEND_PORT`, `API_PREFIX`.

### Key Domain Concepts

- **Material (饰品)**: Core entity. Lifecycle: 采购入库 → 在库 → 销售出库/借出/改款/处置. Encoding: `[大类]-[小类]-[流水号]`.
- **Category (分类)**: Two-level tree (大类/小类). 16 major categories (珍珠, 钻石, 翡翠, 足金, etc.).
- **Vendor (客商)**: Jewelry-specific body measurements (手寸, 耳距).
- **Inbound order (入库单)**: Most complex form — 32 fields.

## Development Phases

- **Phase 1 (MVP)**: Auth, system mgmt, base settings, purchase, inventory, sales, dashboard ✅
- **Phase 2**: Full outbound, stocktaking, finance, reports, image management
- **Phase 3**: WeChat, advanced analytics, labels, data import, Taro mini-program

## Design Documentation

Legacy system analysis and new-system design specs in `docs/`:
- `erp-modules.md` — 43 legacy modules walkthrough
- `erp-data-model.md` — Entity relationships + field definitions
- `erp-new-design.md` — Full tech stack + architecture design
- `erp-gap-analysis.md` — Gap analysis between old and new
- `screenshots/` — 47 full-page screenshots of the legacy system
