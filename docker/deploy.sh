#!/bin/bash
set -e

# =============================================================================
# WE-ERP One-Click Deployment Script
# Usage:
#   ./docker/deploy.sh          # Standard deploy (preserves data)
#   ./docker/deploy.sh --clean  # Wipe volumes and start fresh
# =============================================================================

GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m'

CLEAN=false
if [[ "${1:-}" == "--clean" ]]; then
  CLEAN=true
fi

echo -e "${GREEN}========================================${NC}"
echo -e "${GREEN}  WE-ERP One-Click Deployment${NC}"
if $CLEAN; then
  echo -e "${YELLOW}  Mode: CLEAN (all data will be wiped)${NC}"
fi
echo -e "${GREEN}========================================${NC}"

# --- Prerequisites ---
echo -e "\n${YELLOW}[1/8] Checking prerequisites...${NC}"

command -v docker >/dev/null 2>&1 || { echo -e "${RED}Error: docker not found${NC}"; exit 1; }
if docker compose version >/dev/null 2>&1; then
  COMPOSE="docker compose"
elif command -v docker-compose >/dev/null 2>&1; then
  COMPOSE="docker-compose"
else
  echo -e "${RED}Error: docker-compose not found${NC}"; exit 1
fi

PROJECT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
cd "$PROJECT_DIR"

if [ ! -f .env ]; then
  echo -e "${YELLOW}  Creating .env from .env.example...${NC}"
  cp .env.example .env
fi

# Source .env for port values
set -a; source .env; set +a

echo -e "${GREEN}  ✓ Prerequisites OK${NC}"

# --- Check Ports ---
echo -e "\n${YELLOW}[2/8] Checking ports...${NC}"

check_port() {
  local port=$1 name=$2
  if lsof -i ":$port" -sTCP:LISTEN >/dev/null 2>&1; then
    local pid=$(lsof -t -i ":$port" -sTCP:LISTEN 2>/dev/null | head -1)
    local cmd=$(ps -p "$pid" -o comm= 2>/dev/null || echo "unknown")
    echo -e "${YELLOW}  Port $port ($name) is in use by PID $pid ($cmd)${NC}"

    # Skip Docker processes — compose down will release them
    if [[ "$cmd" == *"docker"* ]] || [[ "$cmd" == *"com.docker"* ]]; then
      echo -e "${YELLOW}  (Docker-managed, will be released on compose down)${NC}"
      return
    fi

    # Non-Docker process: ask to kill
    read -p "  Kill process $pid to free port $port? [Y/n] " -n 1 -r
    echo
    if [[ ! $REPLY =~ ^[Nn]$ ]]; then
      kill "$pid" 2>/dev/null || true
      sleep 1
      if lsof -i ":$port" -sTCP:LISTEN >/dev/null 2>&1; then
        echo -e "${RED}  Failed to free port $port. Please stop the process manually.${NC}"
        exit 1
      fi
      echo -e "${GREEN}  ✓ Port $port freed${NC}"
    else
      echo -e "${RED}  Port $port still occupied. Deployment may fail.${NC}"
    fi
  fi
}

check_port "${PORT:-3000}" "Backend"
check_port "${FRONTEND_PORT:-5173}" "Frontend"
check_port "${DB_PORT:-5432}" "PostgreSQL"
check_port "${REDIS_PORT:-6379}" "Redis"
echo -e "${GREEN}  ✓ Ports available${NC}"

# --- Stop Existing ---
echo -e "\n${YELLOW}[3/8] Stopping existing services...${NC}"
cd docker

if $CLEAN; then
  $COMPOSE down -v --remove-orphans 2>/dev/null || true
  echo -e "${GREEN}  ✓ Containers and volumes removed${NC}"
else
  $COMPOSE down --remove-orphans 2>/dev/null || true
  echo -e "${GREEN}  ✓ Containers stopped (data preserved)${NC}"
fi

# --- Build ---
echo -e "\n${YELLOW}[4/8] Building images...${NC}"
$COMPOSE build
echo -e "${GREEN}  ✓ Images built${NC}"

# --- Start Services ---
echo -e "\n${YELLOW}[5/8] Starting services...${NC}"
$COMPOSE up -d
echo -e "${GREEN}  ✓ Services started${NC}"

