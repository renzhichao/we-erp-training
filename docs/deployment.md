# WE-ERP 部署指南

## 快速开始（一键部署）

```bash
# 克隆仓库
git clone https://github.com/renzhichao/we-ERP.git
cd we-ERP

# 一键部署（构建镜像 + 启动服务 + 初始化数据）
./docker/deploy.sh

# 或全新部署（清除所有数据，重新开始）
./docker/deploy.sh --clean
```

部署完成后访问：
- **前端应用**: http://localhost:5173
- **后端 API**: http://localhost:3000
- **MinIO 控制台**: http://localhost:9001 (minioadmin / minioadmin)
- **默认登录**: admin / Admin@123

## 前提条件

| 依赖 | 版本要求 | 检查命令 |
|------|---------|---------|
| Docker | >= 20 | `docker --version` |
| Docker Compose | >= 2.0 | `docker compose version` |
| 磁盘空间 | >= 2GB | — |

无需本地安装 Node.js 或 pnpm，所有依赖在 Docker 容器内运行。

## 环境变量

部署脚本会自动从 `.env.example` 创建 `.env`。主要配置项：

```bash
# 数据库
DB_HOST=postgres          # Docker 内使用服务名
DB_PORT=5432
DB_USERNAME=postgres
DB_PASSWORD=postgres      # 生产环境务必修改
DB_DATABASE=we_erp

# Redis
REDIS_HOST=redis
REDIS_PORT=6379

# MinIO / S3
S3_ENDPOINT=http://minio:9000
S3_ACCESS_KEY=minioadmin  # 生产环境务必修改
S3_SECRET_KEY=minioadmin
S3_BUCKET=we-erp-uploads

# JWT
JWT_SECRET=your-jwt-secret-change-in-production  # 生产环境务必修改
JWT_ACCESS_EXPIRY=15m
JWT_REFRESH_EXPIRY=7d

# 应用端口
PORT=3000
FRONTEND_PORT=5173
```

## 服务架构

```
docker-compose.yml 启动 5 个容器：

┌─────────────┐  ┌─────────────┐  ┌─────────────┐
│  frontend   │  │   backend   │  │   minio     │
│  React/Vite │  │   NestJS    │  │  文件存储    │
│  :5173      │──│   :3000     │──│  :9000/9001 │
└─────────────┘  └──────┬──────┘  └─────────────┘
                        │
              ┌─────────┴─────────┐
              │                   │
        ┌─────┴─────┐     ┌──────┴──────┐
        │  postgres  │     │    redis    │
        │  :5432     │     │    :6379    │
        └────────────┘     └─────────────┘
```

| 服务 | 端口 | 说明 |
|------|------|------|
| `frontend` | 5173 | React + Vite，开发模式，代理 /api → backend |
| `backend` | 3000 | NestJS，API 前缀 /api/v1 |
| `postgres` | 5432 | PostgreSQL 16，数据持久化到 volume |
| `redis` | 6379 | 缓存、会话、权限缓存 |
| `minio` | 9000/9001 | S3 兼容文件存储 |

## 数据库管理

### 表结构

后端启动时自动同步表结构（`synchronize: true`），无需手动建表。

### 初始数据（Seed）

部署脚本自动加载种子数据：
- 16 个饰品大类（珍珠、钻石、翡翠等）
- 6 个角色（超级管理员、管理员、销售员等）
- 管理员账号 (admin / Admin@123)
- 系统配置（公司信息、业务规则、财务设置等）

### Migration

表结构变更通过 migration 管理：

```bash
# 在 backend 容器内执行
docker exec -w /app/apps/server we-erp-backend pnpm migration:run
docker exec -w /app/apps/server we-erp-backend pnpm migration:revert

# 创建新 migration
docker exec -w /app/apps/server we-erp-backend pnpm migration:create src/migrations/MigrationName
```

注意：migration 文件创建后需在 `apps/server/src/config/database.config.ts` 中注册 import。

### 手动 Seed

```bash
# 方式 1：通过 pnpm（推荐）
docker exec -w /app/apps/server we-erp-backend pnpm seed:run

# 方式 2：通过 psql（fallback）
docker exec we-erp-postgres psql -U postgres -d we_erp -f /path/to/seed.sql
```

Seed 脚本使用 `ON CONFLICT DO NOTHING`，可以安全重复执行。

## 更新部署

代码修改后重新部署：

