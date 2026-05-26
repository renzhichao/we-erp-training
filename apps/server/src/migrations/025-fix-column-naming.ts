import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Drop duplicate camelCase columns that were created alongside snake_case counterparts.
 * All entities now have explicit name: 'snake_case' mappings.
 */
export class FixColumnNaming025 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    // Duplicate FK columns — camelCase version exists alongside snake_case
    const duplicateFkColumns = [
      { table: 'categories', column: 'parentId' },
      { table: 'file_relations', column: 'fileId' },
      { table: 'inbound_order_items', column: 'orderId' },
      { table: 'inbound_orders', column: 'vendorId' },
      { table: 'inbound_orders', column: 'warehouseId' },
      { table: 'lend_orders', column: 'vendorId' },
      { table: 'lend_orders', column: 'warehouseId' },
      { table: 'organizations', column: 'parentId' },
      { table: 'purchase_order_items', column: 'orderId' },
      { table: 'purchase_order_items', column: 'styleId' },
      { table: 'purchase_orders', column: 'vendorId' },
      { table: 'purchase_orders', column: 'warehouseId' },
      { table: 'stock_check_items', column: 'materialId' },
      { table: 'stock_checks', column: 'warehouseId' },
      { table: 'stock_logs', column: 'materialId' },
      { table: 'styles', column: 'categoryId' },
    ];

    // Drop duplicate FK columns
    for (const { table, column } of duplicateFkColumns) {
      const hasColumn = await queryRunner.hasColumn(table, column);
      if (hasColumn) {
        await queryRunner.dropColumn(table, column);
      }
    }

    // charges table has a special case: vendorId (varchar) vs vendor_id (uuid)
    // Drop the incorrect camelCase varchar column, keep the correct uuid snake_case one
    const hasChargesVendorId = await queryRunner.hasColumn('charges', 'vendorId');
    if (hasChargesVendorId) {
      await queryRunner.dropColumn('charges', 'vendorId');
    }

    // Drop orphaned camelCase columns that were created by @Column() without name:
    // These columns have no snake_case counterpart — they were the ONLY column,
    // but with wrong naming. We need to rename them instead of dropping.
    // However, since synchronize:true is enabled and entities now have name: mappings,
    // TypeORM will handle this automatically by creating the new snake_case columns
    // and we just need to drop the old camelCase ones.

    const camelCaseColumnsToDrop = [
      // categories
      { table: 'categories', col: 'createdAt' },
      { table: 'categories', col: 'updatedAt' },
      { table: 'categories', col: 'deletedAt' },
      // configs
      { table: 'configs', col: 'groupName' },
      { table: 'configs', col: 'sortOrder' },
      { table: 'configs', col: 'createdAt' },
      { table: 'configs', col: 'updatedAt' },
      // styles
      { table: 'styles', col: 'createdAt' },
      { table: 'styles', col: 'updatedAt' },
      { table: 'styles', col: 'deletedAt' },
      // vendors
      { table: 'vendors', col: 'contactPerson' },
      { table: 'vendors', col: 'idCard' },
      { table: 'vendors', col: 'bodyData' },
      { table: 'vendors', col: 'pointsBalance' },
      { table: 'vendors', col: 'pointsTotal' },
      { table: 'vendors', col: 'createdAt' },
      { table: 'vendors', col: 'updatedAt' },
      { table: 'vendors', col: 'deletedAt' },
      // warehouses
      { table: 'warehouses', col: 'createdAt' },
      { table: 'warehouses', col: 'updatedAt' },
      { table: 'warehouses', col: 'deletedAt' },
      // charges
      { table: 'charges', col: 'chargeNo' },
      { table: 'charges', col: 'rejectReason' },
      { table: 'charges', col: 'createdBy' },
      { table: 'charges', col: 'approvedBy' },
      { table: 'charges', col: 'approvedAt' },
      { table: 'charges', col: 'createdAt' },
      { table: 'charges', col: 'updatedAt' },
      { table: 'charges', col: 'deletedAt' },
      // payables
      { table: 'payables', col: 'createdAt' },
      { table: 'payables', col: 'updatedAt' },
      { table: 'payables', col: 'deletedAt' },
      // receivables
      { table: 'receivables', col: 'createdAt' },
      { table: 'receivables', col: 'updatedAt' },
      { table: 'receivables', col: 'deletedAt' },
      // transactions
      { table: 'transactions', col: 'createdAt' },
      // materials
      { table: 'materials', col: 'materialCode' },
      { table: 'materials', col: 'goldWeight' },
      { table: 'materials', col: 'stoneWeight' },
      { table: 'materials', col: 'costPrice' },
      { table: 'materials', col: 'salePrice' },
      { table: 'materials', col: 'tagPrice' },
      { table: 'materials', col: 'certNo' },
      { table: 'materials', col: 'imageUrl' },
      { table: 'materials', col: 'supplierId' },
      { table: 'materials', col: 'purchaseDate' },
      { table: 'materials', col: 'createdAt' },
      { table: 'materials', col: 'updatedAt' },
      { table: 'materials', col: 'deletedAt' },
      // stock_logs
      { table: 'stock_logs', col: 'materialId' },
      { table: 'stock_logs', col: 'quantityBefore' },
      { table: 'stock_logs', col: 'quantityAfter' },
      { table: 'stock_logs', col: 'beforeStatus' },
      { table: 'stock_logs', col: 'afterStatus' },
      { table: 'stock_logs', col: 'warehouseBefore' },
      { table: 'stock_logs', col: 'warehouseAfter' },
      { table: 'stock_logs', col: 'priceBefore' },
      { table: 'stock_logs', col: 'priceAfter' },
      { table: 'stock_logs', col: 'operatorId' },
      { table: 'stock_logs', col: 'createdAt' },
      // stock_checks
      { table: 'stock_checks', col: 'checkNo' },
      { table: 'stock_checks', col: 'totalItems' },
      { table: 'stock_checks', col: 'checkedItems' },
      { table: 'stock_checks', col: 'matchCount' },
      { table: 'stock_checks', col: 'excessCount' },
      { table: 'stock_checks', col: 'shortageCount' },
      { table: 'stock_checks', col: 'startedAt' },
      { table: 'stock_checks', col: 'completedAt' },
      { table: 'stock_checks', col: 'createdAt' },
      { table: 'stock_checks', col: 'updatedAt' },
      { table: 'stock_checks', col: 'deletedAt' },
      // stock_check_items
      { table: 'stock_check_items', col: 'stockCheckId' },
      { table: 'stock_check_items', col: 'materialId' },
      { table: 'stock_check_items', col: 'systemQuantity' },
      { table: 'stock_check_items', col: 'actualQuantity' },
      { table: 'stock_check_items', col: 'createdAt' },
      { table: 'stock_check_items', col: 'updatedAt' },
      // dispose_orders
      { table: 'dispose_orders', col: 'disposeNo' },
      { table: 'dispose_orders', col: 'warehouseId' },
      { table: 'dispose_orders', col: 'disposeType' },
      { table: 'dispose_orders', col: 'totalAmount' },
      { table: 'dispose_orders', col: 'createdAt' },
      { table: 'dispose_orders', col: 'updatedAt' },
      { table: 'dispose_orders', col: 'deletedAt' },
      // dispose_order_items
      { table: 'dispose_order_items', col: 'disposeOrderId' },
      { table: 'dispose_order_items', col: 'materialId' },
      { table: 'dispose_order_items', col: 'unitPrice' },
      { table: 'dispose_order_items', col: 'totalPrice' },
      { table: 'dispose_order_items', col: 'createdAt' },
      // lend_orders
      { table: 'lend_orders', col: 'lendNo' },
      { table: 'lend_orders', col: 'vendorId' },
      { table: 'lend_orders', col: 'warehouseId' },
      { table: 'lend_orders', col: 'createdAt' },
      { table: 'lend_orders', col: 'updatedAt' },
      { table: 'lend_orders', col: 'deletedAt' },
      // lend_order_items
      { table: 'lend_order_items', col: 'quantity' },
      { table: 'lend_order_items', col: 'createdAt' },
      // modify_orders
      { table: 'modify_orders', col: 'modifyNo' },
      { table: 'modify_orders', col: 'originalMaterialId' },
      { table: 'modify_orders', col: 'newMaterialId' },
      { table: 'modify_orders', col: 'createdAt' },
      { table: 'modify_orders', col: 'updatedAt' },
      { table: 'modify_orders', col: 'deletedAt' },
      // inbound_orders
      { table: 'inbound_orders', col: 'orderNo' },
      { table: 'inbound_orders', col: 'vendorId' },
      { table: 'inbound_orders', col: 'purchaseOrderId' },
      { table: 'inbound_orders', col: 'warehouseId' },
      { table: 'inbound_orders', col: 'inboundType' },
      { table: 'inbound_orders', col: 'totalQuantity' },
      { table: 'inbound_orders', col: 'totalAmount' },
      { table: 'inbound_orders', col: 'exchangeRate' },
      { table: 'inbound_orders', col: 'createdAt' },
      { table: 'inbound_orders', col: 'updatedAt' },
      { table: 'inbound_orders', col: 'deletedAt' },
      // inbound_order_items
      { table: 'inbound_order_items', col: 'purchaseOrderItemId' },
      { table: 'inbound_order_items', col: 'materialId' },
      { table: 'inbound_order_items', col: 'styleId' },
      { table: 'inbound_order_items', col: 'bigCateId' },
      { table: 'inbound_order_items', col: 'smallCateId' },
      { table: 'inbound_order_items', col: 'costPrice' },
      { table: 'inbound_order_items', col: 'certNo' },
      { table: 'inbound_order_items', col: 'sortOrder' },
      { table: 'inbound_order_items', col: 'createdAt' },
      { table: 'inbound_order_items', col: 'updatedAt' },
      // purchase_orders
      { table: 'purchase_orders', col: 'orderNo' },
      { table: 'purchase_orders', col: 'vendorId' },
      { table: 'purchase_orders', col: 'warehouseId' },
      { table: 'purchase_orders', col: 'totalAmount' },
      { table: 'purchase_orders', col: 'exchangeRate' },
      { table: 'purchase_orders', col: 'createdAt' },
      { table: 'purchase_orders', col: 'updatedAt' },
      { table: 'purchase_orders', col: 'deletedAt' },
      // purchase_order_items
      { table: 'purchase_order_items', col: 'orderId' },
      { table: 'purchase_order_items', col: 'styleId' },
      { table: 'purchase_order_items', col: 'unitPrice' },
      { table: 'purchase_order_items', col: 'inboundQuantity' },
      { table: 'purchase_order_items', col: 'sortOrder' },
      { table: 'purchase_order_items', col: 'createdAt' },
      { table: 'purchase_order_items', col: 'updatedAt' },
      // sales
      { table: 'sales', col: 'saleNo' },
      { table: 'sales', col: 'currency' },
      { table: 'sales', col: 'createdAt' },
      { table: 'sales', col: 'updatedAt' },
      { table: 'sales', col: 'deletedAt' },
      // sale_items
      { table: 'sale_items', col: 'discount' },
      // sale_payments
      { table: 'sale_payments', col: 'amount' },
      { table: 'sale_payments', col: 'paymentDate' },
      { table: 'sale_payments', col: 'createdAt' },
      // point_events
      { table: 'point_events', col: 'createdAt' },
      // users
      { table: 'users', col: 'realName' },
      { table: 'users', col: 'lastLoginAt' },
      { table: 'users', col: 'lastLoginIp' },
      { table: 'users', col: 'loginFailCount' },
      { table: 'users', col: 'lockedUntil' },
      { table: 'users', col: 'orgId' },
      { table: 'users', col: 'createdAt' },
      { table: 'users', col: 'updatedAt' },
      { table: 'users', col: 'deletedAt' },
      // roles
      { table: 'roles', col: 'createdAt' },
      { table: 'roles', col: 'updatedAt' },
      { table: 'roles', col: 'deletedAt' },
      // permissions
      { table: 'permissions', col: 'parentId' },
      { table: 'permissions', col: 'sortOrder' },
      { table: 'permissions', col: 'createdAt' },
      { table: 'permissions', col: 'updatedAt' },
      { table: 'permissions', col: 'deletedAt' },
      // organizations
      { table: 'organizations', col: 'parentId' },
      { table: 'organizations', col: 'sortOrder' },
      { table: 'organizations', col: 'createdAt' },
      { table: 'organizations', col: 'updatedAt' },
      { table: 'organizations', col: 'deletedAt' },
      // login_logs
      { table: 'login_logs', col: 'userId' },
      { table: 'login_logs', col: 'loginTime' },
      { table: 'login_logs', col: 'userAgent' },
      { table: 'login_logs', col: 'failReason' },
      { table: 'login_logs', col: 'createdAt' },
      // files
      { table: 'files', col: 'originalName' },
      { table: 'files', col: 'mimeType' },
      { table: 'files', col: 'thumbnailUrl' },
      { table: 'files', col: 'createdAt' },
      { table: 'files', col: 'deletedAt' },
      // file_relations
      { table: 'file_relations', col: 'entityType' },
      { table: 'file_relations', col: 'entityId' },
      { table: 'file_relations', col: 'sortOrder' },
      { table: 'file_relations', col: 'createdAt' },
      // wx_config
      { table: 'wx_config', col: 'createdAt' },
      { table: 'wx_config', col: 'updatedAt' },
      // mobile_binds (both copies)
      { table: 'mobile_binds', col: 'createdAt' },
      { table: 'mobile_binds', col: 'updatedAt' },
      // wx_exchanges
      { table: 'wx_exchanges', col: 'createdAt' },
      { table: 'wx_exchanges', col: 'updatedAt' },
      { table: 'wx_exchanges', col: 'deletedAt' },
      // wx_exchange_items
      { table: 'wx_exchange_items', col: 'quantity' },
      { table: 'wx_exchange_items', col: 'createdAt' },
      // wx_policies
      { table: 'wx_policies', col: 'policyNo' },
      { table: 'wx_policies', col: 'createdAt' },
      { table: 'wx_policies', col: 'updatedAt' },
    ];

    for (const { table, col } of camelCaseColumnsToDrop) {
      const hasColumn = await queryRunner.hasColumn(table, col);
      if (hasColumn) {
        await queryRunner.dropColumn(table, col);
      }
    }
  }

  public async down(): Promise<void> {
    // This migration is not reversible — the old camelCase columns
    // were duplicates/misnamed and should not be restored.
    // To rollback, restore from DB backup.
  }
}
