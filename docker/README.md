# WE-ERP 本地 Docker 部署指南

## 架构概览

项目采用微服务架构，通过 Docker Compose 管理所有服务：

```
┌─────────────────────────────────────────────────────────────┐
│                     Docker Network                          │
│                     (we-erp-dev)                            │
├─────────────────────────────────────────────────────────────┤
│                                                              │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐     │
│  │   Frontend   │  │   Backend    │  │    MinIO     │     │
│  │   (React)    │──▶│   (NestJS)   │──▶│  (Object)   │     │
│  │   :5173      │  │   :3000      │  │  :9000/9001  │     │
│  └──────────────┘  └──────┬───────┘  └──────────────┘     │
│                           │                                  │
│                    ┌──────┴──────┐                          │
│                    │   Redis     │                          │
│                    │   :6379     │                          │
│                    └──────┬──────┘                          │
│                           │                                  │
│                    ┌──────┴──────┐                          │
│                    │  PostgreSQL │                          │
│                    │   :5432     │                          │
│                    └─────────────┘                          │
│                                                              │
└─────────────────────────────────────────────────────────────┘
```

## Volume 分离架构

为便于 DevOps 运维，数据库和存储数据使用独立 Volume：

```yaml
volumes:
  postgres_data:  # PostgreSQL 数据持久化
  redis_data:     # Redis 数据持久化
  minio_data:     # MinIO 对象存储持久化
```

### Volume 优势

1. **数据与容器分离**：容器删除不影响数据
2. **便于备份**：可独立备份 Volume
3. **便于迁移**：Volume 可在不同环境间迁移
4. **便于恢复**：Volume 损坏时可快速恢复

### Volume 管理命令

```bash
# 查看 Volume
docker volume ls | grep we-erp

# 备份 Volume
docker run --rm -v we-erp-docker_postgres_data:/data -v $(pwd):/backup \
  alpine tar czf /backup/postgres_backup.tar.gz /data

# 恢复 Volume
docker run --rm -v we-erp-docker_postgres_data:/data -v $(pwd):/backup \
  alpine tar xzf /backup/postgres_backup.tar.gz -C /

# 删除 Volume（谨慎使用）
docker volume rm we-erp-docker_postgres_data
```

## 快速启动

### 前置要求

- Docker 20.10+
- Docker Compose 2.0+
- pnpm 9+ (如果本地开发)

### 启动步骤

1. **配置环境变量**

```bash
# 复制环境变量模板
cp .env.example .env

# 编辑配置（可选）
vim .env
```

2. **一键启动**

```bash
# 赋予执行权限
chmod +x docker/start.sh docker/stop.sh

# 启动所有服务
./docker/start.sh
```

启动脚本会自动完成：
- 构建前后端 Docker 镜像
- 启动所有服务容器
- 初始化 MinIO bucket
- 运行数据库迁移
- 加载种子数据

3. **访问应用**

| 服务 | 地址 | 说明 |
|------|------|------|
| 前端应用 | http://localhost:5173 | React Web 界面 |
| 后端API | http://localhost:3000 | NestJS API |
| API文档 | http://localhost:3000/api/docs | Swagger/OpenAPI |
| MinIO控制台 | http://localhost:9001 | 对象存储管理 (minioadmin/minioadmin) |

## 常用命令

### 服务管理

```bash
cd docker

# 启动所有服务
docker-compose up -d

# 停止所有服务
docker-compose down

# 重启所有服务
docker-compose restart

# 重启单个服务
docker-compose restart backend

# 查看服务状态
docker-compose ps

# 查看服务日志
docker-compose logs -f

# 查看特定服务日志
docker-compose logs -f backend
```

### 数据库管理

```bash
cd docker

# 进入 PostgreSQL 容器
docker-compose exec postgres psql -U postgres -d we_erp

# 运行数据库迁移
docker-compose exec backend npm run migration:run

# 回滚迁移
docker-compose exec backend npm run migration:revert

# 加载种子数据
docker-compose exec backend npm run seed:run
```

### MinIO 管理

```bash
cd docker

# 初始化 Bucket
./init-minio.sh

# 或在容器内执行
docker-compose exec minio sh -c "
  wget -qO /usr/local/bin/mc https://dl.min.io/client/mc/release/linux-amd64/mc && \
  chmod +x /usr/local/bin/mc && \
  mc alias set local http://localhost:9000 minioadmin minioadmin
"

# 创建 Bucket
docker-compose exec minio mc mb --ignore-existing local/we-erp-uploads

# 列出 Bucket
docker-compose exec minio mc ls local/
```

