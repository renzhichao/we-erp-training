#!/bin/bash
# 数据库命名规范修复脚本
# 基于 database-naming-rules.md 中定义的规范

set -e

echo "========================================="
echo "WE-ERP 数据库命名规范修复脚本"
echo "========================================="
echo ""

# 颜色定义
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# 函数：打印信息
print_info() {
    echo -e "${GREEN}[INFO]${NC} $1"
}

print_warn() {
    echo -e "${YELLOW}[WARN]${NC} $1"
}

print_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

# 函数：执行 SQL
execute_sql() {
    local sql=$1
    docker exec we-erp-postgres psql -U postgres -d we_erp -c "$sql" 2>&1 | grep -v "^$"
}

# 第一步：检查数据库连接
print_info "检查数据库连接..."
if ! docker exec we-erp-postgres psql -U postgres -d we_erp -c "SELECT 1;" > /dev/null 2>&1; then
    print_error "无法连接到数据库"
    exit 1
fi
print_info "数据库连接正常"
echo ""

# 第二步：删除重复的 camelCase 列
print_info "删除重复的 camelCase 列..."
execute_sql "ALTER TABLE users DROP COLUMN IF EXISTS \"orgId\";"
execute_sql "ALTER TABLE materials DROP COLUMN IF EXISTS \"bigCateId\";"
execute_sql "ALTER TABLE materials DROP COLUMN IF EXISTS \"smallCateId\";"
execute_sql "ALTER TABLE materials DROP COLUMN IF EXISTS \"styleId\";"
execute_sql "ALTER TABLE materials DROP COLUMN IF EXISTS \"warehouseId\";"
execute_sql "ALTER TABLE permissions DROP COLUMN IF EXISTS \"parentId\";"
execute_sql "ALTER TABLE sales DROP COLUMN IF EXISTS \"warehouseId\";"
print_info "重复列删除完成"
echo ""

# 第三步：重命名 camelCase 列为 snake_case
print_info "重命名 camelCase 列为 snake_case..."

# users 表
execute_sql "ALTER TABLE users RENAME COLUMN \"realName\" TO real_name;"
execute_sql "ALTER TABLE users RENAME COLUMN \"lastLoginAt\" TO last_login_at;"
execute_sql "ALTER TABLE users RENAME COLUMN \"lastLoginIp\" TO last_login_ip;"
execute_sql "ALTER TABLE users RENAME COLUMN \"loginFailCount\" TO login_fail_count;"
execute_sql "ALTER TABLE users RENAME COLUMN \"lockedUntil\" TO locked_until;"
execute_sql "ALTER TABLE users RENAME COLUMN \"createdAt\" TO created_at;"
execute_sql "ALTER TABLE users RENAME COLUMN \"updatedAt\" TO updated_at;"
execute_sql "ALTER TABLE users RENAME COLUMN \"deletedAt\" TO deleted_at;"

# roles 表
execute_sql "ALTER TABLE roles RENAME COLUMN \"createdAt\" TO created_at;"
execute_sql "ALTER TABLE roles RENAME COLUMN \"updatedAt\" TO updated_at;"
execute_sql "ALTER TABLE roles RENAME COLUMN \"deletedAt\" TO deleted_at;"

# permissions 表
execute_sql "ALTER TABLE permissions RENAME COLUMN \"parentId\" TO parent_id;"
execute_sql "ALTER TABLE permissions RENAME COLUMN \"createdAt\" TO created_at;"
execute_sql "ALTER TABLE permissions RENAME COLUMN \"updatedAt\" TO updated_at;"
execute_sql "ALTER TABLE permissions RENAME COLUMN \"deletedAt\" TO deleted_at;"

# organizations 表
execute_sql "ALTER TABLE organizations RENAME COLUMN \"parentId\" TO parent_id;"
execute_sql "ALTER TABLE organizations RENAME COLUMN \"sortOrder\" TO sort_order;"
execute_sql "ALTER TABLE organizations RENAME COLUMN \"createdAt\" TO created_at;"
execute_sql "ALTER TABLE organizations RENAME COLUMN \"updatedAt\" TO updated_at;"
execute_sql "ALTER TABLE organizations RENAME COLUMN \"deletedAt\" TO deleted_at;"

