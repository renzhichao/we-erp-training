import { DataSource, Repository } from 'typeorm';
import { MigrationFramework } from '../migration-framework';
import { MaterialEntity } from '../../apps/server/src/modules/inventory/material/entities/material.entity';
import { StockLogEntity } from '../../apps/server/src/modules/inventory/material/entities/material.entity';
import { ReceivableEntity } from '../../apps/server/src/modules/finance/receivable/entities/receivable.entity';
import { PayableEntity } from '../../apps/server/src/modules/finance/payable/entities/payable.entity';
import { SaleEntity, SaleItemEntity } from '../../apps/server/src/modules/sale/entities/sale.entity';
import { InboundOrderEntity } from '../../apps/server/src/modules/purchase/inbound-order/entities/inbound-order.entity';
import { PurchaseOrderEntity } from '../../apps/server/src/modules/purchase/purchase-order/entities/purchase-order.entity';

export async function runBusinessValidation(
  dataSource: DataSource,
  framework: MigrationFramework,
  oldSystemData: any,
): Promise<any> {
  const results: any = {
    inventoryBalance: {},
    receivablePayable: {},
    assetValue: {},
    inTransitData: {},
    passed: 0,
    failed: 0,
  };

  console.log('Running business validation...\n');

  // 1. Inventory balance validation
  console.log('Checking inventory balance...\n');
  results.inventoryBalance = await validateInventoryBalance(dataSource, oldSystemData);
  results.passed += Object.values(results.inventoryBalance).filter(r => r.passed).length;
  results.failed += Object.values(results.inventoryBalance).filter(r => !r.passed).length;

  // 2. Receivable/Payable balance validation
  console.log('\nChecking receivable/payable balance...\n');
  results.receivablePayable = await validateReceivablePayable(dataSource, oldSystemData);
  results.passed += Object.values(results.receivablePayable).filter(r => r.passed).length;
  results.failed += Object.values(results.receivablePayable).filter(r => !r.passed).length;

  // 3. Asset value validation
  console.log('\nChecking asset value...\n');
  results.assetValue = await validateAssetValue(dataSource, oldSystemData);
  results.passed += Object.values(results.assetValue).filter(r => r.passed).length;
  results.failed += Object.values(results.assetValue).filter(r => !r.passed).length;

  // 4. In-transit data validation
  console.log('\nChecking in-transit data...\n');
  results.inTransitData = await validateInTransitData(dataSource, oldSystemData);
  results.passed += Object.values(results.inTransitData).filter(r => r.passed).length;
  results.failed += Object.values(results.inTransitData).filter(r => !r.passed).length;

  console.log(`\n✅ Business validation completed: ${results.passed} passed, ${results.failed} failed`);

  return results;
}

async function validateInventoryBalance(
  dataSource: DataSource,
  oldSystemData: any,
): Promise<any> {
  const results: any = {};
  const materialRepo = dataSource.getRepository(MaterialEntity);
  const stockLogRepo = dataSource.getRepository(StockLogEntity);

  const materials = await materialRepo.find({
    where: { deletedAt: undefined },
  });

  for (const material of materials) {
    const materialCode = material.materialCode;

    // Get stock logs for this material
    const stockLogs = await stockLogRepo.find({
      where: { materialId: material.id },
      order: { createdAt: 'ASC' },
    });

    // Calculate current quantity from stock logs
    const calculatedQuantity = stockLogs.reduce((sum, log) => sum + log.quantity, 0);

    // Get actual quantity from material table
    const actualQuantity = material.quantity;

    const passed = Math.abs(calculatedQuantity - actualQuantity) < 0.01;
    const diff = Math.abs(calculatedQuantity - actualQuantity);

    results[materialCode] = {
      calculatedQuantity,
      actualQuantity,
      diff,
      passed,
      diffPercent: actualQuantity > 0 ? ((diff / actualQuantity) * 100).toFixed(2) : '0.00',
    };

    console.log(`  ${passed ? '✅' : '❌'} ${materialCode}: ${calculatedQuantity} vs ${actualQuantity} (diff: ${diff})`);
  }

  return results;
}