### 开发模式

```bash
# 后端热重载已通过 volume 挂载实现
# 修改 apps/server/ 下文件会自动重新编译

# 前端热重载已通过 volume 挂载实现
# 修改 apps/web/ 下文件会自动刷新

# 查看实时日志
cd docker && docker-compose logs -f backend frontend
```

## Volume 备份与恢复

### 备份策略

```bash
#!/bin/bash
# backup.sh

BACKUP_DIR="./backups/$(date +%Y%m%d_%H%M%S)"
mkdir -p $BACKUP_DIR

echo "开始备份..."

# 备份 PostgreSQL
docker run --rm \
  -v we-erp-docker_postgres_data:/data \
  -v $(pwd)/$BACKUP_DIR:/backup \
  alpine tar czf /backup/postgres.tar.gz /data

# 备份 Redis
docker run --rm \
  -v we-erp-docker_redis_data:/data \
  -v $(pwd)/$BACKUP_DIR:/backup \
  alpine tar czf /backup/redis.tar.gz /data

# 备份 MinIO
docker run --rm \
  -v we-erp-docker_minio_data:/data \
  -v $(pwd)/$BACKUP_DIR:/backup \
  alpine tar czf /backup/minio.tar.gz /data

echo "备份完成: $BACKUP_DIR"
```

### 恢复策略

```bash
#!/bin/bash
# restore.sh

BACKUP_FILE=$1

if [ -z "$BACKUP_FILE" ]; then
  echo "用法: ./restore.sh <备份目录>"
  exit 1
fi

# 停止服务
cd docker && docker-compose stop

# 恢复 PostgreSQL
docker run --rm \
  -v we-erp-docker_postgres_data:/data \
  -v $(pwd)/$BACKUP_FILE:/backup \
  alpine sh -c "rm -rf /data/* && tar xzf /backup/postgres.tar.gz -C /"

# 恢复 Redis
docker run --rm \
  -v we-erp-docker_redis_data:/data \
  -v $(pwd)/$BACKUP_FILE:/backup \
  alpine sh -c "rm -rf /data/* && tar xzf /backup/redis.tar.gz -C /"

# 恢复 MinIO
docker run --rm \
  -v we-erp-docker_minio_data:/data \
  -v $(pwd)/$BACKUP_FILE:/backup \
  alpine sh -c "rm -rf /data/* && tar xzf /backup/minio.tar.gz -C /"

# 重启服务
docker-compose start

echo "恢复完成"
```

## 故障排查

### 服务无法启动

```bash
# 查看容器日志
cd docker && docker-compose logs [service_name]

# 检查容器状态
docker-compose ps

# 检查资源占用
docker stats
```

### 数据库连接失败

```bash
# 检查 PostgreSQL 是否就绪
docker-compose exec postgres pg_isready -U postgres -d we_erp

# 检查网络连接
docker-compose exec backend ping postgres
```

### Volume 权限问题

```bash
# 修复 Volume 权限
docker-compose exec backend chown -R node:node /app
```

### 清理所有资源（谨慎使用）

```bash
cd docker

# 停止并删除容器、网络、volumes
docker-compose down -v

# 删除所有镜像
docker-compose down --rmi all -v

# 清理未使用的 Docker 资源
docker system prune -a
```

## 生产环境部署建议

1. **使用生产环境配置**
   - 创建 `docker-compose.prod.yml`
   - 使用强密码和密钥
   - 启用 HTTPS

2. **Volume 持久化策略**
   - 使用云存储（如 AWS EBS、Azure Disk）
   - 定期自动备份
   - 跨区域复制

3. **监控与日志**
   - 集成 Prometheus/Grafana
   - 集中式日志（ELK/Loki）
   - 健康检查和告警

4. **安全加固**
   - 限制网络访问
   - 使用 secrets 管理敏感信息
   - 定期更新基础镜像

## 端口说明

| 服务 | 端口 | 用途 |
|------|------|------|
| Frontend | 5173 | React 开发服务器 |
| Backend | 3000 | NestJS API 服务器 |
| PostgreSQL | 5432 | 数据库 |
| Redis | 6379 | 缓存/队列 |
| MinIO API | 9000 | 对象存储 API |
| MinIO Console | 9001 | MinIO 管理控制台 |

## 默认账号密码

| 服务 | 用户名 | 密码 | 说明 |
|------|--------|------|------|
| PostgreSQL | postgres | postgres | 数据库 |
| MinIO | minioadmin | minioadmin | 对象存储 |

⚠️ **注意**：生产环境请务必修改默认密码！