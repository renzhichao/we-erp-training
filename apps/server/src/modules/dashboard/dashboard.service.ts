import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, LessThan, In, IsNull } from 'typeorm';
import { SaleEntity } from '../sale/entities/sale.entity';
import { SaleItemEntity } from '../sale/entities/sale-item.entity';
import { MaterialEntity, StockLogEntity } from '../inventory/material/entities/material.entity';
import { PurchaseOrderEntity } from '../purchase/purchase-order/entities/purchase-order.entity';
import { InboundOrderEntity } from '../purchase/inbound-order/entities/inbound-order.entity';
import { CategoryEntity } from '../base/category/entities/category.entity';
import { UserEntity } from '../system/entities/user.entity';
import { OverviewResponse } from './dto/overview-response.dto';

const LOW_STOCK_THRESHOLD = 5;
const OVERDUE_LENT_DAYS = 30;

@Injectable()
export class DashboardService {
  constructor(
    @InjectRepository(SaleEntity)
    private readonly saleRepo: Repository<SaleEntity>,
    @InjectRepository(SaleItemEntity)
    private readonly saleItemRepo: Repository<SaleItemEntity>,
    @InjectRepository(MaterialEntity)
    private readonly materialRepo: Repository<MaterialEntity>,
    @InjectRepository(StockLogEntity)
    private readonly stockLogRepo: Repository<StockLogEntity>,
    @InjectRepository(PurchaseOrderEntity)
    private readonly purchaseOrderRepo: Repository<PurchaseOrderEntity>,
    @InjectRepository(InboundOrderEntity)
    private readonly inboundOrderRepo: Repository<InboundOrderEntity>,
    @InjectRepository(CategoryEntity)
    private readonly categoryRepo: Repository<CategoryEntity>,
  ) {}

  async getOverview(): Promise<OverviewResponse> {
    console.log('Dashboard: Starting getOverview...');

    const [
      kpi,
      salesTrend,
      categoryDistribution,
      topProducts,
      topSellers,
      alerts,
      recentActivities,
    ] = await Promise.all([
      this.getKpi().catch(e => { console.error('getKpi failed:', e); throw e; }),
      this.getSalesTrend().catch(e => { console.error('getSalesTrend failed:', e); throw e; }),
      this.getCategoryDistribution().catch(e => { console.error('getCategoryDistribution failed:', e); throw e; }),
      this.getTopProducts().catch(e => { console.error('getTopProducts failed:', e); throw e; }),
      this.getTopSellers().catch(e => { console.error('getTopSellers failed:', e); throw e; }),
      this.getAlerts().catch(e => { console.error('getAlerts failed:', e); throw e; }),
      this.getRecentActivities().catch(e => { console.error('getRecentActivities failed:', e); throw e; }),
    ]);

    return {
      kpi,
      salesTrend,
      categoryDistribution,
      topProducts,
      topSellers,
      alerts,
      recentActivities,
    };
  }

