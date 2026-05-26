import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, LessThan, IsNull, In } from 'typeorm';
import { MaterialEntity, StockLogEntity } from '../inventory/material/entities/material.entity';
import { CategoryEntity } from '../base/category/entities/category.entity';
import { WarehouseEntity } from '../base/warehouse/entities/warehouse.entity';

@Injectable()
export class InventoryDashboardService {
  constructor(
    @InjectRepository(MaterialEntity)
    private readonly materialRepo: Repository<MaterialEntity>,
    @InjectRepository(StockLogEntity)
    private readonly stockLogRepo: Repository<StockLogEntity>,
    @InjectRepository(CategoryEntity)
    private readonly categoryRepo: Repository<CategoryEntity>,
    @InjectRepository(WarehouseEntity)
    private readonly warehouseRepo: Repository<WarehouseEntity>,
  ) {}

  async getInventoryKPI() {
    const [totalCount, totalValue, totalWeight, lowStockCount] = await Promise.all([
      this.materialRepo.count({ where: { deletedAt: IsNull() } }),
      this.materialRepo
        .createQueryBuilder('m')
        .select('COALESCE(SUM(m.costPrice * m.quantity), 0)', 'total')
        .where('m.deletedAt IS NULL')
        .getRawOne(),
      this.materialRepo
        .createQueryBuilder('m')
        .select('COALESCE(SUM(m.weight * m.quantity), 0)', 'total')
        .where('m.deletedAt IS NULL')
        .getRawOne(),
      this.materialRepo.count({
        where: {
          deletedAt: IsNull(),
          quantity: LessThan(5),
          status: 'in_stock',
        },
      }),
    ]);

    return {
      totalCount,
      totalValue: Number(totalValue.total),
      totalWeight: Number(totalWeight.total),
      lowStockCount,
    };
  }

  async getStockAgeDistribution() {
    const now = new Date();
    const ranges = [
      { label: '0-30天', days: 30 },
      { label: '31-90天', days: 90 },
      { label: '91-180天', days: 180 },
      { label: '181-365天', days: 365 },
      { label: '365天以上', days: 99999 },
    ];

    const results = await Promise.all(
      ranges.map(async (range) => {
        const cutoffDate = new Date(now.getTime() - range.days * 24 * 60 * 60 * 1000);

        const [count, value] = await Promise.all([
          this.materialRepo.count({
            where: {
              deletedAt: IsNull(),
              status: 'in_stock',
              purchaseDate: LessThan(cutoffDate),
            },
          }),
          this.materialRepo
            .createQueryBuilder('m')
            .select('COALESCE(SUM(m.costPrice * m.quantity), 0)', 'total')
            .where('m.deletedAt IS NULL')
            .andWhere('m.status = :status', { status: 'in_stock' })
            .andWhere('m.purchaseDate < :cutoff', { cutoff: cutoffDate })
            .getRawOne(),
        ]);

        return {
          range: range.label,
          count,
          value: Number(value.total),
        };
      }),
    );

    return results;
  }

  async getCategoryStockDistribution() {
    const rows = await this.materialRepo
      .createQueryBuilder('m')
      .select('m.bigCateId', 'category_id')
      .addSelect('COUNT(m.id)', 'count')
      .addSelect('COALESCE(SUM(m.quantity), 0)', 'quantity')
      .addSelect('COALESCE(SUM(m.costPrice * m.quantity), 0)', 'value')
      .addSelect('COALESCE(SUM(m.weight * m.quantity), 0)', 'weight')
      .where('m.deletedAt IS NULL')
      .groupBy('m.bigCateId')
      .getRawMany();

    const categoryIds = rows.map((r) => r.category_id).filter(Boolean);
    const categories = categoryIds.length > 0
      ? await this.categoryRepo.find({ where: { id: In([...categoryIds]) } })
      : [];

    const categoryMap = new Map(categories.map((c) => [c.id, c.name]));

    return rows
      .filter((r) => r.category_id !== null)
      .map((r) => ({
        categoryId: r.category_id,
        categoryName: categoryMap.get(r.category_id) ?? '未知类别',
        count: Number(r.count),
        quantity: Number(r.quantity),
        value: Number(r.value),
        weight: Number(r.weight),
      }));
  }