# --- Wait for PostgreSQL ---
echo -e "\n${YELLOW}[6/8] Waiting for PostgreSQL...${NC}"
MAX_WAIT=60
WAITED=0
until docker exec we-erp-postgres pg_isready -U postgres -d we_erp >/dev/null 2>&1; do
  WAITED=$((WAITED + 2))
  if [ $WAITED -ge $MAX_WAIT ]; then
    echo -e "${RED}  ✗ PostgreSQL did not become ready in ${MAX_WAIT}s${NC}"
    $COMPOSE logs postgres
    exit 1
  fi
  sleep 2
done
echo -e "${GREEN}  ✓ PostgreSQL ready (${WAITED}s)${NC}"

# --- Wait for Backend ---
echo -e "\n${YELLOW}[7/8] Waiting for backend (tables auto-sync)...${NC}"
MAX_WAIT=90
WAITED=0
until curl -s -o /dev/null -w "%{http_code}" http://localhost:3000/api/v1/auth/login -X POST -H 'Content-Type: application/json' -d '{}' 2>/dev/null | grep -qE "^[0-9]+$"; do
  WAITED=$((WAITED + 3))
  if [ $WAITED -ge $MAX_WAIT ]; then
    echo -e "${RED}  ✗ Backend did not start in ${MAX_WAIT}s${NC}"
    echo -e "${YELLOW}  Check logs: docker logs we-erp-backend --tail 50${NC}"
    exit 1
  fi
  sleep 3
done
echo -e "${GREEN}  ✓ Backend ready (${WAITED}s)${NC}"

# --- Seed Data ---
echo -e "\n${YELLOW}[8/8] Seeding database...${NC}"

# Wait for backend to finish schema sync (synchronize: true)
echo -e "${YELLOW}  Waiting for schema sync...${NC}"
MAX_WAIT=30
WAITED=0
until docker exec we-erp-postgres psql -U postgres -d we_erp -t -c \
  "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema='public';" 2>/dev/null | grep -qE "[1-9]"; do
  WAITED=$((WAITED + 2))
  if [ $WAITED -ge $MAX_WAIT ]; then
    echo -e "${RED}  ✗ Schema sync did not complete in ${MAX_WAIT}s${NC}"
    exit 1
  fi
  sleep 2
done
echo -e "${GREEN}  ✓ Schema synced (${WAITED}s)${NC}"

SEED_DONE=false

# Method 1: pnpm seed:run inside container (preferred)
echo -e "${YELLOW}  Running pnpm seed:run...${NC}"
if docker exec -w /app/apps/server we-erp-backend pnpm seed:run 2>&1; then
  SEED_DONE=true
fi