  private async getKpi() {
    const now = new Date();

    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const todayEnd = new Date(todayStart.getTime() + 24 * 60 * 60 * 1000);

    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const nextMonthStart = new Date(now.getFullYear(), now.getMonth() + 1, 1);

    const lastYearMonthStart = new Date(now.getFullYear() - 1, now.getMonth(), 1);
    const lastYearNextMonthStart = new Date(now.getFullYear() - 1, now.getMonth() + 1, 1);

    const [
      todaySalesResult,
      monthSalesResult,
      lastYearMonthSalesResult,
      inventoryCount,
      inventoryCostResult,
      receivableResult,
      draftSales,
      draftPurchases,
      draftInbounds,
    ] = await Promise.all([
      this.saleRepo
        .createQueryBuilder('s')
        .select('COALESCE(SUM(s.actualAmount), 0)', 'total')
        .where('s.status = :status', { status: 'confirmed' })
        .andWhere('s.createdAt >= :start', { start: todayStart })
        .andWhere('s.createdAt < :end', { end: todayEnd })
        .getRawOne(),
      this.saleRepo
        .createQueryBuilder('s')
        .select('COALESCE(SUM(s.actualAmount), 0)', 'total')
        .where('s.status = :status', { status: 'confirmed' })
        .andWhere('s.createdAt >= :start', { start: monthStart })
        .andWhere('s.createdAt < :end', { end: nextMonthStart })
        .getRawOne(),
      this.saleRepo
        .createQueryBuilder('s')
        .select('COALESCE(SUM(s.actualAmount), 0)', 'total')
        .where('s.status = :status', { status: 'confirmed' })
        .andWhere('s.createdAt >= :start', { start: lastYearMonthStart })
        .andWhere('s.createdAt < :end', { end: lastYearNextMonthStart })
        .getRawOne(),
      this.materialRepo.count({ where: { deletedAt: IsNull() } }),
      this.materialRepo
        .createQueryBuilder('m')
        .select('COALESCE(SUM(m.costPrice), 0)', 'total')
        .where('m.deletedAt IS NULL')
        .getRawOne(),
      this.saleRepo
        .createQueryBuilder('s')
        .select('COALESCE(SUM(s.actualAmount), 0)', 'total')
        .where('s.status = :status', { status: 'confirmed' })
        .andWhere('s.paymentStatus IN (:...statuses)', { statuses: ['unpaid', 'partial'] })
        .getRawOne(),
      this.saleRepo.count({ where: { status: 'draft' } }),
      this.purchaseOrderRepo.count({ where: { status: 'draft' } }),
      this.inboundOrderRepo.count({ where: { status: 'draft' } }),
    ]);

    const monthSales = Number(monthSalesResult.total);
    const lastYearMonthSales = Number(lastYearMonthSalesResult.total);
    const monthSalesGrowth = lastYearMonthSales > 0
      ? Number(((monthSales - lastYearMonthSales) / lastYearMonthSales * 100).toFixed(2))
      : monthSales > 0 ? 100 : 0;

    return {
      todaySales: Number(todaySalesResult.total),
      monthSales,
      monthSalesGrowth,
      inventoryTotal: inventoryCount,
      inventoryCost: Number(inventoryCostResult.total),
      receivableAmount: Number(receivableResult.total),
      pendingOrders: draftSales + draftPurchases + draftInbounds,
    };
  }

  private async getSalesTrend() {
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 29);
    thirtyDaysAgo.setHours(0, 0, 0, 0);

    const rows = await this.saleRepo
      .createQueryBuilder('s')
      .select("DATE(s.createdAt)", "date")
      .addSelect('COUNT(s.id)', 'count')
      .addSelect('COALESCE(SUM(s.actualAmount), 0)', 'amount')
      .where('s.status = :status', { status: 'confirmed' })
      .andWhere('s.createdAt >= :start', { start: thirtyDaysAgo })
      .groupBy('DATE(s.createdAt)')
      .orderBy('DATE(s.createdAt)', 'ASC')
      .getRawMany();

    const trendMap = new Map<string, { amount: number; count: number }>();
    for (const row of rows) {
      const dateKey = this.formatDate(row.date);
      trendMap.set(dateKey, {
        amount: Number(row.amount),
        count: Number(row.count),
      });
    }

    const result: Array<{ date: string; amount: number; count: number }> = [];
    for (let i = 29; i >= 0; i--) {
      const date = new Date();
      date.setDate(date.getDate() - i);
      const dateStr = this.formatDate(date);
      const data = trendMap.get(dateStr);
      result.push({
        date: dateStr,
        amount: data ? data.amount : 0,
        count: data ? data.count : 0,
      });
    }