  async getTurnoverTrend(months: number = 12) {
    const now = new Date();
    const startDate = new Date(now.getFullYear(), now.getMonth() - months + 1, 1);
    const endDate = new Date(now.getFullYear(), now.getMonth() + 1, 1);

    const rows = await this.stockLogRepo
      .createQueryBuilder('sl')
      .select("EXTRACT(YEAR FROM sl.createdAt)", "year")
      .addSelect("EXTRACT(MONTH FROM sl.createdAt)", "month")
      .addSelect('COUNT(sl.id)', 'count')
      .addSelect('COALESCE(SUM(ABS(sl.quantity)), 0)', 'turnover')
      .where('sl.createdAt BETWEEN :start AND :end', { start: startDate, end: endDate })
      .andWhere("sl.action IN ('inbound', 'outbound', 'sale', 'purchase_in')")
      .groupBy("EXTRACT(YEAR FROM sl.createdAt), EXTRACT(MONTH FROM sl.createdAt)")
      .orderBy("EXTRACT(YEAR FROM sl.createdAt), EXTRACT(MONTH FROM sl.createdAt)", 'ASC')
      .getRawMany();

    const trendMap = new Map<string, { count: number; turnover: number }>();
    for (const row of rows) {
      const key = `${row.year}-${String(row.month).padStart(2, '0')}`;
      trendMap.set(key, {
        count: Number(row.count),
        turnover: Number(row.turnover),
      });
    }

    const result: Array<{ month: string; count: number; turnover: number }> = [];
    for (let i = 0; i < months; i++) {
      const date = new Date(now.getFullYear(), now.getMonth() - months + 1 + i, 1);
      const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
      const data = trendMap.get(key);
      result.push({
        month: key,
        count: data?.count ?? 0,
        turnover: data?.turnover ?? 0,
      });
    }

    return result;
  }

  async getSlowMovingItems(thresholdDays: number = 180) {
    const now = new Date();
    const cutoffDate = new Date(now.getTime() - thresholdDays * 24 * 60 * 60 * 1000);

    const lastSaleDates = await this.stockLogRepo
      .createQueryBuilder('sl')
      .select('sl.materialId', 'material_id')
      .addSelect('MAX(sl.createdAt)', 'lastActivity')
      .where("sl.action = 'sale'")
      .groupBy('sl.materialId')
      .getRawMany();

    const lastSaleMap = new Map(lastSaleDates.map((r) => [r.material_id, new Date(r.lastActivity)]));

    const materials = await this.materialRepo.find({
      where: {
        deletedAt: IsNull(),
        status: 'in_stock',
        quantity: LessThan(10),
      },
      relations: ['bigCate', 'warehouse'],
    });

    const slowMovingItems = materials.filter((m) => {
      const lastSale = lastSaleMap.get(m.id);
      return !lastSale || lastSale < cutoffDate;
    });

    return slowMovingItems.map((m) => ({
      id: m.id,
      materialCode: m.materialCode,
      name: m.name,
      category: m.bigCate?.name ?? '未知',
      quantity: m.quantity,
      costPrice: m.costPrice,
      value: (m.costPrice ?? 0) * m.quantity,
      warehouse: m.warehouse?.name ?? '未知',
      lastSale: lastSaleMap.get(m.id)?.toISOString() ?? null,
      daysSinceLastSale: lastSaleMap.get(m.id)
        ? Math.floor((now.getTime() - lastSaleMap.get(m.id)!.getTime()) / (1000 * 60 * 60 * 24))
        : null,
    }));
  }

  async getWarehouseStockSummary() {
    const rows = await this.materialRepo
      .createQueryBuilder('m')
      .select('m.warehouseId', 'warehouse_id')
      .addSelect('COUNT(m.id)', 'count')
      .addSelect('COALESCE(SUM(m.quantity), 0)', 'quantity')
      .addSelect('COALESCE(SUM(m.costPrice * m.quantity), 0)', 'value')
      .where('m.deletedAt IS NULL')
      .groupBy('m.warehouseId')
      .getRawMany();

    const warehouseIds = rows.map((r) => r.warehouse_id);
    const warehouses = warehouseIds.length > 0
      ? await this.warehouseRepo.find({ where: { id: In([...warehouseIds]) } })
      : [];

    const warehouseMap = new Map(warehouses.map((w) => [w.id, w.name]));

    return rows.map((r) => ({
      warehouseId: r.warehouse_id,
      warehouseName: warehouseMap.get(r.warehouse_id) ?? '未知',
      count: Number(r.count),
      quantity: Number(r.quantity),
      value: Number(r.value),
    }));
  }
}