# categories 表
execute_sql "ALTER TABLE categories RENAME COLUMN \"parentId\" TO parent_id;"
execute_sql "ALTER TABLE categories RENAME COLUMN \"sortOrder\" TO sort_order;"
execute_sql "ALTER TABLE categories RENAME COLUMN \"createdAt\" TO created_at;"
execute_sql "ALTER TABLE categories RENAME COLUMN \"updatedAt\" TO updated_at;"
execute_sql "ALTER TABLE categories RENAME COLUMN \"deletedAt\" TO deleted_at;"

# materials 表
execute_sql "ALTER TABLE materials RENAME COLUMN \"materialCode\" TO material_code;"
execute_sql "ALTER TABLE materials RENAME COLUMN \"costPrice\" TO cost_price;"
execute_sql "ALTER TABLE materials RENAME COLUMN \"salePrice\" TO sale_price;"
execute_sql "ALTER TABLE materials RENAME COLUMN \"tagPrice\" TO tag_price;"
execute_sql "ALTER TABLE materials RENAME COLUMN \"certNo\" TO cert_no;"
execute_sql "ALTER TABLE materials RENAME COLUMN \"imageUrl\" TO image_url;"
execute_sql "ALTER TABLE materials RENAME COLUMN \"purchaseDate\" TO purchase_date;"
execute_sql "ALTER TABLE materials RENAME COLUMN \"supplierId\" TO supplier_id;"
execute_sql "ALTER TABLE materials RENAME COLUMN \"createdAt\" TO created_at;"
execute_sql "ALTER TABLE materials RENAME COLUMN \"updatedAt\" TO updated_at;"
execute_sql "ALTER TABLE materials RENAME COLUMN \"deletedAt\" TO deleted_at;"

# sales 表
execute_sql "ALTER TABLE sales RENAME COLUMN \"saleNo\" TO sale_no;"
execute_sql "ALTER TABLE sales RENAME COLUMN \"totalAmount\" TO total_amount;"
execute_sql "ALTER TABLE sales RENAME COLUMN \"discount\" TO discount_amount;"
execute_sql "ALTER TABLE sales RENAME COLUMN \"actualAmount\" TO actual_amount;"
execute_sql "ALTER TABLE sales RENAME COLUMN \"pointsEarned\" TO points_earned;"
execute_sql "ALTER TABLE sales RENAME COLUMN \"exchangeRate\" TO exchange_rate;"
execute_sql "ALTER TABLE sales RENAME COLUMN \"createdAt\" TO created_at;"
execute_sql "ALTER TABLE sales RENAME COLUMN \"updatedAt\" TO updated_at;"
execute_sql "ALTER TABLE sales RENAME COLUMN \"deletedAt\" TO deleted_at;"

# purchase_orders 表
execute_sql "ALTER TABLE purchase_orders RENAME COLUMN \"orderNo\" TO order_no;"
execute_sql "ALTER TABLE purchase_orders RENAME COLUMN \"totalAmount\" TO total_amount;"
execute_sql "ALTER TABLE purchase_orders RENAME COLUMN \"exchangeRate\" TO exchange_rate;"
execute_sql "ALTER TABLE purchase_orders RENAME COLUMN \"vendorId\" TO vendor_id;"
execute_sql "ALTER TABLE purchase_orders RENAME COLUMN \"warehouseId\" TO warehouse_id;"
execute_sql "ALTER TABLE purchase_orders RENAME COLUMN \"createdAt\" TO created_at;"
execute_sql "ALTER TABLE purchase_orders RENAME COLUMN \"updatedAt\" TO updated_at;"
execute_sql "ALTER TABLE purchase_orders RENAME COLUMN \"deletedAt\" TO deleted_at;"