```bash
# 方式 1：仅重启（代码通过 volume 挂载，开发模式自动热更新）
cd docker && docker-compose restart backend frontend

# 方式 2：重新构建（修改了 Dockerfile 或依赖）
./docker/deploy.sh

# 方式 3：完全重置
./docker/deploy.sh --clean
```

### 代码热更新

- **Backend**: `src/` 目录挂载到容器，`nest start --watch` 自动重载
- **Frontend**: `src/` 目录挂载到容器，Vite HMR 自动更新

修改 `apps/server/src/` 或 `apps/web/src/` 下的文件会自动生效，无需重启。

## 生产环境部署

### 架构变更

生产环境建议以下调整：

```
1. 添加 Nginx 反向代理（SSL 终止、静态资源缓存）
2. 使用外部托管的 PostgreSQL（RDS/CloudSQL）
3. 使用外部托管的 Redis（ElastiCache/Memorystore）
4. 使用外部 S3 服务（而非 MinIO）
5. 禁用 synchronize，只用 migration 管理表结构
```

### 关键配置项

```bash
# .env.production

# 数据库 - 使用托管服务
DB_HOST=your-rds-endpoint.amazonaws.com
DB_PASSWORD=<strong-password>

# Redis - 使用托管服务
REDIS_HOST=your-elasticache-endpoint.amazonaws.com

# S3 - 使用 AWS S3
S3_ENDPOINT=https://s3.amazonaws.com
S3_ACCESS_KEY=<your-access-key>
S3_SECRET_KEY=<your-secret-key>
S3_BUCKET=we-erp-prod-uploads
S3_PUBLIC_ENDPOINT=https://we-erp-prod-uploads.s3.amazonaws.com

# JWT - 强密钥
JWT_SECRET=<random-256-bit-key>

# 安全
DB_LOGGING=false
```

### Dockerfile 生产优化

```dockerfile
# 后端生产镜像（多阶段构建）
FROM node:20-alpine AS builder
WORKDIR /app
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY packages/shared/ ./packages/shared/
COPY apps/server/ ./apps/server/
RUN pnpm install --frozen-lockfile
RUN pnpm --filter @we-erp/server build

FROM node:20-alpine
WORKDIR /app
COPY --from=builder /app/apps/server/dist ./dist
COPY --from=builder /app/apps/server/node_modules ./node_modules
COPY --from=builder /app/node_modules ./node_modules
EXPOSE 3000
CMD ["node", "dist/main.js"]
```

### 数据库备份

```bash
# 备份
docker exec we-erp-postgres pg_dump -U postgres we_erp > backup_$(date +%Y%m%d).sql

# 恢复
cat backup_20260527.sql | docker exec -i we-erp-postgres psql -U postgres -d we_erp
```

### 禁用 Synchronize

在 `apps/server/src/config/database.config.ts` 中将 `synchronize` 改为 `false`，改用 migration 管理表结构：

```typescript
// database.config.ts - getDatabaseConfig()
return {
  // ...
  synchronize: process.env.NODE_ENV !== 'production',
  // ...
};
```

## 常用命令速查

```bash
# 部署
./docker/deploy.sh              # 标准部署
./docker/deploy.sh --clean      # 清除数据重新部署

# 服务管理
cd docker
docker-compose ps               # 查看状态
docker-compose logs -f backend  # 查看后端日志
docker-compose restart backend  # 重启后端
docker-compose down             # 停止服务
docker-compose down -v          # 停止并删除数据

# 数据库
docker exec we-erp-postgres psql -U postgres -d we_erp   # 进入数据库
docker exec we-erp-postgres pg_dump -U postgres we_erp > backup.sql  # 备份

# 快速调试
docker exec we-erp-backend sh   # 进入后端容器
docker exec we-erp-postgres psql -U postgres -d we_erp -c "SELECT count(*) FROM users;"  # 查询
```

## 故障排查

| 问题 | 原因 | 解决方案 |
|------|------|---------|
| Backend 无法启动 | PostgreSQL 未就绪 | 等待 postgres healthy 后重启 backend |
| 前端 API 404 | Vite proxy 配置 | 确认 backend 在 :3000 运行 |
| 登录失败 | Seed 未执行 | 重新执行 `./docker/deploy.sh --clean` |
| 文件上传失败 | MinIO bucket 不存在 | 手动创建: `mc mb local/we-erp-uploads` |
| 数据丢失 | 使用了 `down -v` | 从备份恢复或重新 seed |
| 端口冲突 | 端口被占用 | 修改 `.env` 中的 PORT/FRONTEND_PORT |
