# FIP-006: DevOps 实现方案

> Docker 配置、CI/CD 流水线、数据库迁移、监控告警、日志方案、备份策略、环境变量管理、健康检查。

---

## 1. Docker 配置

### 1.1 概述

| 环境 | 文件 | 用途 |
|------|------|------|
| 开发 | `docker/docker-compose.dev.yml` | 本地开发依赖（PG/Redis/MinIO），API 本地运行支持热重载 |
| 生产 | `docker/docker-compose.yml` | 全栈容器化部署（Nginx/API/PG/Redis） |

目录结构：

```
docker/
├── docker-compose.yml            # 生产环境
├── docker-compose.dev.yml        # 开发环境
├── Dockerfile.server             # NestJS 后端镜像
├── Dockerfile.web                # React 前端镜像
├── nginx/
│   └── default.conf              # Nginx 配置
├── prometheus/
│   └── prometheus.yml            # Prometheus 配置
├── grafana/
│   └── provisioning/             # Grafana Dashboard 自动加载
├── alertmanager/
│   └── alertmanager.yml          # AlertManager 配置
└── loki/
    └── loki-config.yml           # Loki 日志配置
```

### 1.2 开发环境 docker-compose.dev.yml

仅启动基础设施依赖。后端通过 `pnpm --filter=server dev` 本地运行，支持热重载和断点调试。

```yaml
# docker/docker-compose.dev.yml
version: "3.9"

services:
  postgres:
    image: postgres:16-alpine
    container_name: we-erp-dev-postgres
    environment:
      POSTGRES_DB: ${POSTGRES_DB:-we_erp}
      POSTGRES_USER: ${POSTGRES_USER:-we_erp}
      POSTGRES_PASSWORD: ${POSTGRES_PASSWORD:-we_erp_dev}
    ports:
      - "${POSTGRES_PORT:-5432}:5432"
    volumes:
      - postgres_dev_data:/var/lib/postgresql/data
      - ./init-db.sql:/docker-entrypoint-initdb.d/01-init.sql:ro
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U ${POSTGRES_USER:-we_erp}"]
      interval: 10s
      timeout: 5s
      retries: 5

  redis:
    image: redis:7-alpine
    container_name: we-erp-dev-redis
    command: redis-server --appendonly yes --maxmemory 256mb --maxmemory-policy allkeys-lru
    ports:
      - "${REDIS_PORT:-6379}:6379"
    volumes:
      - redis_dev_data:/data
    healthcheck:
      test: ["CMD", "redis-cli", "ping"]
      interval: 10s
      timeout: 3s
      retries: 5

  minio:
    image: minio/minio:latest
    container_name: we-erp-dev-minio
    command: server /data --console-address ":9001"
    environment:
      MINIO_ROOT_USER: ${MINIO_ACCESS_KEY:-minioadmin}
      MINIO_ROOT_PASSWORD: ${MINIO_SECRET_KEY:-minioadmin}
    ports:
      - "${MINIO_API_PORT:-9000}:9000"
      - "${MINIO_CONSOLE_PORT:-9001}:9001"
    volumes:
      - minio_dev_data:/data
    healthcheck:
      test: ["CMD", "mc", "ready", "local"]
      interval: 10s
      timeout: 5s
      retries: 5

volumes:
  postgres_dev_data:
  redis_dev_data:
  minio_dev_data:
```

初始化数据库脚本：

```sql
-- docker/init-db.sql
-- 开发环境初始化：启用必要扩展
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- UUID v7 支持（PostgreSQL 16 可通过 pgcrypto 生成）
-- 实际 UUID v7 生成逻辑在 TypeORM Entity 中使用自定义函数
```

### 1.3 生产环境 docker-compose.yml

```yaml
# docker/docker-compose.yml
version: "3.9"

services:
  # ==================== 反向代理 ====================
  nginx:
    image: nginx:1.24-alpine
    container_name: we-erp-nginx
    restart: always
    ports:
      - "80:80"
      - "443:443"
    volumes:
      - ./nginx/default.conf:/etc/nginx/conf.d/default.conf:ro
      - ./nginx/ssl:/etc/nginx/ssl:ro
      - web_static:/usr/share/nginx/html:ro
      - nginx_logs:/var/log/nginx
    depends_on:
      api:
        condition: service_healthy
    healthcheck:
      test: ["CMD", "wget", "--spider", "-q", "http://localhost/health"]
      interval: 30s
      timeout: 5s
      retries: 3
      start_period: 10s
    deploy:
      resources:
        limits:
          cpus: "0.5"
          memory: 256M
        reservations:
          cpus: "0.1"
          memory: 64M
    networks:
      - we-erp-net

  # ==================== API 服务 ====================
  api:
    build:
      context: ..
      dockerfile: docker/Dockerfile.server
    container_name: we-erp-api
    restart: always
    environment:
      NODE_ENV: production
      PORT: 3000
      DATABASE_URL: ${DATABASE_URL}
      REDIS_URL: ${REDIS_URL}
      JWT_SECRET: ${JWT_SECRET}
      JWT_PUBLIC_KEY: ${JWT_PUBLIC_KEY}
      JWT_PRIVATE_KEY: ${JWT_PRIVATE_KEY}
      MINIO_ENDPOINT: minio
      MINIO_PORT: 9000
      MINIO_ACCESS_KEY: ${MINIO_ACCESS_KEY}
      MINIO_SECRET_KEY: ${MINIO_SECRET_KEY}
      MINIO_BUCKET: ${MINIO_BUCKET:-we-erp}
    depends_on:
      postgres:
        condition: service_healthy
      redis:
        condition: service_healthy
    healthcheck:
      test: ["CMD", "wget", "--spider", "-q", "http://localhost:3000/api/v1/health/live"]
      interval: 30s
      timeout: 5s
      retries: 3
      start_period: 40s
    deploy:
      resources:
        limits:
          cpus: "2.0"
          memory: 1024M
        reservations:
          cpus: "0.5"
          memory: 256M
    networks:
      - we-erp-net

  # ==================== 数据库 ====================
  postgres:
    image: postgres:16-alpine
    container_name: we-erp-postgres
    restart: always
    environment:
      POSTGRES_DB: ${POSTGRES_DB}
      POSTGRES_USER: ${POSTGRES_USER}
      POSTGRES_PASSWORD: ${POSTGRES_PASSWORD}
      # 性能调优（容器内存 2G 场景）
      POSTGRES_INITDB_ARGS: "--encoding=UTF-8 --lc-collate=C --lc-ctype=C"
    command:
      - "postgres"
      - "-c"
      - "shared_buffers=512MB"
      - "-c"
      - "effective_cache_size=1536MB"
      - "-c"
      - "work_mem=16MB"
      - "-c"
      - "maintenance_work_mem=128MB"
      - "-c"
      - "max_connections=100"
      - "-c"
      - "wal_level=replica"
      - "-c"
      - "archive_mode=on"
      - "-c"
      - "archive_command=cp %p /var/lib/postgresql/wal_archive/%f"
      - "-c"
      - "log_min_duration_statement=200"
      - "-c"
      - "log_checkpoints=on"
      - "-c"
      - "log_connections=on"
      - "-c"
      - "log_disconnections=on"
    ports:
      - "127.0.0.1:5432:5432"  # 仅本机可访问
    volumes:
      - postgres_data:/var/lib/postgresql/data
      - postgres_wal_archive:/var/lib/postgresql/wal_archive
      - ./init-db.sql:/docker-entrypoint-initdb.d/01-init.sql:ro
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U ${POSTGRES_USER} -d ${POSTGRES_DB}"]
      interval: 10s
      timeout: 5s
      retries: 5
      start_period: 30s
    deploy:
      resources:
        limits:
          cpus: "2.0"
          memory: 2048M
        reservations:
          cpus: "0.5"
          memory: 512M
    networks:
      - we-erp-net

  # ==================== 缓存 ====================
  redis:
    image: redis:7-alpine
    container_name: we-erp-redis
    restart: always
    command: >
      redis-server
      --appendonly yes
      --maxmemory 512mb
      --maxmemory-policy allkeys-lru
      --requirepass ${REDIS_PASSWORD}
      --save 60 1000
      --save 300 100
    ports:
      - "127.0.0.1:6379:6379"  # 仅本机可访问
    volumes:
      - redis_data:/data
    healthcheck:
      test: ["CMD", "redis-cli", "-a", "${REDIS_PASSWORD}", "ping"]
      interval: 10s
      timeout: 3s
      retries: 5
    deploy:
      resources:
        limits:
          cpus: "1.0"
          memory: 1024M
        reservations:
          cpus: "0.25"
          memory: 256M
    networks:
      - we-erp-net

  # ==================== 监控 ====================
  prometheus:
    image: prom/prometheus:v2.51.0
    container_name: we-erp-prometheus
    restart: always
    command:
      - "--config.file=/etc/prometheus/prometheus.yml"
      - "--storage.tsdb.retention.time=30d"
      - "--storage.tsdb.retention.size=10GB"
      - "--web.enable-lifecycle"
    ports:
      - "127.0.0.1:9090:9090"
    volumes:
      - ./prometheus/prometheus.yml:/etc/prometheus/prometheus.yml:ro
      - ./alertmanager/alert_rules.yml:/etc/prometheus/alert_rules.yml:ro
      - prometheus_data:/prometheus
    depends_on:
      - api
    networks:
      - we-erp-net

  grafana:
    image: grafana/grafana:10.4.0
    container_name: we-erp-grafana
    restart: always
    environment:
      GF_SECURITY_ADMIN_USER: ${GRAFANA_ADMIN_USER:-admin}
      GF_SECURITY_ADMIN_PASSWORD: ${GRAFANA_ADMIN_PASSWORD}
      GF_USERS_ALLOW_SIGN_UP: "false"
      GF_SERVER_ROOT_URL: "${GRAFANA_ROOT_URL:-http://localhost:3001}"
    ports:
      - "127.0.0.1:3001:3000"
    volumes:
      - grafana_data:/var/lib/grafana
      - ./grafana/provisioning:/etc/grafana/provisioning:ro
    depends_on:
      - prometheus
    networks:
      - we-erp-net

  alertmanager:
    image: prom/alertmanager:v0.27.0
    container_name: we-erp-alertmanager
    restart: always
    command:
      - "--config.file=/etc/alertmanager/alertmanager.yml"
      - "--storage.path=/alertmanager"
    ports:
      - "127.0.0.1:9093:9093"
    volumes:
      - ./alertmanager/alertmanager.yml:/etc/alertmanager/alertmanager.yml:ro
      - alertmanager_data:/alertmanager
    networks:
      - we-erp-net

  loki:
    image: grafana/loki:2.9.4
    container_name: we-erp-loki
    restart: always
    command: "-config.file=/etc/loki/loki-config.yml"
    ports:
      - "127.0.0.1:3100:3100"
    volumes:
      - ./loki/loki-config.yml:/etc/loki/loki-config.yml:ro
      - loki_data:/loki
    networks:
      - we-erp-net

networks:
  we-erp-net:
    driver: bridge
    ipam:
      config:
        - subnet: 172.28.0.0/16

volumes:
  postgres_data:
  postgres_wal_archive:
  redis_data:
  web_static:
  nginx_logs:
  prometheus_data:
  grafana_data:
  alertmanager_data:
  loki_data:
```

