# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Jewelry industry ERP system (珠宝行业 ERP 系统重构) — a rebuild of a 2016 PHP + Ext JS system. Chinese-first UI and business logic; code, commit messages, and technical discussions in English.

## Development Commands

```bash
# Install (requires Node >=20, pnpm >=9)
pnpm install

# Dev servers (both at once, or individually)
pnpm dev                 # server (:3000) + web (:5173) in parallel
pnpm dev:server          # NestJS --watch on :3000
pnpm dev:web             # Vite on :5173, proxies /api → :3000

# Build
pnpm build               # both
pnpm build:server        # nest build → dist/
pnpm build:web           # tsc -b && vite build

# Quality
pnpm typecheck           # tsc --noEmit in all workspace packages
pnpm lint                # eslint . --ext .ts,.tsx
pnpm lint:fix            # eslint --fix
pnpm format              # prettier --write
pnpm format:check        # prettier --check

# Tests (run from apps/server/)
cd apps/server
pnpm test                # jest — matches *.spec.ts in src/ and test/
pnpm test:watch          # jest --watch
pnpm test:cov            # jest --coverage (excludes *.module.ts, main.ts)

# Database (run from apps/server/)
cd apps/server
pnpm migration:run                                # run pending migrations
pnpm migration:revert                              # revert last migration
pnpm migration:create src/migrations/MigrationName # create new (numbered 001-xxx)

# Infrastructure
docker-compose -f docker/docker-compose.dev.yml up  # PostgreSQL 16, Redis, MinIO
```

## Architecture

pnpm workspace monorepo (`apps/*`, `packages/*`):

- **`apps/server/`** — NestJS 10 backend. CommonJS, decorators, path alias `@/*` → `src/*`.
- **`apps/web/``** — React 18 + Vite + Ant Design 5. ESM, path alias `@/*` → `src/*`.
- **`apps/miniprogram/`** — Taro WeChat mini-program (Phase 3, not yet active).
- **`packages/shared/`** — `@we-erp/shared` (currently empty, wired for future shared types).

### Backend (`apps/server/src/`)

Modules: `auth`, `system`, `base`, `purchase`, `inventory`, `sale`, `outbound`, `finance`, `report`, `dashboard`, `upload`, `wechat`. Each module is self-contained with its own controller/service/dto/entities.

**Key conventions:**
- **Entities**: TypeORM + PostgreSQL 16. UUIDs, soft deletes, auto timestamps. Auto-loaded from `modules/**/*.entity{.ts,.js}`. 25 migrations numbered `001-xxx.ts`.
- **DTOs**: `class-validator` decorators (`@IsString()`, `@IsUUID('4')`, etc.) in per-module `dto/` directories.
- **Auth**: JWT access (15m) + refresh (7d). Passport-jwt with Redis token blacklist. RBAC: user → roles → permissions.
- **Guards**: `JwtAuthGuard` (auth), `PermissionsGuard` (authorization). `@Public()` skips auth, `@RequirePermissions('code')` declares required perms.
- **Custom decorators**: `@CurrentUser()` extracts user from AsyncLocalStorage-based request context.
- **Response format**: `TransformInterceptor` wraps all responses as `{ code, message, data }`. Paginated responses auto-extract page/pageSize.
- **Events**: `@nestjs/event-emitter` for domain events. Redis (ioredis) for caching/permissions. BullMQ for queues.
- **Config**: `config/database.config.ts`, `config/data-source.ts` (TypeORM CLI). Env vars via `@nestjs/config`.

**File naming**: kebab-case files, PascalCase classes. Module structure:
```
modules/{name}/
  {name}.module.ts
  {feature}/{feature}.controller.ts
  {feature}/{feature}.service.ts
  {feature}/dto/
  entities/
```

**Permission codes**: `module:action:resource` pattern (e.g., `purchase:order:view`). Cached in Redis per user. Super admin role bypasses all checks.

### Frontend (`apps/web/src/`)

**Key conventions:**
- **Router**: React Router 6 via `createBrowserRouter`. Routes in `router/routes.tsx` with `meta.permission` for route-level gating. `AuthGuard` handles auth checks and profile loading.
- **State**: Zustand stores. `stores/authStore.ts` manages tokens, user profile, permissions (`hasPermission(code)`, `hasAnyPermission(codes[])`). Super admin bypasses all permission checks.
- **API layer**: `services/request.ts` configures Axios with auto token refresh and request queue. Domain service files export plain functions (e.g., `export function login(...)`).
- **Layout**: `layouts/BasicLayout` with collapsible sidebar, dynamic menu, breadcrumbs, responsive mobile drawer.
- **Pages**: One directory per module. List/CRUD pages use Ant Design Table + Modal forms with permission-based action buttons.
- **API prefix**: Vite dev proxy sends `/api` → `:3000`. API prefix is `/api/v1`.

### Environment

Copy `.env.example` to `.env`. Key vars: `DB_*`, `REDIS_*`, `JWT_SECRET`, `S3_*`, `PORT` (default 3000), `VITE_API_BASE_URL`.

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
