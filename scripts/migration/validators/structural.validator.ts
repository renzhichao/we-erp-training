import { DataSource, Repository } from 'typeorm';
import { MigrationFramework } from '../migration-framework';
import { MaterialEntity } from '../../apps/server/src/modules/inventory/material/entities/material.entity';
import { PurchaseOrderEntity } from '../../apps/server/src/modules/purchase/purchase-order/entities/purchase-order.entity';
import { InboundOrderEntity } from '../../apps/server/src/modules/purchase/inbound-order/entities/inbound-order.entity';
import { SaleEntity } from '../../apps/server/src/modules/sale/entities/sale.entity';
import { SaleItemEntity } from '../../apps/server/src/modules/sale/entities/sale-item.entity';
import { ReceivableEntity } from '../../apps/server/src/modules/finance/receivable/entities/receivable.entity';
import { PayableEntity } from '../../apps/server/src/modules/finance/payable/entities/payable.entity';

export async function runStructuralValidation(
  dataSource: DataSource,
  framework: MigrationFramework,
  oldSystemData: any,
): Promise<any> {
  await framework.executeStep('04-validate', async () => {
    const results: any = {
      rowCounts: {},
      foreignKeys: {},
      uniqueConstraints: {},
      requiredFields: {},
      passed: 0,
      failed: 0,
    };

    // 1. Row count comparison
    console.log('Checking row counts...\n');
    results.rowCounts = await checkRowCounts(dataSource, oldSystemData);
    results.passed += Object.values(results.rowCounts).filter(r => r.passed).length;
    results.failed += Object.values(results.rowCounts).filter(r => !r.passed).length;

    // 2. Foreign key integrity
    console.log('\nChecking foreign keys...\n');
    results.foreignKeys = await checkForeignKeys(dataSource);
    results.passed += Object.values(results.foreignKeys).filter(r => r.passed).length;
    results.failed += Object.values(results.foreignKeys).filter(r => !r.passed).length;

    // 3. Unique constraints
    console.log('\nChecking unique constraints...\n');
    results.uniqueConstraints = await checkUniqueConstraints(dataSource);
    results.passed += Object.values(results.uniqueConstraints).filter(r => r.passed).length;
    results.failed += Object.values(results.uniqueConstraints).filter(r => !r.passed).length;

    // 4. Required fields
    console.log('\nChecking required fields...\n');
    results.requiredFields = await checkRequiredFields(dataSource);
    results.passed += Object.values(results.requiredFields).filter(r => r.passed).length;
    results.failed += Object.values(results.requiredFields).filter(r => !r.passed).length;

    await framework.updateProgress('04-validate', 'completed', {
      totalRecords: results.passed + results.failed,
      processedRecords: results.passed,
      failedRecords: results.failed,
    });

    console.log(`\n✅ Structural validation completed: ${results.passed} passed, ${results.failed} failed`);

    return results;
  });
}

async function checkRowCounts(dataSource: DataSource, oldSystemData: any): Promise<any> {
  const results: any = {};
  const checks = [
    { name: 'organizations', oldRepo: oldSystemData.organizations, newRepo: dataSource.getRepository('OrganizationEntity') },
    { name: 'roles', oldRepo: oldSystemData.roles, newRepo: dataSource.getRepository('RoleEntity') },
    { name: 'users', oldRepo: oldSystemData.users, newRepo: dataSource.getRepository('UserEntity') },
    { name: 'categories', oldRepo: oldSystemData.categories, newRepo: dataSource.getRepository('CategoryEntity') },
    { name: 'styles', oldRepo: oldSystemData.styles, newRepo: dataSource.getRepository('StyleEntity') },
    { name: 'vendors', oldRepo: oldSystemData.vendors, newRepo: dataSource.getRepository('VendorEntity') },
    { name: 'materials', oldRepo: oldSystemData.materials, newRepo: dataSource.getRepository(MaterialEntity) },
    { name: 'purchase_orders', oldRepo: oldSystemData.purchaseOrders, newRepo: dataSource.getRepository(PurchaseOrderEntity) },
    { name: 'inbound_orders', oldRepo: oldSystemData.inboundOrders, newRepo: dataSource.getRepository(InboundOrderEntity) },
    { name: 'sales', oldRepo: oldSystemData.sales, newRepo: dataSource.getRepository(SaleEntity) },
  ];

  for (const check of checks) {
    const oldCount = check.oldRepo?.length || 0;
    const newCount = await check.newRepo.count();
    const passed = oldCount === newCount;
    const diff = Math.abs(oldCount - newCount);

    results[check.name] = {
      oldCount,
      newCount,
      diff,
      passed,
      diffPercent: oldCount > 0 ? ((diff / oldCount) * 100).toFixed(2) : '0.00',
    };

    console.log(`  ${passed ? '✅' : '❌'} ${check.name}: ${oldCount} → ${newCount} ${diff > 0 ? `(diff: ${diff})` : ''}`);
  }

  return results;
}