# purchase_order_items 表
execute_sql "ALTER TABLE purchase_order_items RENAME COLUMN \"unitPrice\" TO unit_price;"
execute_sql "ALTER TABLE purchase_order_items RENAME COLUMN \"inboundQuantity\" TO inbound_quantity;"
execute_sql "ALTER TABLE purchase_order_items RENAME COLUMN \"styleId\" TO style_id;"
execute_sql "ALTER TABLE purchase_order_items RENAME COLUMN \"sortOrder\" TO sort_order;"
execute_sql "ALTER TABLE purchase_order_items RENAME COLUMN \"createdAt\" TO created_at;"
execute_sql "ALTER TABLE purchase_order_items RENAME COLUMN \"updatedAt\" TO updated_at;"

# inbound_orders 表
execute_sql "ALTER TABLE inbound_orders RENAME COLUMN \"orderNo\" TO order_no;"
execute_sql "ALTER TABLE inbound_orders RENAME COLUMN \"purchaseOrderId\" TO purchase_order_id;"
execute_sql "ALTER TABLE inbound_orders RENAME COLUMN \"totalAmount\" TO total_amount;"
execute_sql "ALTER TABLE inbound_orders RENAME COLUMN \"totalQuantity\" TO total_quantity;"
execute_sql "ALTER TABLE inbound_orders RENAME COLUMN \"exchangeRate\" TO exchange_rate;"
execute_sql "ALTER TABLE inbound_orders RENAME COLUMN \"inboundType\" TO inbound_type;"
execute_sql "ALTER TABLE inbound_orders RENAME COLUMN \"vendorId\" TO vendor_id;"
execute_sql "ALTER TABLE inbound_orders RENAME COLUMN \"warehouseId\" TO warehouse_id;"
execute_sql "ALTER TABLE inbound_orders RENAME COLUMN \"createdAt\" TO created_at;"
execute_sql "ALTER TABLE inbound_orders RENAME COLUMN \"updatedAt\" TO updated_at;"
execute_sql "ALTER TABLE inbound_orders RENAME COLUMN \"deletedAt\" TO deleted_at;"

# inbound_order_items 表
execute_sql "ALTER TABLE inbound_order_items RENAME COLUMN \"orderId\" TO order_id;"
execute_sql "ALTER TABLE inbound_order_items RENAME COLUMN \"purchaseOrderItemId\" TO purchase_order_item_id;"
execute_sql "ALTER TABLE inbound_order_items RENAME COLUMN \"materialId\" TO material_id;"
execute_sql "ALTER TABLE inbound_order_items RENAME COLUMN \"bigCateId\" TO big_cate_id;"
execute_sql "ALTER TABLE inbound_order_items RENAME COLUMN \"smallCateId\" TO small_cate_id;"
execute_sql "ALTER TABLE inbound_order_items RENAME COLUMN \"styleId\" TO style_id;"
execute_sql "ALTER TABLE inbound_order_items RENAME COLUMN \"costPrice\" TO cost_price;"
execute_sql "ALTER TABLE inbound_order_items RENAME COLUMN \"certNo\" TO cert_no;"
execute_sql "ALTER TABLE inbound_order_items RENAME COLUMN \"sortOrder\" TO sort_order;"
execute_sql "ALTER TABLE inbound_order_items RENAME COLUMN \"createdAt\" TO created_at;"
execute_sql "ALTER TABLE inbound_order_items RENAME COLUMN \"updatedAt\" TO updated_at;"

