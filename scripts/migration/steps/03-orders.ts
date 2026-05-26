import { DataSource } from 'typeorm';
import { MigrationFramework } from '../migration-framework';
import { PurchaseOrderEntity } from '../../apps/server/src/modules/purchase/purchase-order/entities/purchase-order.entity';
import { InboundOrderEntity } from '../../apps/server/src/modules/purchase/inbound-order/entities/inbound-order.entity';
import { SaleEntity } from '../../apps/server/src/modules/sale/entities/sale.entity';
import { SaleItemEntity } from '../../apps/server/src/modules/sale/entities/sale-item.entity';
import { SalePaymentEntity } from '../../apps/server/src/modules/sale/entities/sale-payment.entity';
import { StockLogEntity } from '../../apps/server/src/modules/inventory/material/entities/material.entity';

export async function migrateOrders(
  dataSource: DataSource,
  framework: MigrationFramework,
  oldSystemData: any,
): Promise<void> {
  const { purchaseOrders, inboundOrders, sales } = oldSystemData;

  await framework.executeStep('03-orders', async () => {
    let totalProcessed = 0;
    let totalFailed = 0;

    // 1. Migrate Purchase Orders
    if (purchaseOrders && purchaseOrders.length > 0) {
      console.log('Migrating purchase orders...');
      const purchaseRepo = dataSource.getRepository(PurchaseOrderEntity);
      const vendorIdMap = await framework.getBatchNewIds('vendors', purchaseOrders.map(p => p.vendorId));
      const warehouseIdMap = await framework.getBatchNewIds('warehouses', purchaseOrders.map(p => p.warehouseId));

      for (const order of purchaseOrders) {
        try {
          const newOrder = purchaseRepo.create({
            orderNo: order.orderNo,
            vendorId: vendorIdMap.get(order.vendorId)!,
            warehouseId: warehouseIdMap.get(order.warehouseId)!,
            status: mapOrderStatus(order.status),
            totalAmount: order.totalAmount,
            currency: order.currency || 'CNY',
            exchangeRate: order.exchangeRate || 1,
            remark: order.remark || '',
          });

          const saved = await purchaseRepo.save(newOrder);
          await framework.saveIdMapping('purchase_orders', order.id, saved.id);

          totalProcessed++;
          console.log(`✓ Migrated purchase order: ${order.orderNo}`);
        } catch (error) {
          totalFailed++;
          await framework.logError('purchase_orders', order.id, error.message, error.stack, order, '03-orders');
          console.log(`✗ Failed to migrate purchase order ${order.orderNo}: ${error.message}`);
        }
      }
    }

    // 2. Migrate Inbound Orders
    if (inboundOrders && inboundOrders.length > 0) {
      console.log('Migrating inbound orders...');
      const inboundRepo = dataSource.getRepository(InboundOrderEntity);
      const vendorIdMap = await framework.getBatchNewIds('vendors', inboundOrders.map(i => i.vendorId));
      const warehouseIdMap = await framework.getBatchNewIds('warehouses', inboundOrders.map(i => i.warehouseId));
      const purchaseOrderIdMap = await framework.getBatchNewIds('purchase_orders', inboundOrders.map(i => i.purchaseOrderId));

      for (const order of inboundOrders) {
        try {
          const newOrder = inboundRepo.create({
            orderNo: order.orderNo,
            vendorId: vendorIdMap.get(order.vendorId)!,
            warehouseId: warehouseIdMap.get(order.warehouseId)!,
            purchaseOrderId: purchaseOrderIdMap.get(order.purchaseOrderId) || null,
            status: mapOrderStatus(order.status),
            totalAmount: order.totalAmount,
            inboundDate: order.inboundDate ? new Date(order.inboundDate) : new Date(),
            remark: order.remark || '',
          });

          const saved = await inboundRepo.save(newOrder);
          await framework.saveIdMapping('inbound_orders', order.id, saved.id);

          totalProcessed++;
          console.log(`✓ Migrated inbound order: ${order.orderNo}`);
        } catch (error) {
          totalFailed++;
          await framework.logError('inbound_orders', order.id, error.message, error.stack, order, '03-orders');
          console.log(`✗ Failed to migrate inbound order ${order.orderNo}: ${error.message}`);
        }
      }
    }

    // 3. Migrate Sales
    if (sales && sales.length > 0) {
      console.log('Migrating sales...');
      const saleRepo = dataSource.getRepository(SaleEntity);
      const saleItemRepo = dataSource.getRepository(SaleItemEntity);
      const salePaymentRepo = dataSource.getRepository(SalePaymentEntity);
      const vendorIdMap = await framework.getBatchNewIds('vendors', sales.map(s => s.vendorId));
      const materialIdMap = await framework.getBatchNewIds('materials', sales.flatMap(s => s.items?.map(i => i.materialId) || []));

      for (const sale of sales) {
        try {
          const newSale = saleRepo.create({
            customerId: vendorIdMap.get(s.vendorId)!,
            actualAmount: sale.actualAmount,
            totalAmount: sale.totalAmount,
            discountAmount: sale.discountAmount || 0,
            pointsEarned: sale.pointsEarned || 0,
            paymentStatus: mapPaymentStatus(s.paymentStatus),
            status: mapOrderStatus(s.status),
            currency: sale.currency || 'CNY',
            exchangeRate: sale.exchangeRate || 1,
            remark: sale.remark || '',
          });

          const savedSale = await saleRepo.save(newSale);
          await framework.saveIdMapping('sales', sale.id, savedSale.id);

          // Migrate sale items
          if (sale.items && sale.items.length > 0) {
            for (const item of sale.items) {
              const materialId = materialIdMap.get(item.materialId);
              if (!materialId) {
                await framework.logError('sale_items', item.id, `Material ID ${item.materialId} not found`, null, item, '03-orders');
                continue;
              }

              const newSaleItem = saleItemRepo.create({
                saleId: savedSale.id,
                materialId,
                salePrice: item.price,
                discount: item.discount || 100,
                actualPrice: item.actualPrice,
                remark: item.remark || '',
              });

              await saleItemRepo.save(newSaleItem);
            }
          }

          // Migrate payments
          if (sale.payments && sale.payments.length > 0) {
            for (const payment of sale.payments) {
              const newPayment = salePaymentRepo.create({
                saleId: savedSale.id,
                paymentMethod: payment.paymentMethod,
                amount: payment.amount,
                remark: payment.remark || '',
              });

              await salePaymentRepo.save(newPayment);
            }
          }

          // Generate stock logs
          await generateStockLogs(dataSource, framework, savedSale.id, sale.items || [], materialIdMap);

          totalProcessed++;
          console.log(`✓ Migrated sale: ${sale.orderNo}`);
        } catch (error) {
          totalFailed++;
          await framework.logError('sales', sale.id, error.message, error.stack, sale, '03-orders');
          console.log(`✗ Failed to migrate sale ${sale.orderNo}: ${error.message}`);
        }
      }
    }

    await framework.updateProgress('03-orders', 'completed', {
      totalRecords: totalProcessed + totalFailed,
      processedRecords: totalProcessed,
      failedRecords: totalFailed,
    });

    console.log(`\n✅ Order migration completed: ${totalProcessed} success, ${totalFailed} failed`);
  });
}

