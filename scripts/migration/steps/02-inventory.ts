import { DataSource } from 'typeorm';
import { MigrationFramework } from '../migration-framework';
import { MaterialEntity } from '../../apps/server/src/modules/inventory/material/entities/material.entity';
import { WarehouseEntity } from '../../apps/server/src/modules/base/warehouse/entities/warehouse.entity';
import { CategoryEntity } from '../../apps/server/src/modules/base/category/entities/category.entity';
import { StyleEntity } from '../../apps/server/src/modules/base/style/entities/style.entity';

export async function migrateInventory(
  dataSource: DataSource,
  framework: MigrationFramework,
  oldSystemData: any,
): Promise<void> {
  const { materials } = oldSystemData;

  await framework.executeStep('02-inventory', async () => {
    if (!materials || materials.length === 0) {
      console.log('No materials to migrate');
      return;
    }

    const materialRepo = dataSource.getRepository(MaterialEntity);
    const warehouseIdMap = await framework.getBatchNewIds('warehouses', materials.map(m => m.warehouseId));
    const bigCateIdMap = await framework.getBatchNewIds('categories', materials.map(m => m.bigCateId));
    const smallCateIdMap = await framework.getBatchNewIds('categories', materials.map(m => m.smallCateId));
    const styleIdMap = await framework.getBatchNewIds('styles', materials.map(m => m.styleId));

    let successCount = 0;
    let errorCount = 0;

    for (const material of materials) {
      try {
        // Validate required fields
        if (!material.code || !material.bigCateId || !material.smallCateId || !material.warehouseId) {
          throw new Error('Missing required fields: code, bigCateId, smallCateId, warehouseId');
        }

        // Check barcode uniqueness
        if (material.barcode) {
          const existing = await materialRepo.findOne({
            where: { barcode: material.barcode },
          });
          if (existing) {
            throw new Error(`Barcode ${material.barcode} already exists`);
          }
        }

        // Map status
        const statusMap: Record<string, string> = {
          '在库': 'in_stock',
          '已售': 'sold',
          '借出': 'lent',
          '改款': 'modify',
          '处置': 'disposed',
        };
        const newStatus = statusMap[material.status] || 'in_stock';

        // Create new material
        const newMaterial = materialRepo.create({
          materialCode: material.code,
          barcode: material.barcode,
          name: material.name,
          bigCateId: bigCateIdMap.get(material.bigCateId)!,
          smallCateId: smallCateIdMap.get(material.smallCateId)!,
          styleId: styleIdMap.get(material.styleId) || null,
          warehouseId: warehouseIdMap.get(material.warehouseId)!,
          quantity: material.quantity || 1,
          weight: material.weight,
          goldWeight: material.goldWeight,
          stoneWeight: material.stoneWeight,
          costPrice: material.costPrice,
          salePrice: material.salePrice,
          tagPrice: material.tagPrice,
          status: newStatus,
          imageUrl: material.imageUrl,
          certNo: material.certNo,
          material: material.material,
          location: material.location,
          supplierId: material.supplierId,
          purchaseDate: material.purchaseDate ? new Date(material.purchaseDate) : null,
          attributes: material.attributes || {},
        });

        const saved = await materialRepo.save(newMaterial);
        await framework.saveIdMapping('materials', material.id, saved.id);

        successCount++;
        console.log(`✓ Migrated material: ${material.code} (${material.name})`);
      } catch (error) {
        errorCount++;
        await framework.logError(
          'materials',
          material.id,
          error.message,
          error.stack,
          material,
          '02-inventory',
        );
        console.log(`✗ Failed to migrate material ${material.code}: ${error.message}`);
      }
    }

    await framework.updateProgress('02-inventory', 'completed', {
      totalRecords: materials.length,
      processedRecords: successCount,
      failedRecords: errorCount,
    });

    console.log(`\n✅ Inventory migration completed: ${successCount} success, ${errorCount} failed`);
  });
}