### 1.4 Dockerfile.server — 后端镜像

多阶段构建，生产镜像使用非 root 用户运行。

```dockerfile
# docker/Dockerfile.server
# ============================================================
# Stage 1: 依赖安装
# ============================================================
FROM node:20-alpine AS deps

WORKDIR /app

# 安装 pnpm
RUN corepack enable && corepack prepare pnpm@latest --activate

# 先复制 workspace 配置（利用 Docker 缓存层）
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/server/package.json ./apps/server/
COPY packages/shared/package.json ./packages/shared/

# 安装生产依赖（包含 devDependencies 用于后续构建）
RUN pnpm install --frozen-lockfile

# ============================================================
# Stage 2: 构建
# ============================================================
FROM deps AS build

WORKDIR /app

# 复制源代码
COPY apps/server/ ./apps/server/
COPY packages/shared/ ./packages/shared/
COPY tsconfig.base.json ./

# 构建共享包和后端
RUN pnpm --filter=shared build && \
    pnpm --filter=server build

# ============================================================
# Stage 3: 生产镜像
# ============================================================
FROM node:20-alpine AS production

WORKDIR /app

# 安装 pnpm（生产环境也需要，因为 workspace 链接依赖它）
RUN corepack enable && corepack prepare pnpm@latest --activate

# 创建非 root 用户
RUN addgroup -g 1001 -S nodejs && \
    adduser -S nestjs -u 1001 -G nodejs

# 从构建阶段复制 package 文件
COPY --from=build /app/package.json /app/pnpm-lock.yaml /app/pnpm-workspace.yaml ./
COPY --from=build /app/apps/server/package.json ./apps/server/
COPY --from=build /app/packages/shared/package.json ./packages/shared/

# 仅安装生产依赖
ENV NODE_ENV=production
RUN pnpm install --frozen-lockfile --prod

# 从构建阶段复制编译产物
COPY --from=build /app/apps/server/dist ./apps/server/dist
COPY --from=build /app/packages/shared/dist ./packages/shared/dist

# 复制迁移文件（生产环境启动时可能需要执行迁移）
COPY --from=build /app/apps/server/src/migrations ./apps/server/dist/migrations

# 设置文件所有权
RUN chown -R nestjs:nodejs /app

# 切换到非 root 用户
USER nestjs

# 暴露端口
EXPOSE 3000

# 健康检查
HEALTHCHECK --interval=30s --timeout=5s --retries=3 --start-period=40s \
  CMD wget --spider -q http://localhost:3000/api/v1/health/live || exit 1

# 启动命令
CMD ["node", "apps/server/dist/main.js"]
```

### 1.5 Dockerfile.web — 前端镜像

```dockerfile
# docker/Dockerfile.web
# ============================================================
# Stage 1: 依赖安装
# ============================================================
FROM node:20-alpine AS deps

WORKDIR /app

RUN corepack enable && corepack prepare pnpm@latest --activate

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/web/package.json ./apps/web/
COPY packages/shared/package.json ./packages/shared/

RUN pnpm install --frozen-lockfile

# ============================================================
# Stage 2: 构建
# ============================================================
FROM deps AS build

WORKDIR /app

# 构建参数：API 地址（注入到前端运行时）
ARG VITE_API_BASE_URL=/api/v1
ENV VITE_API_BASE_URL=$VITE_API_BASE_URL

COPY apps/web/ ./apps/web/
COPY packages/shared/ ./packages/shared/
COPY tsconfig.base.json ./

RUN pnpm --filter=shared build && \
    pnpm --filter=web build

# ============================================================
# Stage 3: Nginx 服务
# ============================================================
FROM nginx:1.24-alpine AS production

# 移除默认配置
RUN rm /etc/nginx/conf.d/default.conf

# 复制自定义 Nginx 配置
COPY docker/nginx/default.conf /etc/nginx/conf.d/default.conf

# 从构建阶段复制静态文件
COPY --from=build /app/apps/web/dist /usr/share/nginx/html

# 设置文件所有权
RUN chown -R nginx:nginx /usr/share/nginx/html && \
    chown -R nginx:nginx /var/cache/nginx && \
    chown -R nginx:nginx /var/log/nginx && \
    touch /var/run/nginx.pid && \
    chown nginx:nginx /var/run/nginx.pid

# 非 root 用户运行
USER nginx

EXPOSE 80

HEALTHCHECK --interval=30s --timeout=3s --retries=3 \
  CMD wget --spider -q http://localhost/ || exit 1

CMD ["nginx", "-g", "daemon off;"]
```

### 1.6 Nginx 配置

```nginx
# docker/nginx/default.conf

upstream api_backend {
    server api:3000;
    keepalive 32;
}

# ==================== HTTP → HTTPS 重定向 ====================
server {
    listen 80;
    server_name _;

    # 健康检查端点（不需要 HTTPS）
    location /health {
        access_log off;
        return 200 'ok';
        add_header Content-Type text/plain;
    }

    # 其他请求重定向到 HTTPS
    location / {
        return 301 https://$host$request_uri;
    }
}

# ==================== HTTPS 主配置 ====================
server {
    listen 443 ssl http2;
    server_name _;

    # ---------- SSL/TLS ----------
    ssl_certificate     /etc/nginx/ssl/fullchain.pem;
    ssl_certificate_key /etc/nginx/ssl/privkey.pem;
    ssl_protocols       TLSv1.2 TLSv1.3;
    ssl_ciphers         ECDHE-ECDSA-AES128-GCM-SHA256:ECDHE-RSA-AES128-GCM-SHA256:ECDHE-ECDSA-AES256-GCM-SHA384:ECDHE-RSA-AES256-GCM-SHA384;
    ssl_prefer_server_ciphers on;
    ssl_session_cache   shared:SSL:10m;
    ssl_session_timeout 10m;
    ssl_session_tickets off;

    # OCSP Stapling（证书就绪后启用）
    # ssl_stapling on;
    # ssl_stapling_verify on;

    # ---------- 安全头 ----------
    add_header X-Frame-Options "SAMEORIGIN" always;
    add_header X-Content-Type-Options "nosniff" always;
    add_header X-XSS-Protection "1; mode=block" always;
    add_header Referrer-Policy "strict-origin-when-cross-origin" always;
    add_header Content-Security-Policy "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self' wss:;" always;
    add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;

    # ---------- Gzip 压缩 ----------
    gzip on;
    gzip_vary on;
    gzip_proxied any;
    gzip_comp_level 6;
    gzip_min_length 256;
    gzip_types
        text/plain
        text/css
        text/xml
        text/javascript
        application/json
        application/javascript
        application/xml
        application/rss+xml
        image/svg+xml
        font/opentype
        font/ttf
        font/woff
        font/woff2;

    # ---------- 日志 ----------
    access_log /var/log/nginx/access.log;
    error_log  /var/log/nginx/error.log warn;

    # ---------- 文件上传限制 ----------
    client_max_body_size 50m;

    # ---------- API 反向代理 ----------
    location /api/ {
        proxy_pass http://api_backend;
        proxy_http_version 1.1;

        # 请求头透传
        proxy_set_header Host              $host;
        proxy_set_header X-Real-IP         $remote_addr;
        proxy_set_header X-Forwarded-For   $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;

        # Keepalive
        proxy_set_header Connection "";

        # 超时设置
        proxy_connect_timeout 10s;
        proxy_send_timeout    30s;
        proxy_read_timeout    60s;

        # 缓冲（API 不缓存）
        proxy_buffering off;
        proxy_request_buffering off;

        # 错误处理
        proxy_intercept_errors on;
        error_page 502 503 504 /50x.html;
    }

    # ---------- 健康检查代理 ----------
    location /health {
        proxy_pass http://api_backend/api/v1/health/live;
        proxy_http_version 1.1;
        proxy_set_header Connection "";
        access_log off;
    }

    # ---------- Prometheus 指标（内部访问） ----------
    # 仅在 Prometheus 网络内可达，不对外暴露
    location /metrics {
        # 生产环境中通过内部网络访问，不经过 Nginx
        return 404;
    }

    # ---------- WebSocket（预留） ----------
    location /ws/ {
        proxy_pass http://api_backend;
        proxy_http_version 1.1;
        proxy_set_header Upgrade    $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host       $host;
        proxy_set_header X-Real-IP  $remote_addr;
        proxy_read_timeout 86400s;
    }

    # ---------- 前端静态文件 ----------
    location / {
        root /usr/share/nginx/html;
        index index.html;
        try_files $uri $uri/ /index.html;

        # 静态资源长缓存（文件名含 hash）
        location ~* \.(js|css|png|jpg|jpeg|gif|ico|svg|woff|woff2|ttf|eot)$ {
            expires 1y;
            add_header Cache-Control "public, immutable";
            access_log off;
        }

        # HTML 不缓存（确保用户获取最新版本）
        location ~* \.html$ {
            expires -1;
            add_header Cache-Control "no-cache, no-store, must-revalidate";
        }
    }

    # ---------- 错误页面 ----------
    location = /50x.html {
        root /usr/share/nginx/html;
        internal;
    }

    # ---------- 禁止访问隐藏文件 ----------
    location ~ /\. {
        deny all;
        access_log off;
        log_not_found off;
    }
}
```

---

## 2. CI/CD 流水线

### 2.1 概述

```
feature/* ──→ develop ──→ main
   │            │ CI       │ CI + CD
   │            │          │
   │            ▼          ▼
   │        持续集成     持续部署
   │        lint/test    构建/发布/部署
   │
   └── PR → develop (需 CI 通过)
```

### 2.2 GitHub Actions CI — develop 分支

