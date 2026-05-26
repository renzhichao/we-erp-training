#!/bin/bash

# WE-ERP Docker 开发环境启动脚本

set -e

# 颜色输出
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m' # No Color

echo -e "${GREEN}========================================${NC}"
echo -e "${GREEN}  WE-ERP Docker 开发环境启动${NC}"
echo -e "${GREEN}========================================${NC}"

# 检查 .env 文件
if [ ! -f .env ]; then
    echo -e "${YELLOW}⚠️  未找到 .env 文件，从 .env.example 复制...${NC}"
    cp .env.example .env
    echo -e "${GREEN}✓ .env 文件已创建${NC}"
fi

# 检查 pnpm
if ! command -v pnpm &> /dev/null; then
    echo -e "${YELLOW}⚠️  未安装 pnpm，正在安装...${NC}"
    npm install -g pnpm@9
fi

# 进入 docker 目录
cd docker

# 停止现有容器
echo -e "\n${YELLOW}停止现有容器...${NC}"
docker-compose down 2>/dev/null || true

# 构建镜像
echo -e "\n${GREEN}构建 Docker 镜像...${NC}"
docker-compose build

# 启动服务
echo -e "\n${GREEN}启动服务...${NC}"
docker-compose up -d

# 等待服务就绪
echo -e "\n${YELLOW}等待服务启动...${NC}"
sleep 10

# 检查服务状态
echo -e "\n${GREEN}========================================${NC}"
echo -e "${GREEN}服务状态：${NC}"
echo -e "${GREEN}========================================${NC}"
docker-compose ps

# 初始化 MinIO bucket
echo -e "\n${YELLOW}初始化 MinIO bucket...${NC}"
docker-compose exec -T minio sh -c "
    wget -qO /usr/local/bin/mc https://dl.min.io/client/mc/release/linux-amd64/mc && \
    chmod +x /usr/local/bin/mc && \
    mc alias set local http://localhost:9000 minioadmin minioadmin && \
    mc mb --ignore-existing local/we-erp-uploads && \
    echo '✓ Bucket we-erp-uploads 已创建'
" || echo -e "${YELLOW}MinIO 初始化失败，请手动执行${NC}"

# 运行数据库迁移
echo -e "\n${YELLOW}运行数据库迁移...${NC}"
docker-compose exec backend npm run migration:run || echo -e "${YELLOW}数据库迁移失败，请手动执行${NC}"

# 运行种子数据
echo -e "\n${YELLOW}加载种子数据...${NC}"
docker-compose exec backend npm run seed:run || echo -e "${YELLOW}种子数据加载失败，请手动执行${NC}"

echo -e "\n${GREEN}========================================${NC}"
echo -e "${GREEN}🎉 启动完成！${NC}"
echo -e "${GREEN}========================================${NC}"
echo -e "\n${GREEN}访问地址：${NC}"
echo -e "  ${GREEN}→${NC} 前端应用: http://localhost:5173"
echo -e "  ${GREEN}→${NC} 后端API:  http://localhost:3000"
echo -e "  ${GREEN}→${NC} MinIO控制台: http://localhost:9001 (minioadmin/minioadmin)"
echo -e "\n${YELLOW}常用命令：${NC}"
echo -e "  查看日志: cd docker && docker-compose logs -f"
echo -e "  停止服务: cd docker && docker-compose down"
echo -e "  重启服务: cd docker && docker-compose restart"
echo -e "  查看状态: cd docker && docker-compose ps"
echo -e "${GREEN}========================================${NC}\n"