# stock_logs 表
execute_sql "ALTER TABLE stock_logs RENAME COLUMN \"materialId\" TO material_id;"
execute_sql "ALTER TABLE stock_logs RENAME COLUMN \"quantityBefore\" TO quantity_before;"
execute_sql "ALTER TABLE stock_logs RENAME COLUMN \"quantityAfter\" TO quantity_after;"
execute_sql "ALTER TABLE stock_logs RENAME COLUMN \"beforeStatus\" TO before_status;"
execute_sql "ALTER TABLE stock_logs RENAME COLUMN \"afterStatus\" TO after_status;"
execute_sql "ALTER TABLE stock_logs RENAME COLUMN \"warehouseBefore\" TO warehouse_before;"
execute_sql "ALTER TABLE stock_logs RENAME COLUMN \"warehouseAfter\" TO warehouse_after;"
execute_sql "ALTER TABLE stock_logs RENAME COLUMN \"priceBefore\" TO price_before;"
execute_sql "ALTER TABLE stock_logs RENAME COLUMN \"priceAfter\" TO price_after;"
execute_sql "ALTER TABLE stock_logs RENAME COLUMN \"operatorId\" TO operator_id;"
execute_sql "ALTER TABLE stock_logs RENAME COLUMN \"createdAt\" TO created_at;"

# stock_checks 表
execute_sql "ALTER TABLE stock_checks RENAME COLUMN \"checkNo\" TO check_no;"
execute_sql "ALTER TABLE stock_checks RENAME COLUMN \"warehouseId\" TO warehouse_id;"
execute_sql "ALTER TABLE stock_checks RENAME COLUMN \"totalItems\" TO total_items;"
execute_sql "ALTER TABLE stock_checks RENAME COLUMN \"checkedItems\" TO checked_items;"
execute_sql "ALTER TABLE stock_checks RENAME COLUMN \"matchCount\" TO match_count;"
execute_sql "ALTER TABLE stock_checks RENAME COLUMN \"excessCount\" TO excess_count;"
execute_sql "ALTER TABLE stock_checks RENAME COLUMN \"shortageCount\" TO shortage_count;"
execute_sql "ALTER TABLE stock_checks RENAME COLUMN \"startedAt\" TO started_at;"
execute_sql "ALTER TABLE stock_checks RENAME COLUMN \"completedAt\" TO completed_at;"
execute_sql "ALTER TABLE stock_checks RENAME COLUMN \"createdAt\" TO created_at;"
execute_sql "ALTER TABLE stock_checks RENAME COLUMN \"updatedAt\" TO updated_at;"
execute_sql "ALTER TABLE stock_checks RENAME COLUMN \"deletedAt\" TO deleted_at;"

# stock_check_items 表
execute_sql "ALTER TABLE stock_check_items RENAME COLUMN \"stockCheckId\" TO stock_check_id;"
execute_sql "ALTER TABLE stock_check_items RENAME COLUMN \"materialId\" TO material_id;"
execute_sql "ALTER TABLE stock_check_items RENAME COLUMN \"systemQuantity\" TO system_quantity;"
execute_sql "ALTER TABLE stock_check_items RENAME COLUMN \"actualQuantity\" TO actual_quantity;"
execute_sql "ALTER TABLE stock_check_items RENAME COLUMN \"createdAt\" TO created_at;"
execute_sql "ALTER TABLE stock_check_items RENAME COLUMN \"updatedAt\" TO updated_at;"

# styles 表
execute_sql "ALTER TABLE styles RENAME COLUMN \"categoryId\" TO category_id;"
execute_sql "ALTER TABLE styles RENAME COLUMN \"createdAt\" TO created_at;"
execute_sql "ALTER TABLE styles RENAME COLUMN \"updatedAt\" TO updated_at;"
execute_sql "ALTER TABLE styles RENAME COLUMN \"deletedAt\" TO deleted_at;"

# vendors 表
execute_sql "ALTER TABLE vendors RENAME COLUMN \"contactPerson\" TO contact_person;"
execute_sql "ALTER TABLE vendors RENAME COLUMN \"idCard\" TO id_card;"
execute_sql "ALTER TABLE vendors RENAME COLUMN \"bodyData\" TO body_data;"
execute_sql "ALTER TABLE vendors RENAME COLUMN \"pointsTotal\" TO points_total;"
execute_sql "ALTER TABLE vendors RENAME COLUMN \"pointsBalance\" TO points_balance;"
execute_sql "ALTER TABLE vendors RENAME COLUMN \"createdAt\" TO created_at;"
execute_sql "ALTER TABLE vendors RENAME COLUMN \"updatedAt\" TO updated_at;"
execute_sql "ALTER TABLE vendors RENAME COLUMN \"deletedAt\" TO deleted_at;"