    return result;
  }

  private async getCategoryDistribution() {
    const rows = await this.materialRepo
      .createQueryBuilder('m')
      .select('m.bigCateId', 'category_id')
      .addSelect('COUNT(m.id)', 'count')
      .addSelect('COALESCE(SUM(m.costPrice), 0)', 'amount')
      .where('m.deletedAt IS NULL')
      .groupBy('m.bigCateId')
      .getRawMany();

    const categoryIds = rows.map((r) => r.category_id);
    const categories = categoryIds.length > 0
      ? await this.categoryRepo.findBy({ id: In(categoryIds) })
      : [];
    const categoryMap = new Map(categories.map((c) => [c.id, c.name]));

    return rows.map((r) => ({
      categoryId: r.category_id,
      categoryName: categoryMap.get(r.category_id) ?? '未知',
      count: Number(r.count),
      amount: Number(r.amount),
    }));
  }

  private async getTopProducts() {
    const rows = await this.saleItemRepo
      .createQueryBuilder('si')
      .select('si.materialId', 'material_id')
      .addSelect('m.materialCode', 'material_code')
      .addSelect('m.name', 'name')
      .addSelect('COUNT(si.id)', 'sale_count')
      .innerJoin('si.sale', 's')
      .innerJoin('si.material', 'm')
      .where('s.status = :status', { status: 'confirmed' })
      .groupBy('si.materialId')
      .addGroupBy('m.materialCode')
      .addGroupBy('m.name')
      .orderBy('sale_count', 'DESC')
      .limit(5)
      .getRawMany();

    return rows.map((r) => ({
      materialId: r.material_id,
      materialCode: r.material_code,
      name: r.name,
      saleCount: Number(r.sale_count),
    }));
  }

  private async getTopSellers() {
    const rows = await this.stockLogRepo
      .createQueryBuilder('sl')
      .select('sl.operatorId', 'operator_id')
      .addSelect('u.realName', 'operator_name')
      .addSelect('COUNT(sl.id)', 'sale_count')
      .leftJoin(UserEntity, 'u', 'u.id = sl.operatorId')
      .where('sl.action = :action', { action: 'sale_out' })
      .groupBy('sl.operatorId')
      .addGroupBy('u.realName')
      .orderBy('sale_count', 'DESC')
      .limit(5)
      .getRawMany();

    return rows.map((r) => ({
      operatorId: r.operator_id,
      operatorName: r.operator_name ?? '未知',
      saleCount: Number(r.sale_count),
    }));
  }

  private async getAlerts() {
    const now = new Date();

    const lowStock = await this.materialRepo.find({
      where: {
        status: 'in_stock',
        quantity: LessThan(LOW_STOCK_THRESHOLD),
      },
      relations: ['warehouse'],
      take: 50,
    });

    const overdueDate = new Date(now.getTime() - OVERDUE_LENT_DAYS * 24 * 60 * 60 * 1000);
    const overdueLent = await this.materialRepo.find({
      where: {
        status: 'lent',
        updatedAt: LessThan(overdueDate),
      },
      relations: ['warehouse'],
      take: 50,
    });

    return {
      lowStock: lowStock.map((m) => ({
        id: m.id,
        materialCode: m.materialCode,
        name: m.name ?? '',
        quantity: m.quantity,
        warehouse: m.warehouse?.name ?? '',
      })),
      overdueLent: overdueLent.map((m) => ({
        id: m.id,
        materialCode: m.materialCode,
        name: m.name ?? '',
        lentDays: Math.floor(
          (now.getTime() - m.updatedAt.getTime()) / (24 * 60 * 60 * 1000),
        ),
        warehouse: m.warehouse?.name ?? '',
      })),
    };
  }

  private async getRecentActivities() {
    const logs = await this.stockLogRepo.find({
      relations: ['material'],
      order: { createdAt: 'DESC' },
      take: 20,
    });

    return logs.map((l) => ({
      id: l.id,
      materialId: l.materialId,
      materialCode: l.material?.materialCode ?? '',
      materialName: l.material?.name ?? '',
      action: l.action,
      remark: l.remark ?? '',
      operatorId: l.operatorId ?? '',
      createdAt: l.createdAt,
    }));
  }

  private formatDate(date: Date | string): string {
    const d = typeof date === 'string' ? new Date(date) : date;
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }
}