async function checkForeignKeys(dataSource: DataSource): Promise<any> {
  const results: any = {};
  const checks = [
    {
      name: 'materials.bigCateId → categories',
      table: 'materials',
      column: 'bigCateId',
      refTable: 'categories',
    },
    {
      name: 'materials.smallCateId → categories',
      table: 'materials',
      column: 'smallCateId',
      refTable: 'categories',
    },
    {
      name: 'materials.warehouseId → warehouses',
      table: 'materials',
      column: 'warehouseId',
      refTable: 'warehouses',
    },
    {
      name: 'purchase_orders.vendorId → vendors',
      table: 'purchase_orders',
      column: 'vendorId',
      refTable: 'vendors',
    },
    {
      name: 'sales.customerId → vendors',
      table: 'sales',
      column: 'customerId',
      refTable: 'vendors',
    },
  ];

  for (const check of checks) {
    const passed = await checkForeignKey(dataSource, check);
    results[check.name] = { passed };

    console.log(`  ${passed ? '✅' : '❌'} ${check.name}`);
  }

  return results;
}

async function checkForeignKey(
  dataSource: DataSource,
  check: any,
): Promise<boolean> {
  try {
    const result = await dataSource.query(`
      SELECT COUNT(*) as count
      FROM "${check.table}" t
      LEFT JOIN "${check.refTable}" r ON t."${check.column}" = r.id
      WHERE t."${check.column}" IS NOT NULL AND r.id IS NULL
    `);

    const count = parseInt(result[0]?.count || '0');
    return count === 0;
  } catch (error) {
    console.error(`  ❌ ${check.name}: ${error.message}`);
    return false;
  }
}

async function checkUniqueConstraints(dataSource: DataSource): Promise<any> {
  const results: any = {};
  const checks = [
    {
      name: 'materials.materialCode',
      table: 'materials',
      column: 'material_code',
    },
    {
      name: 'materials.barcode',
      table: 'materials',
      column: 'barcode',
    },
    {
      name: 'purchase_orders.orderNo',
      table: 'purchase_orders',
      column: 'order_no',
    },
  ];

  for (const check of checks) {
    const passed = await checkUniqueConstraint(dataSource, check);
    results[check.name] = { passed };

    console.log(`  ${passed ? '✅' : '❌'} ${check.name}`);
  }

  return results;
}

async function checkUniqueConstraint(
  dataSource: DataSource,
  check: any,
): Promise<boolean> {
  try {
    const result = await dataSource.query(`
      SELECT COUNT(*) as count, COUNT(DISTINCT "${check.column}") as unique_count
      FROM "${check.table}"
      WHERE "${check.column}" IS NOT NULL
    `);

    const totalCount = parseInt(result[0]?.count || '0');
    const uniqueCount = parseInt(result[0]?.unique_count || '0');
    return totalCount === uniqueCount;
  } catch (error) {
    console.error(`  ❌ ${check.name}: ${error.message}`);
    return false;
  }
}

async function checkRequiredFields(dataSource: DataSource): Promise<any> {
  const results: any = {};
  const checks = [
    {
      name: 'materials.materialCode',
      table: 'materials',
      column: 'material_code',
      nullable: false,
    },
    {
      name: 'materials.bigCateId',
      table: 'materials',
      column: 'big_cate_id',
      nullable: false,
    },
    {
      name: 'materials.warehouseId',
      table: 'materials',
      column: 'warehouse_id',
      nullable: false,
    },
    {
      name: 'purchase_orders.orderNo',
      table: 'purchase_orders',
      column: 'order_no',
      nullable: false,
    },
    {
      name: 'sales.customerId',
      table: 'sales',
      column: 'customer_id',
      nullable: false,
    },
  ];

  for (const check of checks) {
    const passed = await checkRequiredField(dataSource, check);
    results[check.name] = { passed };

    console.log(`  ${passed ? '✅' : '❌'} ${check.name}`);
  }

  return results;
}

async function checkRequiredField(
  dataSource: DataSource,
  check: any,
): Promise<boolean> {
  try {
    const result = await dataSource.query(`
      SELECT COUNT(*) as count
      FROM "${check.table}"
      WHERE "${check.column}" IS NULL
    `);

    const nullCount = parseInt(result[0]?.count || '0');
    return nullCount === 0;
  } catch (error) {
    console.error(`  ❌ ${check.name}: ${error.message}`);
    return false;
  }
}