# warehouses 表
execute_sql "ALTER TABLE warehouses RENAME COLUMN \"createdAt\" TO created_at;"
execute_sql "ALTER TABLE warehouses RENAME COLUMN \"updatedAt\" TO updated_at;"
execute_sql "ALTER TABLE warehouses RENAME COLUMN \"deletedAt\" TO deleted_at;"

# configs 表
execute_sql "ALTER TABLE configs RENAME COLUMN \"groupName\" TO group_name;"
execute_sql "ALTER TABLE configs RENAME COLUMN \"sortOrder\" TO sort_order;"
execute_sql "ALTER TABLE configs RENAME COLUMN \"createdAt\" TO created_at;"
execute_sql "ALTER TABLE configs RENAME COLUMN \"updatedAt\" TO updated_at;"

# charges 表
execute_sql "ALTER TABLE charges RENAME COLUMN \"chargeNo\" TO charge_no;"
execute_sql "ALTER TABLE charges RENAME COLUMN \"vendorId\" TO vendor_id;"
execute_sql "ALTER TABLE charges RENAME COLUMN \"approvedBy\" TO approved_by;"
execute_sql "ALTER TABLE charges RENAME COLUMN \"createdBy\" TO created_by;"
execute_sql "ALTER TABLE charges RENAME COLUMN \"approvedAt\" TO approved_at;"
execute_sql "ALTER TABLE charges RENAME COLUMN \"rejectReason\" TO reject_reason;"
execute_sql "ALTER TABLE charges RENAME COLUMN \"createdAt\" TO created_at;"
execute_sql "ALTER TABLE charges RENAME COLUMN \"updatedAt\" TO updated_at;"
execute_sql "ALTER TABLE charges RENAME COLUMN \"deletedAt\" TO deleted_at;"

# login_logs 表
execute_sql "ALTER TABLE login_logs RENAME COLUMN \"userId\" TO user_id;"
execute_sql "ALTER TABLE login_logs RENAME COLUMN \"loginTime\" TO login_time;"
execute_sql "ALTER TABLE login_logs RENAME COLUMN \"userAgent\" TO user_agent;"
execute_sql "ALTER TABLE login_logs RENAME COLUMN \"failReason\" TO fail_reason;"
execute_sql "ALTER TABLE login_logs RENAME COLUMN \"createdAt\" TO created_at;"

# files 表
execute_sql "ALTER TABLE files RENAME COLUMN \"originalName\" TO original_name;"
execute_sql "ALTER TABLE files RENAME COLUMN \"mimeType\" TO mime_type;"
execute_sql "ALTER TABLE files RENAME COLUMN \"thumbnailUrl\" TO thumbnail_url;"
execute_sql "ALTER TABLE files RENAME COLUMN \"createdAt\" TO created_at;"
execute_sql "ALTER TABLE files RENAME COLUMN \"updatedAt\" TO updated_at;"
execute_sql "ALTER TABLE files RENAME COLUMN \"deletedAt\" TO deleted_at;"

# file_relations 表
execute_sql "ALTER TABLE file_relations RENAME COLUMN \"entityId\" TO entity_id;"
execute_sql "ALTER TABLE file_relations RENAME COLUMN \"entityType\" TO entity_type;"
execute_sql "ALTER TABLE file_relations RENAME COLUMN \"fileId\" TO file_id;"
execute_sql "ALTER TABLE file_relations RENAME COLUMN \"sortOrder\" TO sort_order;"
execute_sql "ALTER TABLE file_relations RENAME COLUMN \"createdAt\" TO created_at;"

