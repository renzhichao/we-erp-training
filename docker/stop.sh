#!/bin/bash

# WE-ERP Docker 开发环境停止脚本

set -e

GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m'

echo -e "${YELLOW}停止 WE-ERP Docker 服务...${NC}"

cd docker

# 停止并删除容器
docker-compose down

# 可选：删除 volumes（谨慎使用）
# read -p "是否删除数据 volumes? (y/N): " -n 1 -r
# echo
# if [[ $REPLY =~ ^[Yy]$ ]]; then
#     docker-compose down -v
#     echo -e "${GREEN}✓ Volumes 已删除${NC}"
# else
#     echo -e "${YELLOW}Volumes 保留${NC}"
# fi

echo -e "${GREEN}✓ 服务已停止${NC}"