```yaml
# .github/workflows/ci.yml
name: CI

on:
  push:
    branches: [develop]
  pull_request:
    branches: [develop, main]

concurrency:
  group: ci-${{ github.ref }}
  cancel-in-progress: true

env:
  NODE_VERSION: "20"
  PNPM_VERSION: "9"

jobs:
  # ==================== 代码检查 ====================
  lint:
    name: Lint & Format
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4

      - uses: pnpm/action-setup@v4
        with:
          version: ${{ env.PNPM_VERSION }}

      - uses: actions/setup-node@v4
        with:
          node-version: ${{ env.NODE_VERSION }}
          cache: pnpm

      - name: Install dependencies
        run: pnpm install --frozen-lockfile

      - name: ESLint
        run: pnpm -r --parallel run lint

      - name: Prettier check
        run: pnpm -r --parallel run format:check

  # ==================== 类型检查 ====================
  typecheck:
    name: Type Check
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4

      - uses: pnpm/action-setup@v4
        with:
          version: ${{ env.PNPM_VERSION }}

      - uses: actions/setup-node@v4
        with:
          node-version: ${{ env.NODE_VERSION }}
          cache: pnpm

      - name: Install dependencies
        run: pnpm install --frozen-lockfile

      - name: Build shared package
        run: pnpm --filter=shared build

      - name: TypeScript check (server)
        run: pnpm --filter=server typecheck

      - name: TypeScript check (web)
        run: pnpm --filter=server typecheck

  # ==================== 单元测试 ====================
  test:
    name: Unit Tests
    runs-on: ubuntu-latest
    needs: [lint, typecheck]
    services:
      postgres:
        image: postgres:16-alpine
        env:
          POSTGRES_DB: we_erp_test
          POSTGRES_USER: test
          POSTGRES_PASSWORD: test
        ports:
          - 5432:5432
        options: >-
          --health-cmd pg_isready
          --health-interval 10s
          --health-timeout 5s
          --health-retries 5
      redis:
        image: redis:7-alpine
        ports:
          - 6379:6379
        options: >-
          --health-cmd "redis-cli ping"
          --health-interval 10s
          --health-timeout 5s
          --health-retries 5
    steps:
      - uses: actions/checkout@v4

      - uses: pnpm/action-setup@v4
        with:
          version: ${{ env.PNPM_VERSION }}

      - uses: actions/setup-node@v4
        with:
          node-version: ${{ env.NODE_VERSION }}
          cache: pnpm

      - name: Install dependencies
        run: pnpm install --frozen-lockfile

      - name: Build shared package
        run: pnpm --filter=shared build

      - name: Run server tests with coverage
        run: pnpm --filter=server test:cov
        env:
          DATABASE_URL: postgresql://test:test@localhost:5432/we_erp_test
          REDIS_URL: redis://localhost:6379
          JWT_SECRET: test-jwt-secret-for-ci
          NODE_ENV: test

      - name: Upload coverage report
        uses: actions/upload-artifact@v4
        if: always()
        with:
          name: coverage-report
          path: apps/server/coverage/
          retention-days: 7

  # ==================== 构建验证 ====================
  build:
    name: Build Verification
    runs-on: ubuntu-latest
    needs: [lint, typecheck]
    steps:
      - uses: actions/checkout@v4

      - uses: pnpm/action-setup@v4
        with:
          version: ${{ env.PNPM_VERSION }}

      - uses: actions/setup-node@v4
        with:
          node-version: ${{ env.NODE_VERSION }}
          cache: pnpm

      - name: Install dependencies
        run: pnpm install --frozen-lockfile

      - name: Build all packages
        run: pnpm -r run build

      - name: Verify server build output
        run: test -f apps/server/dist/main.js

      - name: Verify web build output
        run: test -f apps/web/dist/index.html
```

### 2.3 GitHub Actions CD — main 分支

```yaml
# .github/workflows/cd.yml
name: CD

on:
  push:
    branches: [main]

concurrency:
  group: cd-${{ github.ref }}
  cancel-in-progress: false

env:
  NODE_VERSION: "20"
  PNPM_VERSION: "9"
  REGISTRY: registry.cn-hangzhou.aliyuncs.com
  IMAGE_PREFIX: we-erp

jobs:
  # ==================== CI 复检 ====================
  ci:
    name: CI Gate
    runs-on: ubuntu-latest
    services:
      postgres:
        image: postgres:16-alpine
        env:
          POSTGRES_DB: we_erp_test
          POSTGRES_USER: test
          POSTGRES_PASSWORD: test
        ports:
          - 5432:5432
        options: >-
          --health-cmd pg_isready
          --health-interval 10s
          --health-timeout 5s
          --health-retries 5
      redis:
        image: redis:7-alpine
        ports:
          - 6379:6379
        options: >-
          --health-cmd "redis-cli ping"
          --health-interval 10s
          --health-timeout 5s
          --health-retries 5
    steps:
      - uses: actions/checkout@v4

      - uses: pnpm/action-setup@v4
        with:
          version: ${{ env.PNPM_VERSION }}

      - uses: actions/setup-node@v4
        with:
          node-version: ${{ env.NODE_VERSION }}
          cache: pnpm

      - run: pnpm install --frozen-lockfile
      - run: pnpm -r --parallel run lint
      - run: pnpm --filter=shared build
      - run: pnpm --filter=server test:cov
        env:
          DATABASE_URL: postgresql://test:test@localhost:5432/we_erp_test
          REDIS_URL: redis://localhost:6379
          JWT_SECRET: test-jwt-secret-for-ci
          NODE_ENV: test
      - run: pnpm -r run build

  # ==================== 构建并推送 Docker 镜像 ====================
  build-and-push:
    name: Build & Push Images
    runs-on: ubuntu-latest
    needs: [ci]
    steps:
      - uses: actions/checkout@v4

      - name: Set up Docker Buildx
        uses: docker/setup-buildx-action@v3

      - name: Login to Alibaba Cloud ACR
        uses: docker/login-action@v3
        with:
          registry: ${{ env.REGISTRY }}
          username: ${{ secrets.ACR_USERNAME }}
          password: ${{ secrets.ACR_PASSWORD }}

      - name: Extract metadata
        id: meta
        run: |
          echo "sha_short=$(git rev-parse --short HEAD)" >> $GITHUB_OUTPUT
          echo "build_date=$(date -u +'%Y-%m-%dT%H:%M:%SZ')" >> $GITHUB_OUTPUT

      # ---------- API 镜像 ----------
      - name: Build and push API image
        uses: docker/build-push-action@v5
        with:
          context: .
          file: docker/Dockerfile.server
          push: true
          tags: |
            ${{ env.REGISTRY }}/${{ env.IMAGE_PREFIX }}/api:latest
            ${{ env.REGISTRY }}/${{ env.IMAGE_PREFIX }}/api:${{ steps.meta.outputs.sha_short }}
          cache-from: type=gha
          cache-to: type=gha,mode=max
          build-args: |
            BUILD_DATE=${{ steps.meta.outputs.build_date }}
            VCS_REF=${{ steps.meta.outputs.sha_short }}

      # ---------- Web 镜像 ----------
      - name: Build and push Web image
        uses: docker/build-push-action@v5
        with:
          context: .
          file: docker/Dockerfile.web
          push: true
          tags: |
            ${{ env.REGISTRY }}/${{ env.IMAGE_PREFIX }}/web:latest
            ${{ env.REGISTRY }}/${{ env.IMAGE_PREFIX }}/web:${{ steps.meta.outputs.sha_short }}
          cache-from: type=gha
          cache-to: type=gha,mode=max
          build-args: |
            VITE_API_BASE_URL=/api/v1

  # ==================== 部署 ====================
  deploy:
    name: Deploy to Production
    runs-on: ubuntu-latest
    needs: [build-and-push]
    environment: production
    steps:
      - uses: actions/checkout@v4

      - name: Extract metadata
        id: meta
        run: |
          echo "sha_short=$(git rev-parse --short HEAD)" >> $GITHUB_OUTPUT

      - name: Deploy via SSH
        uses: appleboy/ssh-action@v1
        with:
          host: ${{ secrets.DEPLOY_HOST }}
          username: ${{ secrets.DEPLOY_USER }}
          key: ${{ secrets.DEPLOY_SSH_KEY }}
          port: ${{ secrets.DEPLOY_PORT || 22 }}
          script: |
            set -euo pipefail

            cd /opt/we-erp

            # 记录当前版本（用于回滚）
            echo "${{ steps.meta.outputs.sha_short }}" > /opt/we-erp/current-version.txt
            cp docker/docker-compose.yml docker/docker-compose.yml.backup

            # 拉取最新镜像
            docker compose pull api nginx

            # 执行数据库迁移（先迁移，后部署）
            docker compose run --rm --no-deps api \
              node -e "require('./apps/server/dist/migrations/run-migrations').runMigrations()"

            # 检查迁移是否成功
            if [ $? -ne 0 ]; then
              echo "MIGRATION_FAILED: Database migration failed, aborting deployment"
              exit 1
            fi

            # 滚动更新 API（先启动新容器，再停旧容器）
            docker compose up -d --no-deps --remove-orphans api

            # 等待 API 健康检查通过
            echo "Waiting for API health check..."
            MAX_RETRIES=30
            RETRY_COUNT=0
            until curl -sf http://localhost:3000/api/v1/health/ready > /dev/null 2>&1; do
              RETRY_COUNT=$((RETRY_COUNT + 1))
              if [ $RETRY_COUNT -ge $MAX_RETRIES ]; then
                echo "HEALTH_CHECK_FAILED: API did not become ready within $MAX_RETRIES retries"
                echo "Rolling back..."
                docker compose -f docker/docker-compose.yml.backup up -d --no-deps api
                exit 1
              fi
              sleep 2
            done
            echo "API health check passed"

            # 更新前端
            docker compose up -d --no-deps --remove-orphans nginx

            # 清理旧镜像
            docker image prune -f

            echo "Deployment complete: ${{ steps.meta.outputs.sha_short }}"

      - name: Verify deployment
        uses: appleboy/ssh-action@v1
        with:
          host: ${{ secrets.DEPLOY_HOST }}
          username: ${{ secrets.DEPLOY_USER }}
          key: ${{ secrets.DEPLOY_SSH_KEY }}
          port: ${{ secrets.DEPLOY_PORT || 22 }}
          script: |
            set -euo pipefail

            # 验证所有服务正常运行
            docker compose ps --format json | jq -r '.[].Health'

            # 验证 API 响应
            HTTP_CODE=$(curl -sf -o /dev/null -w "%{http_code}" https://localhost/api/v1/health/ready || true)
            if [ "$HTTP_CODE" != "200" ]; then
              echo "POST_DEPLOY_CHECK_FAILED: API returned $HTTP_CODE"
              exit 1
            fi

            # 验证前端可访问
            HTTP_CODE=$(curl -sf -o /dev/null -w "%{http_code}" https://localhost/ || true)
            if [ "$HTTP_CODE" != "200" ]; then
              echo "POST_DEPLOY_CHECK_FAILED: Web returned $HTTP_CODE"
              exit 1
            fi

            echo "Post-deployment verification passed"

  # ==================== 回滚通知 ====================
  rollback:
    name: Rollback Notification
    runs-on: ubuntu-latest
    needs: [deploy]
    if: failure()
    steps:
      - name: Notify deployment failure
        uses: appleboy/ssh-action@v1
        with:
          host: ${{ secrets.DEPLOY_HOST }}
          username: ${{ secrets.DEPLOY_USER }}
          key: ${{ secrets.DEPLOY_SSH_KEY }}
          port: ${{ secrets.DEPLOY_PORT || 22 }}
          script: |
            cd /opt/we-erp
            echo "Rolling back to previous version..."
            docker compose -f docker/docker-compose.yml.backup up -d
            echo "Rollback complete"
```

### 2.4 分支保护规则