# lend_orders 表
execute_sql "ALTER TABLE lend_orders RENAME COLUMN \"lendNo\" TO lend_no;"
execute_sql "ALTER TABLE lend_orders RENAME COLUMN \"vendorId\" TO vendor_id;"
execute_sql "ALTER TABLE lend_orders RENAME COLUMN \"warehouseId\" TO warehouse_id;"
execute_sql "ALTER TABLE lend_orders RENAME COLUMN \"createdAt\" TO created_at;"
execute_sql "ALTER TABLE lend_orders RENAME COLUMN \"updatedAt\" TO updated_at;"
execute_sql "ALTER TABLE lend_orders RENAME COLUMN \"deletedAt\" TO deleted_at;"

# lend_order_items 表
execute_sql "ALTER TABLE lend_order_items RENAME COLUMN \"materialId\" TO material_id;"
execute_sql "ALTER TABLE lend_order_items RENAME COLUMN \"createdAt\" TO created_at;"

# modify_orders 表
execute_sql "ALTER TABLE modify_orders RENAME COLUMN \"modifyNo\" TO modify_no;"
execute_sql "ALTER TABLE modify_orders RENAME COLUMN \"originalMaterialId\" TO original_material_id;"
execute_sql "ALTER TABLE modify_orders RENAME COLUMN \"newMaterialId\" TO new_material_id;"
execute_sql "ALTER TABLE modify_orders RENAME COLUMN \"createdAt\" TO created_at;"
execute_sql "ALTER TABLE modify_orders RENAME COLUMN \"updatedAt\" TO updated_at;"
execute_sql "ALTER TABLE modify_orders RENAME COLUMN \"deletedAt\" TO deleted_at;"

# dispose_orders 表
execute_sql "ALTER TABLE dispose_orders RENAME COLUMN \"disposeNo\" TO dispose_no;"
execute_sql "ALTER TABLE dispose_orders RENAME COLUMN \"disposeType\" TO dispose_type;"
execute_sql "ALTER TABLE dispose_orders RENAME COLUMN \"totalAmount\" TO total_amount;"
execute_sql "ALTER TABLE dispose_orders RENAME COLUMN \"warehouseId\" TO warehouse_id;"
execute_sql "ALTER TABLE dispose_orders RENAME COLUMN \"createdAt\" TO created_at;"
execute_sql "ALTER TABLE dispose_orders RENAME COLUMN \"updatedAt\" TO updated_at;"
execute_sql "ALTER TABLE dispose_orders RENAME COLUMN \"deletedAt\" TO deleted_at;"

# dispose_order_items 表
execute_sql "ALTER TABLE dispose_order_items RENAME COLUMN \"disposeOrderId\" TO dispose_order_id;"
execute_sql "ALTER TABLE dispose_order_items RENAME COLUMN \"materialId\" TO material_id;"
execute_sql "ALTER TABLE dispose_order_items RENAME COLUMN \"unitPrice\" TO unit_price;"
execute_sql "ALTER TABLE dispose_order_items RENAME COLUMN \"totalPrice\" TO total_price;"
execute_sql "ALTER TABLE dispose_order_items RENAME COLUMN \"createdAt\" TO created_at;"

# sale_payments 表
execute_sql "ALTER TABLE sale_payments RENAME COLUMN \"paymentDate\" TO payment_date;"
execute_sql "ALTER TABLE sale_payments RENAME COLUMN \"createdAt\" TO created_at;"

# wx_exchanges 表
execute_sql "ALTER TABLE wx_exchanges RENAME COLUMN \"createdAt\" TO created_at;"
execute_sql "ALTER TABLE wx_exchanges RENAME COLUMN \"updatedAt\" TO updated_at;"
execute_sql "ALTER TABLE wx_exchanges RENAME COLUMN \"deletedAt\" TO deleted_at;"

# wx_exchange_items 表
execute_sql "ALTER TABLE wx_exchange_items RENAME COLUMN \"createdAt\" TO created_at;"

# wx_policies 表
execute_sql "ALTER TABLE wx_policies RENAME COLUMN \"policyNo\" TO policy_no;"
execute_sql "ALTER TABLE wx_policies RENAME COLUMN \"createdAt\" TO created_at;"
execute_sql "ALTER TABLE wx_policies RENAME COLUMN \"updatedAt\" TO updated_at;"