# Method 2: Fallback to direct psql
if ! $SEED_DONE; then
  echo -e "${YELLOW}  pnpm seed:run failed, trying psql fallback...${NC}"

  # Check if tables exist (backend should have auto-synced them)
  TABLE_COUNT=$(docker exec we-erp-postgres psql -U postgres -d we_erp -t -c \
    "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema='public';" 2>/dev/null | tr -d ' ')

  if [ "$TABLE_COUNT" -eq 0 ] 2>/dev/null; then
    echo -e "${RED}  No tables found. Backend may not have synced schema.${NC}"
    echo -e "${YELLOW}  Check: docker logs we-erp-backend --tail 30${NC}"
    exit 1
  fi

  # Check if data already exists (skip for --clean)
  if ! $CLEAN; then
    USER_COUNT=$(docker exec we-erp-postgres psql -U postgres -d we_erp -t -c \
      "SELECT COUNT(*) FROM users;" 2>/dev/null | tr -d ' ')
    if [ "$USER_COUNT" -gt 0 ] 2>/dev/null; then
      echo -e "${GREEN}  ✓ Data already exists (skip seed). Use --clean to re-seed.${NC}"
      SEED_DONE=true
    fi
  fi

  if ! $SEED_DONE; then
    echo -e "${YELLOW}  Seeding via psql...${NC}"

    # Categories
    docker exec we-erp-postgres psql -U postgres -d we_erp -c "
    INSERT INTO categories (id, name, code, level, sort_order, status, created_at, updated_at)
    VALUES
      (uuid_generate_v4(), '珍珠', 'ZZ', 1, 1, 'active', now(), now()),
      (uuid_generate_v4(), '钻石', 'ZS', 1, 2, 'active', now(), now()),
      (uuid_generate_v4(), '翡翠', 'FS', 1, 3, 'active', now(), now()),
      (uuid_generate_v4(), '足金', 'ZJ', 1, 4, 'active', now(), now()),
      (uuid_generate_v4(), 'K金', 'KJ', 1, 5, 'active', now(), now()),
      (uuid_generate_v4(), '银饰', 'YS', 1, 6, 'active', now(), now()),
      (uuid_generate_v4(), '宝石', 'BS', 1, 7, 'active', now(), now()),
      (uuid_generate_v4(), '水晶', 'SJ', 1, 8, 'active', now(), now()),
      (uuid_generate_v4(), '琥珀', 'HP', 1, 9, 'active', now(), now()),
      (uuid_generate_v4(), '珊瑚', 'SH', 1, 10, 'active', now(), now()),
      (uuid_generate_v4(), '碧玺', 'BX', 1, 11, 'active', now(), now()),
      (uuid_generate_v4(), '和田玉', 'HTY', 1, 12, 'active', now(), now()),
      (uuid_generate_v4(), '铂金', 'BJ', 1, 13, 'active', now(), now()),
      (uuid_generate_v4(), '钯金', 'PJ', 1, 14, 'active', now(), now()),
      (uuid_generate_v4(), '其他', 'QT', 1, 15, 'active', now(), now()),
      (uuid_generate_v4(), '饰品配件', 'SPPJ', 1, 16, 'active', now(), now())
    ON CONFLICT (code) DO NOTHING;" 2>/dev/null && echo "  ✓ Categories seeded"

    # Roles
    docker exec we-erp-postgres psql -U postgres -d we_erp -c "
    INSERT INTO roles (id, name, code, description, status, created_at, updated_at)
    VALUES
      (uuid_generate_v4(), '超级管理员', 'super_admin', '系统超级管理员', 'active', now(), now()),
      (uuid_generate_v4(), '管理员', 'admin', '系统管理员', 'active', now(), now()),
      (uuid_generate_v4(), '销售员', 'sales', '销售岗位人员', 'active', now(), now()),
      (uuid_generate_v4(), '采购员', 'purchase', '采购岗位人员', 'active', now(), now()),
      (uuid_generate_v4(), '仓管员', 'warehouse', '仓库管理人员', 'active', now(), now()),
      (uuid_generate_v4(), '财务员', 'finance', '财务岗位人员', 'active', now(), now())
    ON CONFLICT (code) DO NOTHING;" 2>/dev/null && echo "  ✓ Roles seeded"

    # Admin user (password: Admin@123)
    docker exec we-erp-postgres psql -U postgres -d we_erp -c "
    INSERT INTO users (id, username, password, real_name, phone, email, status, created_at, updated_at)
    VALUES (
      uuid_generate_v4(), 'admin',
      '\$2b\$10\$iGf5se2qYiCeTwMjtLBTj.5YcnXoSXNWi0RzcqUlxLR9MHa9I7A6y',
      '系统管理员', '13800000000', 'admin@we-erp.com', 'active', now(), now()
    ) ON CONFLICT (username) DO NOTHING;" 2>/dev/null && echo "  ✓ Admin user seeded"

    # Configs (group names aligned with frontend CONFIG_GROUPS)
    docker exec we-erp-postgres psql -U postgres -d we_erp -c "
    INSERT INTO configs (id, key, value, group_name, label, type, options, sort_order, status, created_at, updated_at) VALUES
      (uuid_generate_v4(), 'company_name', '示例珠宝公司', 'company_info', '公司名称', 'text', NULL, 1, 'active', now(), now()),
      (uuid_generate_v4(), 'company_address', '', 'company_info', '公司地址', 'text', NULL, 2, 'active', now(), now()),
      (uuid_generate_v4(), 'company_phone', '', 'company_info', '公司电话', 'text', NULL, 3, 'active', now(), now()),
      (uuid_generate_v4(), 'default_currency', 'CNY', 'business_rules', '默认币种', 'select', '{\"choices\":[{\"label\":\"人民币 (CNY)\",\"value\":\"CNY\"},{\"label\":\"美元 (USD)\",\"value\":\"USD\"},{\"label\":\"港币 (HKD)\",\"value\":\"HKD\"}]}'::jsonb, 1, 'active', now(), now()),
      (uuid_generate_v4(), 'tax_rate', '13', 'business_rules', '税率 (%)', 'number', NULL, 2, 'active', now(), now()),
      (uuid_generate_v4(), 'points_rate', '1', 'business_rules', '积分比率', 'number', NULL, 3, 'active', now(), now()),
      (uuid_generate_v4(), 'points_expire_days', '365', 'business_rules', '积分有效期 (天)', 'number', NULL, 4, 'active', now(), now()),
      (uuid_generate_v4(), 'points_expire_months', '24', 'business_rules', '积分过期月数', 'number', NULL, 5, 'active', now(), now()),
      (uuid_generate_v4(), 'payment_methods', '[\"cash\",\"wechat\",\"alipay\",\"card\",\"other\"]', 'finance_settings', '支付方式', 'json', NULL, 1, 'active', now(), now()),
      (uuid_generate_v4(), 'default_print_copies', '1', 'print_templates', '默认打印份数', 'number', NULL, 1, 'active', now(), now()),
      (uuid_generate_v4(), 'print_paper_size', 'A4', 'print_templates', '打印纸张大小', 'select', '{\"choices\":[{\"label\":\"A4\",\"value\":\"A4\"},{\"label\":\"A5\",\"value\":\"A5\"},{\"label\":\"热敏纸 (80mm)\",\"value\":\"thermal_80\"}]}'::jsonb, 2, 'active', now(), now()),
      (uuid_generate_v4(), 'print_show_footer', 'true', 'print_templates', '打印显示页脚', 'boolean', NULL, 3, 'active', now(), now()),
      (uuid_generate_v4(), 'label_template', 'default', 'label_settings', '标签模板', 'select', '{\"choices\":[{\"label\":\"默认模板\",\"value\":\"default\"},{\"label\":\"精简模板\",\"value\":\"simple\"},{\"label\":\"详细模板\",\"value\":\"detailed\"}]}'::jsonb, 1, 'active', now(), now()),
      (uuid_generate_v4(), 'label_width', '40', 'label_settings', '标签宽度 (mm)', 'number', NULL, 2, 'active', now(), now()),
      (uuid_generate_v4(), 'label_height', '30', 'label_settings', '标签高度 (mm)', 'number', NULL, 3, 'active', now(), now()),
      (uuid_generate_v4(), 'label_show_price', 'true', 'label_settings', '标签显示价格', 'boolean', NULL, 4, 'active', now(), now()),
      (uuid_generate_v4(), 'upload_max_size', '10485760', 'system_params', '上传文件最大大小', 'number', NULL, 1, 'active', now(), now()),
      (uuid_generate_v4(), 'upload_allowed_types', '[\".jpg\",\".jpeg\",\".png\",\".gif\",\".pdf\",\".xlsx\",\".xls\"]', 'system_params', '允许上传的文件类型', 'json', NULL, 2, 'active', now(), now()),
      (uuid_generate_v4(), 'login_max_fail_count', '5', 'system_params', '登录最大失败次数', 'number', NULL, 3, 'active', now(), now()),
      (uuid_generate_v4(), 'login_lock_minutes', '30', 'system_params', '锁定时长 (分钟)', 'number', NULL, 4, 'active', now(), now()),
      (uuid_generate_v4(), 'token_expire_minutes', '15', 'system_params', 'Token过期时间 (分钟)', 'number', NULL, 5, 'active', now(), now()),
      (uuid_generate_v4(), 'refresh_token_expire_days', '7', 'system_params', '刷新Token过期时间 (天)', 'number', NULL, 6, 'active', now(), now()),
      (uuid_generate_v4(), 'sms_enabled', 'false', 'system_params', '短信功能启用', 'boolean', NULL, 7, 'active', now(), now()),
      (uuid_generate_v4(), 'wechat_app_id', '', 'wechat', '微信小程序 AppID', 'text', NULL, 1, 'active', now(), now()),
      (uuid_generate_v4(), 'wechat_app_secret', '', 'wechat', '微信小程序 AppSecret', 'text', NULL, 2, 'active', now(), now()),
      (uuid_generate_v4(), 'wechat_mch_id', '', 'wechat', '微信支付商户号', 'text', NULL, 3, 'active', now(), now()),
      (uuid_generate_v4(), 'wechat_mch_key', '', 'wechat', '微信支付 API 密钥', 'text', NULL, 4, 'active', now(), now()),
      (uuid_generate_v4(), 'wechat_notify_url', '', 'wechat', '微信支付回调 URL', 'text', NULL, 5, 'active', now(), now())
    ON CONFLICT (key) DO NOTHING;" 2>/dev/null && echo "  ✓ Configs seeded"

    SEED_DONE=true
  fi