```yaml
# .github/settings.yml (通过 repository-settings 管理)
# 或通过 GitHub UI 设置

branches:
  main:
    protection:
      required_pull_request_reviews:
        required_approving_review_count: 1
        dismiss_stale_reviews: true
        require_code_owner_reviews: true
      required_status_checks:
        strict: true              # 要求分支是最新的（与目标分支合并后通过）
        contexts:
          - "Lint & Format"
          - "Type Check"
          - "Unit Tests"
          - "Build Verification"
      enforce_admins: true        # 管理员也受规则约束
      restrictions: null          # 不限制谁可以推送
      required_linear_history: true # 线性历史（rebase merge）

  develop:
    protection:
      required_status_checks:
        strict: false
        contexts:
          - "Lint & Format"
          - "Type Check"
          - "Unit Tests"
      enforce_admins: false
      restrictions: null
```

---

## 3. 数据库迁移策略

### 3.1 TypeORM 迁移命令

在 `apps/server/package.json` 中定义脚本：

```json
{
  "scripts": {
    "migration:generate": "typeorm-ts-node-commonjs migration:generate -d src/config/data-source.ts",
    "migration:run": "typeorm-ts-node-commonjs migration:run -d src/config/data-source.ts",
    "migration:revert": "typeorm-ts-node-commonjs migration:revert -d src/config/data-source.ts",
    "migration:show": "typeorm-ts-node-commonjs migration:show -d src/config/data-source.ts",
    "migration:create": "typeorm-ts-node-commonjs migration:create"
  }
}
```

使用示例：

```bash
# 自动生成迁移（基于 Entity 变更）
pnpm --filter=server migration:generate -- src/migrations/AddUserPhoneColumn

# 执行所有待运行迁移
pnpm --filter=server migration:run

# 回滚最近一次迁移（手动确认后执行）
pnpm --filter=server migration:revert

# 查看迁移状态
pnpm --filter=server migration:show

# 手动创建空迁移文件
pnpm --filter=server migration:create src/migrations/CreateIndexForMaterialCode
```

### 3.2 迁移文件顺序

按照 `FIP-001 数据库设计` 中的依赖关系，Phase 1 共 17 个迁移文件，按以下顺序执行：

```
src/migrations/
├── 1700000000001-CreateUuidExtension.ts           # 1.  UUID 扩展
├── 1700000000002-CreateOrganizations.ts           # 2.  组织表
├── 1700000000003-CreateUsers.ts                   # 3.  用户表
├── 1700000000004-CreateRoles.ts                   # 4.  角色表
├── 1700000000005-CreatePermissions.ts             # 5.  权限表
├── 1700000000006-CreateRolePermissions.ts         # 6.  角色-权限关联
├── 1700000000007-CreateUserRoles.ts               # 7.  用户-角色关联
├── 1700000000008-CreateAuditLogs.ts               # 8.  审计日志
├── 1700000000009-CreateCategories.ts              # 9.  分类表（大类/小类树）
├── 1700000000010-CreateStyles.ts                  # 10. 款式表
├── 1700000000011-CreateVendors.ts                 # 11. 客商表
├── 1700000000012-CreateWarehouses.ts              # 12. 仓库表
├── 1700000000013-CreateMaterials.ts               # 13. 饰品主表（依赖分类/款式）
├── 1700000000014-CreateMaterialImages.ts          # 14. 饰品图片（依赖饰品）
├── 1700000000015-CreateInventoryStocks.ts         # 15. 库存表（依赖饰品/仓库）
├── 1700000000016-CreatePurchaseOrders.ts          # 16. 采购单（依赖饰品/客商/仓库）
└── 1700000000017-CreateSalesOrders.ts             # 17. 销售单（依赖饰品/客商/仓库）
```

迁移文件示例：

```typescript
// apps/server/src/migrations/1700000000013-CreateMaterials.ts
import { MigrationInterface, QueryRunner, Table, TableIndex } from 'typeorm';

export class CreateMaterials1700000000013 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.createTable(
      new Table({
        name: 'materials',
        columns: [
          {
            name: 'id',
            type: 'uuid',
            isPrimary: true,
            default: 'uuid_generate_v7()',
          },
          {
            name: 'mater_code',
            type: 'varchar',
            length: '50',
            isUnique: true,
          },
          {
            name: 'category_id',
            type: 'uuid',
          },
          {
            name: 'style_id',
            type: 'uuid',
            isNullable: true,
          },
          {
            name: 'name',
            type: 'varchar',
            length: '200',
          },
          {
            name: 'status',
            type: 'varchar',
            length: '20',
            default: "'in_stock'",
          },
          {
            name: 'ext_data',
            type: 'jsonb',
            default: "'{}'",
          },
          {
            name: 'cost_price',
            type: 'decimal',
            precision: 12,
            scale: 2,
            isNullable: true,
          },
          {
            name: 'tag_price',
            type: 'decimal',
            precision: 12,
            scale: 2,
            isNullable: true,
          },
          {
            name: 'weight',
            type: 'decimal',
            precision: 10,
            scale: 3,
            isNullable: true,
          },
          {
            name: 'org_id',
            type: 'uuid',
          },
          {
            name: 'created_at',
            type: 'timestamptz',
            default: 'now()',
          },
          {
            name: 'updated_at',
            type: 'timestamptz',
            default: 'now()',
          },
          {
            name: 'deleted_at',
            type: 'timestamptz',
            isNullable: true,
          },
        ],
        foreignKeys: [
          {
            columnNames: ['category_id'],
            referencedTableName: 'categories',
            referencedColumnNames: ['id'],
            onDelete: 'RESTRICT',
          },
          {
            columnNames: ['style_id'],
            referencedTableName: 'styles',
            referencedColumnNames: ['id'],
            onDelete: 'SET NULL',
          },
          {
            columnNames: ['org_id'],
            referencedTableName: 'organizations',
            referencedColumnNames: ['id'],
            onDelete: 'CASCADE',
          },
        ],
      }),
      true,
    );

    // GIN 索引用于 JSONB 查询
    await queryRunner.createIndex(
      'materials',
      new TableIndex({
        name: 'idx_materials_ext_data',
        columnNames: ['ext_data'],
        isFulltext: false,
        where: "ext_data != '{}'::jsonb",
      }),
    );

    // 编码前缀索引
    await queryRunner.createIndex(
      'materials',
      new TableIndex({
        name: 'idx_materials_code_prefix',
        columnNames: ['mater_code'],
      }),
    );

    // 状态索引
    await queryRunner.createIndex(
      'materials',
      new TableIndex({
        name: 'idx_materials_status',
        columnNames: ['status'],
      }),
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropTable('materials');
  }
}
```

### 3.3 迁移安全规则

```markdown
## 迁移安全规则

### 强制规则

1. **事务内执行**: TypeORM 默认在事务中执行迁移，PostgreSQL 支持 DDL 事务回滚。
   所有迁移必须保持此默认行为。

2. **禁止破坏性操作一步完成**: 删除列、修改列类型、重命名列等操作必须分多步执行：

   步骤拆分示例 — 删除 `materials.old_column` 列：

   ```
   版本 N (v1.2.0):
   - 新增 `materials.new_column` 列
   - 双写：代码同时写入 old_column 和 new_column

   版本 N+1 (v1.3.0):
   - 数据迁移：UPDATE materials SET new_column = old_column WHERE new_column IS NULL
   - 停止写入 old_column

   版本 N+2 (v1.4.0):
   - 删除 `materials.old_column` 列
   ```

3. **迁移失败自动回滚**: TypeORM 事务机制保证单个迁移失败时自动回滚该迁移的所有操作。

4. **生产环境迁移前必须备份**: CD 流水线中，迁移执行前自动创建数据库快照。

### 迁移文件规范

- 文件名格式: `{timestamp}-{PascalCaseDescription}.ts`
- 必须同时实现 `up()` 和 `down()` 方法
- `down()` 方法必须完全撤销 `up()` 的操作
- 禁止在迁移中使用 ORM Entity（直接使用 QueryRunner SQL）
- 每个迁移文件只做一件事（单一职责）
```

---

## 4. 监控方案

### 4.1 工具选型

| 工具 | 用途 | 选型理由 |
|------|------|----------|
| Prometheus | 指标采集与存储 | 生态丰富、拉取模式适合容器环境 |
| Grafana | 可视化仪表盘 | 支持 Prometheus/Loki 多数据源 |
| Loki | 日志聚合 | 比 ELK 轻量 10x，资源占用低，与 Grafana 原生集成 |
| AlertManager | 告警路由与去重 | 支持分组、抑制、静默，与 Prometheus 原生集成 |

架构图：

```
┌─────────────────────────────────────────────────┐
│                  监控架构                         │
│                                                  │
│  ┌────────┐    ┌──────────────┐    ┌──────────┐ │
│  │ NestJS │───▶│  Prometheus  │───▶│ Grafana  │ │
│  │ /metrics│    │  (pull模式)  │    │ 仪表盘   │ │
│  └────────┘    └──────┬───────┘    └──────────┘ │
│                       │                          │
│  ┌────────┐           ▼           ┌──────────┐  │
│  │  App   │───▶ AlertManager ───▶ │ 钉钉/飞书│  │
│  │ stdout │    └──────────────┘    │ Webhook  │  │
│  └───┬────┘                        └──────────┘  │
│      │                                          │
│      ▼                                          │
│  ┌────────┐    ┌──────────────┐                 │
│  │ Promtail│──▶│    Loki      │───▶ Grafana     │
│  │ (日志) │    │  (日志存储)  │    (日志查询)   │
│  └────────┘    └──────────────┘                 │
└─────────────────────────────────────────────────┘
```

### 4.2 Prometheus 配置

```yaml
# docker/prometheus/prometheus.yml
global:
  scrape_interval: 15s
  evaluation_interval: 15s
  scrape_timeout: 10s

# 告警规则文件
rule_files:
  - alert_rules.yml

# AlertManager 配置
alerting:
  alertmanagers:
    - static_configs:
        - targets:
            - alertmanager:9093

# 采集目标
scrape_configs:
  # ---------- NestJS API ----------
  - job_name: "we-erp-api"
    metrics_path: /api/v1/metrics
    static_configs:
      - targets:
          - api:3000
        labels:
          service: "api"
          env: "production"

  # ---------- PostgreSQL (通过 postgres_exporter) ----------
  - job_name: "postgres"
    static_configs:
      - targets:
          - postgres-exporter:9187
        labels:
          service: "postgres"
          env: "production"

  # ---------- Redis (通过 redis_exporter) ----------
  - job_name: "redis"
    static_configs:
      - targets:
          - redis-exporter:9121
        labels:
          service: "redis"
          env: "production"

  # ---------- Node Exporter (系统指标) ----------
  - job_name: "node"
    static_configs:
      - targets:
          - node-exporter:9100
        labels:
          service: "system"
          env: "production"

  # ---------- Prometheus 自身 ----------
  - job_name: "prometheus"
    static_configs:
      - targets:
          - localhost:9090
```

### 4.3 告警规则