# wx_config 表
execute_sql "ALTER TABLE wx_config RENAME COLUMN \"createdAt\" TO created_at;"
execute_sql "ALTER TABLE wx_config RENAME COLUMN \"updatedAt\" TO updated_at;"

# mobile_binds 表
execute_sql "ALTER TABLE mobile_binds RENAME COLUMN \"createdAt\" TO created_at;"
execute_sql "ALTER TABLE mobile_binds RENAME COLUMN \"updatedAt\" TO updated_at;"

# point_events 表
execute_sql "ALTER TABLE point_events RENAME COLUMN \"createdAt\" TO created_at;"

# receivables 表
execute_sql "ALTER TABLE receivables RENAME COLUMN \"createdAt\" TO created_at;"
execute_sql "ALTER TABLE receivables RENAME COLUMN \"updatedAt\" TO updated_at;"
execute_sql "ALTER TABLE receivables RENAME COLUMN \"deletedAt\" TO deleted_at;"

# payables 表
execute_sql "ALTER TABLE payables RENAME COLUMN \"createdAt\" TO created_at;"
execute_sql "ALTER TABLE payables RENAME COLUMN \"updatedAt\" TO updated_at;"
execute_sql "ALTER TABLE payables RENAME COLUMN \"deletedAt\" TO deleted_at;"

# transactions 表
execute_sql "ALTER TABLE transactions RENAME COLUMN \"createdAt\" TO created_at;"

print_info "列名重命名完成"
echo ""

# 第四步：创建正确的 FK 约束
print_info "创建正确的 FK 约束..."

# users 表
execute_sql "ALTER TABLE users ADD CONSTRAINT fk_users_org FOREIGN KEY (org_id) REFERENCES organizations(id);"

# materials 表
execute_sql "ALTER TABLE materials ADD CONSTRAINT fk_materials_warehouse FOREIGN KEY (warehouse_id) REFERENCES warehouses(id);"
execute_sql "ALTER TABLE materials ADD CONSTRAINT fk_materials_big_cate FOREIGN KEY (big_cate_id) REFERENCES categories(id);"
execute_sql "ALTER TABLE materials ADD CONSTRAINT fk_materials_small_cate FOREIGN KEY (small_cate_id) REFERENCES categories(id);"
execute_sql "ALTER TABLE materials ADD CONSTRAINT fk_materials_style FOREIGN KEY (style_id) REFERENCES styles(id);"

# permissions 表
execute_sql "ALTER TABLE permissions ADD CONSTRAINT fk_permissions_parent FOREIGN KEY (parent_id) REFERENCES permissions(id);"

# sales 表
execute_sql "ALTER TABLE sales ADD CONSTRAINT fk_sales_vendor FOREIGN KEY (vendor_id) REFERENCES vendors(id);"
execute_sql "ALTER TABLE sales ADD CONSTRAINT fk_sales_warehouse FOREIGN KEY (warehouse_id) REFERENCES warehouses(id);"

print_info "FK 约束创建完成"
echo ""

# 第五步：验证修复结果
print_info "验证修复结果..."

VIOLATIONS=$(execute_sql "
SELECT COUNT(*) 
FROM information_schema.columns 
WHERE table_schema = 'public' 
  AND column_name SIMILAR TO '%([A-Z])%'
" | xargs)

if [ "$VIOLATIONS" -eq 0 ]; then
    print_info "✓ 所有列名已符合 snake_case 规范"
else
    print_warn "⚠ 仍有 $VIOLATIONS 个列名包含大写字母"
fi

echo ""
echo "========================================="
print_info "数据库命名规范修复完成！"
echo "========================================="
echo ""
print_info "下一步："
echo "1. 更新 TypeORM 实体定义，使用 @Column({ name: 'snake_case_name' })"
echo "2. 更新所有查询语句中的列名引用"
echo "3. 重启后端服务"
echo "4. 测试所有 API 接口"
echo ""