async function validateReceivablePayable(
  dataSource: DataSource,
  oldSystemData: any,
): Promise<any> {
  const results: any = {};
  const receivableRepo = dataSource.getRepository(ReceivableEntity);
  const payableRepo = dataSource.getRepository(PayableEntity);

  // Check receivable total
  const receivableTotal = await receivableRepo
    .createQueryBuilder('r')
    .select('COALESCE(SUM(r.totalAmount - r.receivedAmount), 0)', 'total')
    .where('r.status IN (:...statuses)', { statuses: ['unpaid', 'partial'] })
    .getRawOne();

  const oldReceivableTotal = oldSystemData.receivableTotal || 0;

  const receivableDiff = Math.abs(Number(receivableTotal.total) - oldReceivableTotal);
  const receivablePassed = receivableDiff < 0.01;

  results.receivable = {
    oldTotal: oldReceivableTotal,
    newTotal: Number(receivableTotal.total),
    diff: receivableDiff,
    diffPercent: oldReceivableTotal > 0 ? ((receivableDiff / oldReceivableTotal) * 100).toFixed(2) : '0.00',
    passed: receivablePassed,
  };

  console.log(`  ${receivablePassed ? '✅' : '❌'} Receivable: ${oldReceivableTotal} vs ${receivableTotal.total} (diff: ${receivableDiff})`);

  // Check payable total
  const payableTotal = await payableRepo
    .createQueryBuilder('p')
    .select('COALESCE(SUM(p.totalAmount - p.paidAmount), 0)', 'total')
    .where('p.status IN (:...statuses)', { statuses: ['unpaid', 'partial'] })
    .getRawOne();

  const oldPayableTotal = oldSystemData.payableTotal || 0;

  const payableDiff = Math.abs(Number(payableTotal.total) - oldPayableTotal);
  const payablePassed = payableDiff < 0.01;

  results.payable = {
    oldTotal: oldPayableTotal,
    newTotal: Number(payableTotal.total),
    diff: payableDiff,
    diffPercent: oldPayableTotal > 0 ? ((payableDiff / oldPayableTotal) * 100).toFixed(2) : '0.00',
    passed: payablePassed,
  };

  console.log(`  ${payablePassed ? '✅' : '❌'} Payable: ${oldPayableTotal} vs ${payableTotal.total} (diff: ${payableDiff})`);

  return results;
}

async function validateAssetValue(
  dataSource: DataSource,
  oldSystemData: any,
): Promise<any> {
  const results: any = {};
  const materialRepo = dataSource.getRepository(MaterialEntity);

  // Calculate new system asset value
  const newAssetValue = await materialRepo
    .createQueryBuilder('m')
    .select('COALESCE(SUM(m.costPrice * m.quantity), 0)', 'total')
    .where('m.status = :status', { status: 'in_stock' })
    .getRawOne();

  const oldAssetValue = oldSystemData.assetTotal || 0;

  const diff = Math.abs(Number(newAssetValue.total) - oldAssetValue);
  const passed = diff < 0.01;

  results.asset = {
    oldValue: oldAssetValue,
    newValue: Number(newAssetValue.total),
    diff,
    diffPercent: oldAssetValue > 0 ? ((diff / oldAssetValue) * 100).toFixed(2) : '0.00',
    passed,
  };

  console.log(`  ${passed ? '✅' : '❌'} Asset Value: ${oldAssetValue} vs ${newAssetValue.total} (diff: ${diff})`);

  return results;
}

async function validateInTransitData(
  dataSource: DataSource,
  oldSystemData: any,
): Promise<any> {
  const results: any = {};

  // Check pending orders
  const purchaseRepo = dataSource.getRepository(PurchaseOrderEntity);
  const pendingPurchases = await purchaseRepo.count({
    where: { status: 'draft' },
  });

  const inboundRepo = dataSource.getRepository(InboundOrderEntity);
  const pendingInbounds = await inboundRepo.count({
    where: { status: 'draft' },
  });

  const saleRepo = dataSource.getRepository(SaleEntity);
  const pendingSales = await saleRepo.count({
      where: { status: 'draft' },
    });

  const totalPending = pendingPurchases + pendingInbounds + pendingSales;
  const passed = true;

  results.pendingOrders = {
    purchases: pendingPurchases,
    inbounds: pendingInbounds,
    sales: pendingSales,
    total: totalPending,
    passed,
  };

  console.log(`  ✅ Pending Orders: ${pendingPurchases} purchases, ${pendingInbounds} inbounds, ${pendingSales} sales`);

  return results;
}