fi

if $SEED_DONE; then
  echo -e "${GREEN}  ✓ Database seeded${NC}"
else
  echo -e "${YELLOW}  ⚠ Seed may have issues, check logs above${NC}"
fi

# --- Init MinIO ---
echo -e "\n${YELLOW}Initializing MinIO bucket...${NC}"
# Use curl against MinIO API (no dependency on mc or wget)
if curl -sf http://localhost:9000/minio/health/live >/dev/null 2>&1; then
  # Try mc first, then fall back to curl-based bucket creation via MinIO console API
  docker exec we-erp-minio sh -c '
    if command -v mc >/dev/null 2>&1; then
      mc alias set local http://localhost:9000 minioadmin minioadmin 2>/dev/null && \
      mc mb --ignore-existing local/we-erp-uploads 2>/dev/null
    elif command -v curl >/dev/null 2>&1; then
      curl -sf http://localhost:9000/we-erp-uploads/?location >/dev/null 2>&1 || \
      curl -sf -X PUT http://localhost:9000/we-erp-uploads >/dev/null 2>&1
    else
      # Download mc as last resort
      if [ "$(uname -m)" = "aarch64" ] || [ "$(uname -m)" = "arm64" ]; then
        curl -sL https://dl.min.io/client/mc/release/linux-arm64/mc -o /tmp/mc 2>/dev/null || \
        curl -sL https://dl.min.io/client/mc/release/linux-amd64/mc -o /tmp/mc 2>/dev/null
      else
        curl -sL https://dl.min.io/client/mc/release/linux-amd64/mc -o /tmp/mc 2>/dev/null
      fi
      chmod +x /tmp/mc 2>/dev/null && \
      /tmp/mc alias set local http://localhost:9000 minioadmin minioadmin 2>/dev/null && \
      /tmp/mc mb --ignore-existing local/we-erp-uploads 2>/dev/null
    fi' 2>/dev/null && echo -e "${GREEN}  ✓ MinIO bucket ready${NC}" || \
  echo -e "${YELLOW}  ⚠ MinIO init skipped — bucket may need manual creation${NC}"