function mapOrderStatus(status: string): string {
  const statusMap: Record<string, string> = {
    '草稿': 'draft',
    '待审核': 'pending',
    '已审核': 'approved',
    '已拒绝': 'rejected',
    '已完成': 'completed',
    '已取消': 'cancelled',
  };
  return statusMap[status] || 'draft';
}

function mapPaymentStatus(status: string): string {
  const statusMap: Record<string, string> = {
    '未支付': 'unpaid',
    '部分支付': 'partial',
    '已支付': 'paid',
    '已退款': 'refunded',
  };
  return statusMap[status] || 'unpaid';
}

async function generateStockLogs(
  dataSource: DataSource,
  framework: MigrationFramework,
  saleId: string,
  items: any[],
  materialIdMap: Map<string, string>,
): Promise<void> {
  const stockLogRepo = dataSource.getRepository(StockLogEntity);
  const now = new Date();

  for (const item of items) {
    try {
      const newMaterialId = materialIdMap.get(item.materialId);
      if (!newMaterialId) continue;

      const stockLog = stockLogRepo.create({
        materialId: newMaterialId,
        action: 'sale',
        quantity: -1,
        quantityBefore: item.quantityBefore || 1,
        quantityAfter: (item.quantityBefore || 1) - 1,
        beforeStatus: 'in_stock',
        afterStatus: 'sold',
        priceBefore: item.price,
        priceAfter: item.actualPrice,
        operatorId: null,
        remark: `销售单 ${saleId}`,
        createdAt: now,
      });

      await stockLogRepo.save(stockLog);
    } catch (error) {
      await framework.logError('stock_logs', item.id, error.message, error.stack, item, '03-orders');
    }
  }
}