```yaml
# docker/alertmanager/alert_rules.yml
groups:
  # ==================== API 告警 ====================
  - name: api_alerts
    rules:
      - alert: APIHighErrorRate
        expr: |
          (
            sum(rate(http_requests_total{status=~"5.."}[5m]))
            /
            sum(rate(http_requests_total[5m]))
          ) > 0.05
        for: 5m
        labels:
          severity: P0
          team: backend
        annotations:
          summary: "API 错误率超过 5%"
          description: |
            API 5xx 错误率已达 {{ $value | humanizePercentage }}，持续 5 分钟。
            当前 5xx 请求速率: {{ $value }} / 总请求速率。

      - alert: APIHighLatency
        expr: |
          histogram_quantile(0.95, sum(rate(http_request_duration_seconds_bucket[5m])) by (le))
            > 2
        for: 5m
        labels:
          severity: P1
          team: backend
        annotations:
          summary: "API P95 延迟超过 2 秒"
          description: "当前 P95 延迟: {{ $value }}s"

      - alert: APIHealthCheckFailed
        expr: up{job="we-erp-api"} == 0
        for: 1m
        labels:
          severity: P0
          team: backend
        annotations:
          summary: "API 健康检查失败"
          description: "API 实例已停止响应，持续 1 分钟"

  # ==================== 数据库告警 ====================
  - name: postgres_alerts
    rules:
      - alert: PostgresTooManyConnections
        expr: |
          pg_stat_activity_count / pg_settings_max_connections > 0.8
        for: 5m
        labels:
          severity: P1
          team: backend
        annotations:
          summary: "PostgreSQL 连接数超过 80%"
          description: "当前连接数: {{ $value | humanizePercentage }}"

      - alert: PostgresReplicationLag
        expr: pg_replication_lag > 30
        for: 5m
        labels:
          severity: P1
          team: backend
        annotations:
          summary: "PostgreSQL 复制延迟超过 30 秒"

      - alert: PostgresDeadTuples
        expr: |
          pg_stat_user_tables_n_dead_tup / (pg_stat_user_tables_n_live_tup + pg_stat_user_tables_n_dead_tup) > 0.1
        for: 30m
        labels:
          severity: P2
          team: backend
        annotations:
          summary: "死元组比例超过 10%，需要 VACUUM"

  # ==================== Redis 告警 ====================
  - name: redis_alerts
    rules:
      - alert: RedisHighMemory
        expr: |
          redis_memory_used_bytes / redis_memory_max_bytes > 0.8
        for: 5m
        labels:
          severity: P1
          team: backend
        annotations:
          summary: "Redis 内存使用超过 80%"
          description: "当前使用: {{ $value | humanizePercentage }}"

      - alert: RedisLowHitRate
        expr: |
          (
            rate(redis_keyspace_hits_total[5m])
            /
            (rate(redis_keyspace_hits_total[5m]) + rate(redis_keyspace_misses_total[5m]))
          ) < 0.8
        for: 15m
        labels:
          severity: P2
          team: backend
        annotations:
          summary: "Redis 缓存命中率低于 80%"

  # ==================== 系统告警 ====================
  - name: system_alerts
    rules:
      - alert: DiskUsageHigh
        expr: |
          (node_filesystem_size_bytes - node_filesystem_avail_bytes)
          / node_filesystem_size_bytes > 0.85
        for: 10m
        labels:
          severity: P1
          team: devops
        annotations:
          summary: "磁盘使用超过 85%"
          description: "挂载点 {{ $labels.mountpoint }} 使用率: {{ $value | humanizePercentage }}"

      - alert: MemoryUsageHigh
        expr: |
          (node_memory_MemTotal_bytes - node_memory_MemAvailable_bytes)
          / node_memory_MemTotal_bytes > 0.9
        for: 5m
        labels:
          severity: P1
          team: devops
        annotations:
          summary: "内存使用超过 90%"

      - alert: CPUUsageHigh
        expr: |
          100 - (avg by(instance)(rate(node_cpu_seconds_total{mode="idle"}[5m])) * 100) > 80
        for: 10m
        labels:
          severity: P2
          team: devops
        annotations:
          summary: "CPU 使用率超过 80%，持续 10 分钟"
```

### 4.4 AlertManager 配置

```yaml
# docker/alertmanager/alertmanager.yml
global:
  resolve_timeout: 5m

# 告警路由
route:
  group_by: ["alertname", "service"]
  group_wait: 30s          # 首次等待时间
  group_interval: 5m       # 同组新告警间隔
  repeat_interval: 4h      # 重复通知间隔
  receiver: "default"

  routes:
    # P0 — 立即通知
    - match:
        severity: P0
      receiver: "urgent"
      group_wait: 10s
      repeat_interval: 15m

    # P1 — 15 分钟内通知
    - match:
        severity: P1
      receiver: "high"
      group_wait: 1m
      repeat_interval: 1h

    # P2 — 工作时间通知
    - match:
        severity: P2
      receiver: "normal"
      group_wait: 5m
      repeat_interval: 4h

# 接收器
receivers:
  - name: "default"
    webhook_configs:
      - url: "${DINGTALK_WEBHOOK_URL}"
        send_resolved: true

  - name: "urgent"
    webhook_configs:
      - url: "${DINGTALK_WEBHOOK_URL}"
        send_resolved: true
    # P0 可同时发送到多个渠道
    # email_configs:
    #   - to: "devops@company.com"

  - name: "high"
    webhook_configs:
      - url: "${DINGTALK_WEBHOOK_URL}"
        send_resolved: true

  - name: "normal"
    webhook_configs:
      - url: "${DINGTALK_WEBHOOK_URL}"
        send_resolved: true

# 抑制规则（高级别告警抑制低级别）
inhibit_rules:
  - source_match:
      severity: P0
    target_match:
      severity: P1
    equal: ["alertname", "service"]

  - source_match:
      severity: P1
    target_match:
      severity: P2
    equal: ["alertname", "service"]
```

钉钉 Webhook 消息模板（需在 AlertManager 中配合使用）：

```json
{
  "msgtype": "markdown",
  "markdown": {
    "title": "{{ .Status | toUpper }} {{ .CommonLabels.alertname }}",
    "text": "### {{ .Status | toUpper }} {{ .CommonLabels.alertname }}\n\n**级别**: {{ .CommonLabels.severity }}\n**服务**: {{ .CommonLabels.service }}\n\n{{ range .Alerts }}\n---\n**告警**: {{ .Annotations.summary }}\n**详情**: {{ .Annotations.description }}\n**开始时间**: {{ .StartsAt.Format \"2006-01-02 15:04:05\" }}\n{{ end }}"
  }
}
```

### 4.5 NestJS Prometheus 集成

安装依赖：

```bash
pnpm --filter=server add @willsoto/nestjs-prometheus prom-client
```

模块注册：

```typescript
// apps/server/src/config/prometheus.module.ts
import { PrometheusModule } from '@willsoto/nestjs-prometheus';
import { Module } from '@nestjs/common';

@Module({
  imports: [
    PrometheusModule.register({
      defaultMetrics: { enabled: true },
      path: '/api/v1/metrics',
    }),
  ],
})
export class AppPrometheusModule {}
```

自定义业务指标：

```typescript
// apps/server/src/common/metrics/business.metrics.ts
import { Injectable } from '@nestjs/common';
import {
  Registry,
  Counter,
  Histogram,
  Gauge,
  inject,
} from '@willsoto/nestjs-prometheus';

@Injectable()
export class BusinessMetrics {
  // 订单创建计数
  readonly orderCreatedTotal: Counter<string>;
  // 订单金额分布
  readonly orderAmount: Histogram<string>;
  // 当前库存预警数
  readonly inventoryAlertCount: Gauge<string>;
  // 日活跃用户
  readonly dailyActiveUsers: Gauge<string>;

  constructor(@inject(Registry) private readonly registry: Registry) {
    this.orderCreatedTotal = new this.registry.Counter({
      name: 'erp_orders_created_total',
      help: 'Total number of orders created',
      labelNames: ['type', 'org_id'] as const,
    });

    this.orderAmount = new this.registry.Histogram({
      name: 'erp_order_amount_cents',
      help: 'Order amount distribution in cents',
      labelNames: ['type'] as const,
      buckets: [1000, 5000, 10000, 50000, 100000, 500000, 1000000],
    });

    this.inventoryAlertCount = new this.registry.Gauge({
      name: 'erp_inventory_alert_count',
      help: 'Number of inventory items below alert threshold',
      labelNames: ['warehouse_id'] as const,
    });

    this.dailyActiveUsers = new this.registry.Gauge({
      name: 'erp_daily_active_users',
      help: 'Number of daily active users',
    });
  }

  incrementOrderCreated(type: string, orgId: string): void {
    this.orderCreatedTotal.inc({ type, org_id: orgId });
  }

  observeOrderAmount(type: string, amountCents: number): void {
    this.orderAmount.observe({ type }, amountCents);
  }

  setInventoryAlertCount(warehouseId: string, count: number): void {
    this.inventoryAlertCount.set({ warehouse_id: warehouseId }, count);
  }

  setDailyActiveUsers(count: number): void {
    this.dailyActiveUsers.set(count);
  }
}
```

HTTP 请求指标中间件：

```typescript
// apps/server/src/common/metrics/http.metrics.ts
import { Injectable, NestMiddleware } from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';
import { Registry, Histogram, Counter } from '@willsoto/nestjs-prometheus';

@Injectable()
export class HttpMetricsMiddleware implements NestMiddleware {
  private readonly requestDuration: Histogram<string>;
  private readonly requestTotal: Counter<string>;

  constructor(private readonly registry: Registry) {
    this.requestDuration = new this.registry.Histogram({
      name: 'http_request_duration_seconds',
      help: 'HTTP request duration in seconds',
      labelNames: ['method', 'route', 'status_code'] as const,
      buckets: [0.01, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10],
    });

    this.requestTotal = new this.registry.Counter({
      name: 'http_requests_total',
      help: 'Total HTTP requests',
      labelNames: ['method', 'route', 'status_code'] as const,
    });
  }

  use(req: Request, res: Response, next: NextFunction): void {
    const start = process.hrtime.bigint();

    res.on('finish', () => {
      const duration = Number(process.hrtime.bigint() - start) / 1e9;
      const route = this.normalizeRoute(req.route?.path || req.path);
      const labels = {
        method: req.method,
        route,
        status_code: String(res.statusCode),
      };

      this.requestDuration.observe(labels, duration);
      this.requestTotal.inc(labels);
    });

    next();
  }

  private normalizeRoute(path: string): string {
    // 将动态路由参数归一化：/api/v1/materials/xxx → /api/v1/materials/:id
    return path
      .replace(/\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, '/:id')
      .replace(/\/\d+/g, '/:id');
  }
}
```

### 4.6 健康检查模块