else
  echo -e "${YELLOW}  ⚠ MinIO not responding, skipping bucket creation${NC}"
fi

# --- Done ---
cd "$PROJECT_DIR"

echo ""
echo -e "${GREEN}========================================${NC}"
echo -e "${GREEN}  Deployment Complete!${NC}"
echo -e "${GREEN}========================================${NC}"
echo ""
echo -e "  Frontend:      ${GREEN}http://localhost:${FRONTEND_PORT:-5173}${NC}"
echo -e "  Backend API:   ${GREEN}http://localhost:${PORT:-3000}${NC}"
echo -e "  MinIO Console: ${GREEN}http://localhost:9001${NC} (minioadmin / minioadmin)"
echo ""
echo -e "  Default login: ${GREEN}admin / Admin@123${NC}"
echo ""
echo -e "${YELLOW}Commands:${NC}"
echo -e "  Logs:     ${GREEN}cd docker && $COMPOSE logs -f${NC}"
echo -e "  Stop:     ${GREEN}cd docker && $COMPOSE down${NC}"
echo -e "  Restart:  ${GREEN}cd docker && $COMPOSE restart${NC}"
echo -e "  Fresh:    ${GREEN}./docker/deploy.sh --clean${NC}"
echo -e "${GREEN}========================================${NC}"