```typescript
// apps/server/src/modules/health/health.module.ts
import { Module } from '@nestjs/common';
import { TerminusModule } from '@nestjs/terminus';
import { HealthController } from './health.controller';

@Module({
  imports: [TerminusModule],
  controllers: [HealthController],
})
export class HealthModule {}

// --------------------------------------------------
// apps/server/src/modules/health/health.controller.ts
// --------------------------------------------------
import { Controller, Get } from '@nestjs/common';
import {
  HealthCheck,
  HealthCheckService,
  HealthCheckResult,
  TypeOrmHealthIndicator,
  RedisHealthIndicator,
} from '@nestjs/terminus';
import { ApiTags, ApiOperation } from '@nestjs/swagger';

@ApiTags('健康检查')
@Controller('api/v1/health')
export class HealthController {
  constructor(
    private health: HealthCheckService,
    private db: TypeOrmHealthIndicator,
    private redis: RedisHealthIndicator,
  ) {}

  /**
   * 存活检查 — 进程在运行就返回 200
   * 用于 Kubernetes/Docker 判断是否需要重启容器
   */
  @Get('live')
  @ApiOperation({ summary: '存活检查' })
  @HealthCheck()
  liveness(): Promise<HealthCheckResult> {
    return this.health.check([]);
  }

  /**
   * 就绪检查 — 所有依赖服务可用
   * 用于判断容器是否可以接收流量
   */
  @Get('ready')
  @ApiOperation({ summary: '就绪检查' })
  @HealthCheck()
  readiness(): Promise<HealthCheckResult> {
    return this.health.check([
      () => this.db.pingCheck('database', { timeout: 3000 }),
      () => this.redis.pingCheck('redis', { timeout: 3000 }),
    ]);
  }
}
```

### 4.7 监控指标清单

| 类别 | 指标 | 来源 | 告警阈值 |
|------|------|------|----------|
| **基础设施** | CPU 使用率 | node_exporter | >80% 10min |
| | 内存使用率 | node_exporter | >90% 5min |
| | 磁盘使用率 | node_exporter | >85% 10min |
| | 网络错误率 | node_exporter | >1% 5min |
| **PostgreSQL** | 活跃连接数 | postgres_exporter | >80% max_connections |
| | 查询延迟 P95 | pg_stat_statements | >500ms 10min |
| | 锁等待 | pg_locks | >10 持续 5min |
| | 死元组比例 | pg_stat_user_tables | >10% 30min |
| **Redis** | 内存使用 | redis_exporter | >80% maxmemory |
| | 缓存命中率 | redis_exporter | <80% 15min |
| | 连接数 | redis_exporter | >80% maxclients |
| **API** | 请求延迟 P95 | 自定义中间件 | >2s 5min |
| | 请求延迟 P99 | 自定义中间件 | >5s 5min |
| | 5xx 错误率 | 自定义中间件 | >5% 5min |
| | 吞吐量 (req/s) | 自定义中间件 | 监控 |
| **业务** | 日活跃用户 | BusinessMetrics | 监控 |
| | 订单量 | BusinessMetrics | 监控 |
| | 库存预警数 | BusinessMetrics | >0 告警 |

### 4.8 Grafana 仪表盘

Grafana 自动配置（provisioning）：

```yaml
# docker/grafana/provisioning/datasources/datasources.yml
apiVersion: 1

datasources:
  - name: Prometheus
    type: prometheus
    access: proxy
    url: http://prometheus:9090
    isDefault: true
    editable: false

  - name: Loki
    type: loki
    access: proxy
    url: http://loki:3100
    editable: false

  - name: PostgreSQL
    type: postgres
    url: postgres:5432
    database: we_erp
    user: ${GRAFANA_DB_USER}
    secureJsonData:
      password: ${GRAFANA_DB_PASSWORD}
    jsonData:
      sslmode: disable
      maxOpenConns: 5
      maxIdleConns: 2
      connMaxLifetime: 14400
    editable: false
```

```yaml
# docker/grafana/provisioning/dashboards/dashboards.yml
apiVersion: 1

providers:
  - name: "WE-ERP Dashboards"
    orgId: 1
    folder: ""
    type: file
    disableDeletion: false
    editable: true
    options:
      path: /etc/grafana/provisioning/dashboards/json
      foldersFromFilesStructure: false
```

仪表盘 JSON 文件放置在 `docker/grafana/provisioning/dashboards/json/` 目录下，建议包含以下仪表盘：

- `api-overview.json` — API 总览（QPS/延迟/错误率/吞吐量）
- `infrastructure.json` — 基础设施（CPU/内存/磁盘/网络）
- `postgresql.json` — PostgreSQL 详情（连接/查询/锁/复制）
- `redis.json` — Redis 详情（内存/命中率/命令统计）
- `business.json` — 业务指标（订单/库存/活跃用户）

---

## 5. 日志方案

### 5.1 结构化日志配置

安装依赖：

```bash
pnpm --filter=server add winston winston-daily-rotate-file nest-winston
```

Winston 日志模块：

```typescript
// apps/server/src/common/logger/logger.module.ts
import { Module } from '@nestjs/common';
import { WinstonModule } from 'nest-winston';
import * as winston from 'winston';
import * as DailyRotateFile from 'winston-daily-rotate-file';

const logFormat = winston.format.combine(
  winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss.SSS' }),
  winston.format.errors({ stack: true }),
  winston.format.json(),
);

const isProduction = process.env.NODE_ENV === 'production';
const logLevel = isProduction ? 'info' : 'debug';

// 控制台输出（开发环境彩色，生产环境 JSON）
const consoleTransport = new winston.transports.Console({
  format: isProduction
    ? logFormat
    : winston.format.combine(
        winston.format.colorize(),
        winston.format.printf(({ timestamp, level, message, ...meta }) => {
          const metaStr = Object.keys(meta).length ? ` ${JSON.stringify(meta)}` : '';
          return `${timestamp} [${level}]: ${message}${metaStr}`;
        }),
      ),
});

// 应用日志轮转
const appLogRotate = new DailyRotateFile({
  filename: 'logs/application-%DATE%.log',
  datePattern: 'YYYY-MM-DD',
  maxSize: '100m',
  maxFiles: '7d',
  format: logFormat,
  level: logLevel,
});

// 错误日志单独轮转
const errorLogRotate = new DailyRotateFile({
  filename: 'logs/error-%DATE%.log',
  datePattern: 'YYYY-MM-DD',
  maxSize: '100m',
  maxFiles: '30d',
  format: logFormat,
  level: 'error',
});

// 审计日志单独存储（保留 90 天）
const auditLogRotate = new DailyRotateFile({
  filename: 'logs/audit-%DATE%.log',
  datePattern: 'YYYY-MM-DD',
  maxSize: '100m',
  maxFiles: '90d',
  format: logFormat,
  level: 'info',
});

@Module({
  imports: [
    WinstonModule.forRoot({
      level: logLevel,
      transports: [consoleTransport, appLogRotate, errorLogRotate],
    }),
  ],
  exports: [WinstonModule],
})
export class AppLoggerModule {}
```

### 5.2 Request ID 传播中间件

```typescript
// apps/server/src/common/middleware/request-id.middleware.ts
import { Injectable, NestMiddleware } from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { WINSTON_MODULE_PROVIDER } from 'nest-winston';
import { Inject } from '@nestjs/common';
import { Logger } from 'winston';

@Injectable()
export class RequestIdMiddleware implements NestMiddleware {
  constructor(
    @Inject(WINSTON_MODULE_PROVIDER) private readonly logger: Logger,
  ) {}

  use(req: Request, res: Response, next: NextFunction): void {
    const requestId = (req.headers['x-request-id'] as string) || uuidv4();
    const startTime = Date.now();

    // 将 requestId 注入到请求上下文
    req['requestId'] = requestId;
    req['startTime'] = startTime;

    // 设置响应头
    res.setHeader('X-Request-Id', requestId);

    // 创建带 requestId 的子 logger
    req['logger'] = this.logger.child({
      requestId,
      method: req.method,
      path: req.path,
      userAgent: req.headers['user-agent'],
      ip: req.ip,
    });

    // 请求完成时记录
    res.on('finish', () => {
      const duration = Date.now() - startTime;
      const level = res.statusCode >= 500 ? 'error' : res.statusCode >= 400 ? 'warn' : 'info';

      req['logger'].log(level, 'HTTP request completed', {
        statusCode: res.statusCode,
        duration,
        contentLength: res.getHeader('content-length'),
      });
    });

    next();
  }
}
```

### 5.3 日志级别与使用规范

```typescript
// 使用示例：在 Service 中注入 logger

import { Injectable, Inject } from '@nestjs/common';
import { WINSTON_MODULE_PROVIDER } from 'nest-winston';
import { Logger } from 'winston';

@Injectable()
export class PurchaseOrderService {
  constructor(
    @Inject(WINSTON_MODULE_PROVIDER) private readonly logger: Logger,
  ) {}

  async createOrder(dto: CreatePurchaseOrderDto, userId: string) {
    this.logger.info('Creating purchase order', {
      module: 'purchase',
      userId,
      vendorId: dto.vendorId,
      itemCount: dto.items.length,
    });

    try {
      const order = await this.repository.save(/* ... */);

      this.logger.info('Purchase order created', {
        module: 'purchase',
        orderId: order.id,
        orderNo: order.orderNo,
        userId,
      });

      return order;
    } catch (error) {
      this.logger.error('Failed to create purchase order', {
        module: 'purchase',
        userId,
        vendorId: dto.vendorId,
        error: error.message,
        stack: error.stack,
      });
      throw error;
    }
  }
}
```

日志级别说明：

| 级别 | 生产环境 | 开发环境 | 使用场景 |
|------|----------|----------|----------|
| `error` | 记录 | 记录 | 未预期异常，需要立即处理 |
| `warn` | 记录 | 记录 | 可恢复的异常、性能退化、即将弃用 |
| `info` | 记录 | 记录 | 业务操作（创建订单、用户登录等） |
| `debug` | 不记录 | 记录 | 调试信息（SQL 查询、缓存命中/未命中等） |
| `audit` | 单独存储 | 单独存储 | 审计日志（数据变更、权限操作等） |

### 5.4 Loki 配置

```yaml
# docker/loki/loki-config.yml
auth_enabled: false

server:
  http_listen_port: 3100
  grpc_listen_port: 9096
  log_level: info

common:
  instance_addr: 127.0.0.1
  path_prefix: /loki
  storage:
    filesystem:
      chunks_directory: /loki/chunks
      rules_directory: /loki/rules
  replication_factor: 1
  ring:
    kvstore:
      store: inmemory

query_range:
  results_cache:
    cache:
      enable_fifocache: true
      fifocache:
        max_size_items: 1024
        validity: 24h

schema_config:
  configs:
    - from: 2024-01-01
      store: tsdb
      object_store: filesystem
      schema: v13
      index:
        prefix: index_
        period: 24h

storage_config:
  filesystem:
    directory: /loki/storage
  tsdb_shipper:
    active_index_directory: /loki/tsdb-index
    cache_location: /loki/tsdb-cache

limits_config:
  reject_old_samples: true
  reject_old_samples_max_age: 168h
  max_query_length: 721h
  allow_structured_metadata: false

analytics:
  reporting_enabled: false
```

日志采集（Promtail 需在宿主机或专用容器运行）：

```yaml
# docker/promtail/promtail-config.yml（参考）
server:
  http_listen_port: 9080
  grpc_listen_port: 0

positions:
  filename: /tmp/positions.yaml

clients:
  - url: http://loki:3100/loki/api/v1/push

scrape_configs:
  - job_name: we-erp-api
    static_configs:
      - targets:
          - localhost
        labels:
          job: we-erp-api
          env: production
          __path__: /var/log/we-erp/application-*.log
    pipeline_stages:
      - json:
          expressions:
            timestamp: timestamp
            level: level
            message: message
            requestId: requestId
            module: module
            userId: userId
      - labels:
          level:
          module:
      - timestamp:
          source: timestamp
          format: "2006-01-02 15:04:05.000"
```

---

## 6. 备份策略

### 6.1 数据库备份脚本

```bash
#!/bin/bash
# scripts/backup/db-backup.sh
# 数据库全量备份脚本 — 每日 02:00 执行

set -euo pipefail

# ==================== 配置 ====================
BACKUP_DIR="/opt/we-erp/backups/database"
RETENTION_DAYS=30
ENCRYPTION_KEY="${BACKUP_ENCRYPTION_KEY}"
DB_HOST="${POSTGRES_HOST:-localhost}"
DB_PORT="${POSTGRES_PORT:-5432}"
DB_NAME="${POSTGRES_DB}"
DB_USER="${POSTGRES_USER}"
TIMESTAMP=$(date +%Y%m%d_%H%M%S)
BACKUP_FILE="${BACKUP_DIR}/${DB_NAME}_${TIMESTAMP}.sql.gz.enc"
LOG_FILE="/var/log/we-erp/backup.log"

# ==================== 日志函数 ====================
log() {
  echo "[$(date '+%Y-%m-%d %H:%M:%S')] $1" | tee -a "${LOG_FILE}"
}

# ==================== 前置检查 ====================
mkdir -p "${BACKUP_DIR}"

if ! command -v openssl &> /dev/null; then
  log "ERROR: openssl not found"
  exit 1
fi

if ! command -v pg_dump &> /dev/null; then
  log "ERROR: pg_dump not found"
  exit 1
fi

# ==================== 执行备份 ====================
log "Starting database backup: ${DB_NAME}"

pg_dump \
  -h "${DB_HOST}" \
  -p "${DB_PORT}" \
  -U "${DB_USER}" \
  -d "${DB_NAME}" \
  --format=plain \
  --no-owner \
  --no-acl \
  --serializable-deferrable \
  --quote-all-identifier \
  2>> "${LOG_FILE}" \
| gzip \
| openssl enc -aes-256-cbc -salt -pbkdf2 -pass pass:"${ENCRYPTION_KEY}" \
> "${BACKUP_FILE}"

BACKUP_SIZE=$(du -h "${BACKUP_FILE}" | cut -f1)
log "Backup completed: ${BACKUP_FILE} (${BACKUP_SIZE})"

# ==================== 验证备份 ====================
log "Verifying backup integrity..."
if openssl enc -aes-256-cbc -d -pbkdf2 -pass pass:"${ENCRYPTION_KEY}" -in "${BACKUP_FILE}" | gzip -t 2>/dev/null; then
  log "Backup verification: PASSED"
else
  log "ERROR: Backup verification FAILED"
  rm -f "${BACKUP_FILE}"
  exit 1
fi

# ==================== 清理旧备份 ====================
DELETED_COUNT=$(find "${BACKUP_DIR}" -name "*.sql.gz.enc" -mtime +${RETENTION_DAYS} -delete -print | wc -l)
log "Cleaned up ${DELETED_COUNT} old backup(s) (retention: ${RETENTION_DAYS} days)"

# ==================== 可选：上传到远程存储 ====================
# aws s3 cp "${BACKUP_FILE}" s3://we-erp-backups/database/ 2>/dev/null && log "Uploaded to S3" || true
# aliyun oss cp "${BACKUP_FILE}" oss://we-erp-backups/database/ 2>/dev/null && log "Uploaded to OSS" || true

log "Backup process completed successfully"
```

### 6.2 WAL 归档配置

PostgreSQL WAL（Write-Ahead Log）归档确保时间点恢复（PITR）能力。

已在 `docker-compose.yml` 中配置的参数：

```yaml
# PostgreSQL command 参数中已包含：
command:
  - "postgres"
  - "-c" "wal_level=replica"
  - "-c" "archive_mode=on"
  - "-c" "archive_command=cp %p /var/lib/postgresql/wal_archive/%f"
```

WAL 归档清理脚本：

```bash
#!/bin/bash
# scripts/backup/wal-cleanup.sh
# 清理 7 天前的 WAL 归档文件

set -euo pipefail

WAL_ARCHIVE_DIR="/var/lib/postgresql/wal_archive"
RETENTION_DAYS=7
LOG_FILE="/var/log/we-erp/wal-cleanup.log"

echo "[$(date '+%Y-%m-%d %H:%M:%S')] Starting WAL archive cleanup" >> "${LOG_FILE}"

DELETED_COUNT=$(find "${WAL_ARCHIVE_DIR}" -name "*.wal" -o -name "*.backup" | \
  xargs -I {} sh -c 'test $(find "$1" -mtime +${RETENTION_DAYS}) && rm "$1" && echo deleted' _ {} 2>/dev/null | wc -l)

REMAINING=$(ls -1 "${WAL_ARCHIVE_DIR}" 2>/dev/null | wc -l)

echo "[$(date '+%Y-%m-%d %H:%M:%S')] Deleted ${DELETED_COUNT} old WAL file(s), ${REMAINING} remaining" >> "${LOG_FILE}"
```

### 6.3 文件备份脚本

```bash
#!/bin/bash
# scripts/backup/files-backup.sh
# MinIO 文件备份 — 每周日全量同步

set -euo pipefail

BACKUP_DIR="/opt/we-erp/backups/files"
MINIO_ENDPOINT="${MINIO_ENDPOINT:-localhost:9000}"
MINIO_BUCKET="${MINIO_BUCKET:-we-erp}"
MINIO_ALIAS="backup-source"
RETENTION_DAYS=90
TIMESTAMP=$(date +%Y%m%d)
LOG_FILE="/var/log/we-erp/files-backup.log"

log() {
  echo "[$(date '+%Y-%m-%d %H:%M:%S')] $1" | tee -a "${LOG_FILE}"
}

# ==================== 配置 mc 客户端 ====================
mc alias set "${MINIO_ALIAS}" \
  "http://${MINIO_ENDPOINT}" \
  "${MINIO_ACCESS_KEY}" \
  "${MINIO_SECRET_KEY}" \
  2>> "${LOG_FILE}"

# ==================== 全量同步 ====================
TARGET_DIR="${BACKUP_DIR}/${TIMESTAMP}"
mkdir -p "${TARGET_DIR}"

log "Starting full file sync: ${MINIO_BUCKET} → ${TARGET_DIR}"

mc mirror "${MINIO_ALIAS}/${MINIO_BUCKET}" "${TARGET_DIR}" \
  --overwrite \
  --watch false \
  2>> "${LOG_FILE}"

FILE_COUNT=$(find "${TARGET_DIR}" -type f | wc -l)
TOTAL_SIZE=$(du -sh "${TARGET_DIR}" | cut -f1)
log "Sync completed: ${FILE_COUNT} files, ${TOTAL_SIZE}"

# ==================== 清理旧备份 ====================
DELETED_COUNT=$(find "${BACKUP_DIR}" -maxdepth 1 -type d -mtime +${RETENTION_DAYS} -exec rm -rf {} + -print | wc -l)
log "Cleaned up ${DELETED_COUNT} old backup(s) (retention: ${RETENTION_DAYS} days)"
```

### 6.4 定时任务配置

```cron
# /etc/cron.d/we-erp-backup
# 系统级 crontab — 备份定时任务

SHELL=/bin/bash
PATH=/usr/local/bin:/usr/bin:/bin
MAILTO=""

# 数据库全量备份 — 每日 02:00
0 2 * * * root /opt/we-erp/scripts/backup/db-backup.sh >> /var/log/we-erp/backup.log 2>&1

# WAL 归档清理 — 每日 03:00
0 3 * * * root /opt/we-erp/scripts/backup/wal-cleanup.sh >> /var/log/we-erp/wal-cleanup.log 2>&1

# 文件全量备份 — 每周日 04:00
0 4 * * 0 root /opt/we-erp/scripts/backup/files-backup.sh >> /var/log/we-erp/files-backup.log 2>&1

# 快照创建 — 每月 1 日 01:00 (需要云平台 API 支持)
# 0 1 1 * * root /opt/we-erp/scripts/backup/snapshot-create.sh >> /var/log/we-erp/snapshot.log 2>&1
```

### 6.5 灾备与恢复

#### 恢复目标

| 指标 | 目标值 | 说明 |
|------|--------|------|
| RTO（恢复时间目标） | < 4 小时 | 从灾难到恢复服务 |
| RPO（恢复点目标） | < 1 小时 | 最大可接受数据丢失 |

#### 恢复演练

```bash
#!/bin/bash
# scripts/backup/recovery-test.sh
# 数据库恢复测试 — 每季度执行
# 在独立的测试环境中运行，不影响生产

set -euo pipefail

# ==================== 配置 ====================
TEST_DB_HOST="${TEST_POSTGRES_HOST:-localhost}"
TEST_DB_PORT="${TEST_POSTGRES_PORT:-5433}"
TEST_DB_NAME="we_erp_recovery_test"
BACKUP_DIR="/opt/we-erp/backups/database"
ENCRYPTION_KEY="${BACKUP_ENCRYPTION_KEY}"
LOG_FILE="/var/log/we-erp/recovery-test.log"
REPORT_FILE="/opt/we-erp/backups/recovery-test-report.txt"

log() {
  echo "[$(date '+%Y-%m-%d %H:%M:%S')] $1" | tee -a "${LOG_FILE}"
}

# ==================== 选择最新备份 ====================
LATEST_BACKUP=$(ls -t "${BACKUP_DIR}"/*.sql.gz.enc 2>/dev/null | head -1)
if [ -z "${LATEST_BACKUP}" ]; then
  log "ERROR: No backup files found"
  exit 1
fi

log "Testing recovery from: ${LATEST_BACKUP}"

# ==================== 记录开始时间 ====================
START_TIME=$(date +%s)

# ==================== 创建测试数据库 ====================
psql -h "${TEST_DB_HOST}" -p "${TEST_DB_PORT}" -U postgres \
  -c "DROP DATABASE IF EXISTS ${TEST_DB_NAME};" 2>> "${LOG_FILE}"
psql -h "${TEST_DB_HOST}" -p "${TEST_DB_PORT}" -U postgres \
  -c "CREATE DATABASE ${TEST_DB_NAME};" 2>> "${LOG_FILE}"

# ==================== 解密并恢复 ====================
openssl enc -aes-256-cbc -d -pbkdf2 \
  -pass pass:"${ENCRYPTION_KEY}" \
  -in "${LATEST_BACKUP}" \
| gunzip \
| psql -h "${TEST_DB_HOST}" -p "${TEST_DB_PORT}" -U postgres -d "${TEST_DB_NAME}" \
  2>> "${LOG_FILE}"

# ==================== 记录结束时间 ====================
END_TIME=$(date +%s)
DURATION=$((END_TIME - START_TIME))

# ==================== 数据完整性验证 ====================
TABLE_COUNT=$(psql -h "${TEST_DB_HOST}" -p "${TEST_DB_PORT}" -U postgres -d "${TEST_DB_NAME}" \
  -t -c "SELECT count(*) FROM information_schema.tables WHERE table_schema = 'public';" | tr -d ' ')

MATERIAL_COUNT=$(psql -h "${TEST_DB_HOST}" -p "${TEST_DB_PORT}" -U postgres -d "${TEST_DB_NAME}" \
  -t -c "SELECT count(*) FROM materials;" | tr -d ' ')

USER_COUNT=$(psql -h "${TEST_DB_HOST}" -p "${TEST_DB_PORT}" -U postgres -d "${TEST_DB_NAME}" \
  -t -c "SELECT count(*) FROM users;" | tr -d ' ')

# ==================== 生成报告 ====================
cat > "${REPORT_FILE}" << EOF
=====================================
数据库恢复测试报告
=====================================
测试日期: $(date '+%Y-%m-%d %H:%M:%S')
备份文件: ${LATEST_BACKUP}
恢复耗时: ${DURATION} 秒 ($((DURATION / 60)) 分钟)
-------------------------------------
数据验证:
  表数量: ${TABLE_COUNT}
  饰品记录数: ${MATERIAL_COUNT}
  用户记录数: ${USER_COUNT}
-------------------------------------
结论: 恢复${RESULT}
EOF

log "Recovery test completed in ${DURATION} seconds"
log "Tables: ${TABLE_COUNT}, Materials: ${MATERIAL_COUNT}, Users: ${USER_COUNT}"

# 清理测试数据库
psql -h "${TEST_DB_HOST}" -p "${TEST_DB_PORT}" -U postgres \
  -c "DROP DATABASE IF EXISTS ${TEST_DB_NAME};" 2>> "${LOG_FILE}"

log "Test database cleaned up"
```

---

## 7. 环境变量管理

### 7.1 .env.example 模板

```bash
# .env.example
# 此文件提交到 Git，作为环境变量模板
# 复制为 .env 并填入实际值：cp .env.example .env

# ==================== 应用 ====================
NODE_ENV=development
PORT=3000

# ==================== 数据库 ====================
POSTGRES_HOST=localhost
POSTGRES_PORT=5432
POSTGRES_DB=we_erp
POSTGRES_USER=we_erp
POSTGRES_PASSWORD=changeme
DATABASE_URL=postgresql://we_erp:changeme@localhost:5432/we_erp

# ==================== Redis ====================
REDIS_HOST=localhost
REDIS_PORT=6379
REDIS_PASSWORD=
REDIS_URL=redis://localhost:6379

# ==================== JWT ====================
JWT_SECRET=changeme-to-random-64-char-string
JWT_PUBLIC_KEY=
JWT_PRIVATE_KEY=
JWT_ACCESS_EXPIRY=15m
JWT_REFRESH_EXPIRY=7d

# ==================== MinIO ====================
MINIO_ENDPOINT=localhost
MINIO_PORT=9000
MINIO_ACCESS_KEY=minioadmin
MINIO_SECRET_KEY=minioadmin
MINIO_BUCKET=we-erp
MINIO_USE_SSL=false

# ==================== 阿里云 OSS（Phase 2 可选） ====================
OSS_ACCESS_KEY_ID=
OSS_ACCESS_KEY_SECRET=
OSS_BUCKET=
OSS_REGION=oss-cn-hangzhou
OSS_ENDPOINT=https://oss-cn-hangzhou.aliyuncs.com

# ==================== 监控 ====================
GRAFANA_ADMIN_USER=admin
GRAFANA_ADMIN_PASSWORD=changeme
GRAFANA_ROOT_URL=http://localhost:3001

# ==================== 告警 ====================
DINGTALK_WEBHOOK_URL=

# ==================== 备份 ====================
BACKUP_ENCRYPTION_KEY=changeme-to-random-32-char-string
```

### 7.2 .gitignore 配置

```gitignore
# .gitignore 中必须包含
.env
.env.local
.env.production
*.pem
*.key
```

### 7.3 敏感变量清单

以下变量严禁出现在代码仓库、日志或前端中：

| 变量 | 用途 | 注入方式 |
|------|------|----------|
| `DATABASE_URL` | 数据库连接串（含密码） | Docker Secrets / CI 环境变量 |
| `REDIS_URL` | Redis 连接串（含密码） | Docker Secrets / CI 环境变量 |
| `JWT_SECRET` | JWT 签名密钥 | Docker Secrets / CI 环境变量 |
| `JWT_PUBLIC_KEY` | JWT 验证公钥 | Docker Secrets / 挂载文件 |
| `JWT_PRIVATE_KEY` | JWT 签名私钥 | Docker Secrets / 挂载文件 |
| `MINIO_ACCESS_KEY` | MinIO 访问密钥 | Docker Secrets / CI 环境变量 |
| `MINIO_SECRET_KEY` | MinIO 密钥 | Docker Secrets / CI 环境变量 |
| `OSS_ACCESS_KEY_ID` | 阿里云 OSS AK | Docker Secrets / CI 环境变量 |
| `OSS_ACCESS_KEY_SECRET` | 阿里云 OSS SK | Docker Secrets / CI 环境变量 |
| `BACKUP_ENCRYPTION_KEY` | 备份加密密钥 | Docker Secrets / CI 环境变量 |
| `GRAFANA_ADMIN_PASSWORD` | Grafana 管理员密码 | Docker Secrets / CI 环境变量 |
| `DINGTALK_WEBHOOK_URL` | 钉钉 Webhook 地址 | Docker Secrets / CI 环境变量 |

### 7.4 生产环境变量注入

通过 Docker Secrets（推荐）或 CI 环境变量注入。

方式一 — Docker Secrets（适用于 Docker Swarm / 手动部署）：

```bash
# 创建 secret 文件
echo "postgresql://user:pass@db:5432/we_erp" | docker secret create we_erp_database_url -

# docker-compose.yml 中引用
services:
  api:
    secrets:
      - database_url
    environment:
      DATABASE_URL_FILE: /run/secrets/database_url

secrets:
  database_url:
    external: true
```

方式二 — CI 环境变量（当前方案，适用于 GitHub Actions）：

```yaml
# CD 流水线中通过 GitHub Secrets 注入
deploy:
  steps:
    - name: Deploy via SSH
      uses: appleboy/ssh-action@v1
      env:
        DATABASE_URL: ${{ secrets.DATABASE_URL }}
        REDIS_URL: ${{ secrets.REDIS_URL }}
        JWT_SECRET: ${{ secrets.JWT_SECRET }}
      # ... 其他敏感变量
```

服务器上的 `.env` 文件（手动维护，权限 600）：

```bash
# /opt/we-erp/.env — 生产环境变量
# 权限: chmod 600 .env
# 所有者: root:root

NODE_ENV=production
PORT=3000
DATABASE_URL=postgresql://prod_user:STRONG_PASSWORD@postgres:5432/we_erp
REDIS_URL=redis://:STRONG_PASSWORD@redis:6379
JWT_SECRET=64-char-random-string
# ... 其他变量
```

---

## 8. 健康检查

### 8.1 检查端点

| 端点 | 用途 | 检查内容 | HTTP 200 条件 |
|------|------|----------|---------------|
| `GET /api/v1/health/live` | 存活检查 | 进程在运行 | 始终返回 200 |
| `GET /api/v1/health/ready` | 就绪检查 | DB + Redis 可连接 | 所有依赖健康 |

### 8.2 Docker HEALTHCHECK

在 `Dockerfile.server` 和 `docker-compose.yml` 中已配置：

```yaml
# docker-compose.yml — API 服务
api:
  healthcheck:
    test: ["CMD", "wget", "--spider", "-q", "http://localhost:3000/api/v1/health/live"]
    interval: 30s
    timeout: 5s
    retries: 3
    start_period: 40s
```

### 8.3 Nginx 健康检查

```nginx
# nginx 配置中已包含
location /health {
    proxy_pass http://api_backend/api/v1/health/live;
    proxy_http_version 1.1;
    proxy_set_header Connection "";
    access_log off;
}
```

外部负载均衡器或监控系统可以通过 `GET /health` 检查整体服务可用性。

### 8.4 健康检查实现

已在第 4.6 节中提供完整的 `HealthModule` 和 `HealthController` 实现。核心逻辑：

- `/api/v1/health/live` — 调用 `health.check([])` ，不做任何依赖检查，仅确认进程存活
- `/api/v1/health/ready` — 调用 `health.check([db.pingCheck, redis.pingCheck])` ，确认数据库和 Redis 均可连接

---

## 附录

### A. 完整部署检查清单

```markdown
## 生产部署前检查清单

### 基础设施
- [ ] 服务器资源满足最低要求（2C/4G 以上）
- [ ] Docker 和 Docker Compose 已安装
- [ ] SSL 证书已部署到 docker/nginx/ssl/ 目录
- [ ] DNS 已配置指向服务器 IP

### 安全
- [ ] 所有默认密码已更改
- [ ] .env 文件权限设置为 600
- [ ] PostgreSQL 端口仅绑定 127.0.0.1
- [ ] Redis 端口仅绑定 127.0.0.1
- [ ] JWT_SECRET 已设置为强随机字符串（64 字符）
- [ ] 备份加密密钥已配置

### 服务
- [ ] docker compose up -d 所有服务正常启动
- [ ] docker compose ps 显示所有服务 healthy
- [ ] curl https://DOMAIN/api/v1/health/ready 返回 200
- [ ] curl https://DOMAIN/ 返回前端页面
- [ ] SSL 证书有效期正常

### 监控
- [ ] Prometheus 可访问且正在采集数据
- [ ] Grafana 可访问且仪表盘已加载
- [ ] AlertManager 告警通道已测试
- [ ] 钉钉/飞书 Webhook 可收到测试消息

### 备份
- [ ] 数据库备份脚本已测试执行
- [ ] cron 定时任务已配置
- [ ] 备份文件加密且可解密恢复
```

### B. 服务器最低配置

| 资源 | 最低配置 | 推荐配置 |
|------|----------|----------|
| CPU | 2 核 | 4 核 |
| 内存 | 4 GB | 8 GB |
| 磁盘 | 50 GB SSD | 100 GB SSD |
| 网络 | 5 Mbps | 10 Mbps |

内存分配参考（8 GB 服务器）：

```
PostgreSQL:   2 GB (shared_buffers=512MB + OS cache)
Redis:        1 GB (maxmemory=512MB + 开销)
API:          1 GB (Node.js heap)
Nginx:        256 MB
Prometheus:   512 MB
Grafana:      256 MB
Loki:         256 MB
AlertManager: 128 MB
OS + 其他:    ~2.5 GB
```
