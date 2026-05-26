import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, Between, In } from 'typeorm';
import { PurchaseOrderEntity } from '../purchase/purchase-order/entities/purchase-order.entity';
import { VendorEntity } from '../base/vendor/entities/vendor.entity';
import { CategoryEntity } from '../base/category/entities/category.entity';

@Injectable()
export class PurchaseDashboardService {
  constructor(
    @InjectRepository(PurchaseOrderEntity)
    private readonly purchaseOrderRepo: Repository<PurchaseOrderEntity>,
    @InjectRepository(VendorEntity)
    private readonly vendorRepo: Repository<VendorEntity>,
    @InjectRepository(CategoryEntity)
    private readonly categoryRepo: Repository<CategoryEntity>,
  ) {}

  async getPurchaseKPI(startDate: Date, endDate: Date) {
    const [totalAmount, orderCount, avgAmount] = await Promise.all([
      this.purchaseOrderRepo
        .createQueryBuilder('po')
        .select('COALESCE(SUM(po.totalAmount), 0)', 'total')
        .where('po.status = :status', { status: 'confirmed' })
        .andWhere('po.createdAt BETWEEN :start AND :end', { start: startDate, end: endDate })
        .getRawOne(),
      this.purchaseOrderRepo.count({
        where: {
          status: 'confirmed',
          createdAt: Between(startDate, endDate),
        },
      }),
      this.purchaseOrderRepo
        .createQueryBuilder('po')
        .select('COALESCE(AVG(po.totalAmount), 0)', 'avg')
        .where('po.status = :status', { status: 'confirmed' })
        .andWhere('po.createdAt BETWEEN :start AND :end', { start: startDate, end: endDate })
        .getRawOne(),
    ]);

    return {
      totalAmount: Number(totalAmount.total),
      orderCount,
      avgAmount: Number(avgAmount.avg),
    };
  }

  async getMonthlyTrend(year: number) {
    const startDate = new Date(year, 0, 1);
    const endDate = new Date(year + 1, 0, 1);

    const rows = await this.purchaseOrderRepo
      .createQueryBuilder('po')
      .select("EXTRACT(MONTH FROM po.createdAt)", "month")
      .addSelect('COUNT(po.id)', 'count')
      .addSelect('COALESCE(SUM(po.totalAmount), 0)', 'amount')
      .where('po.status = :status', { status: 'confirmed' })
      .andWhere('po.createdAt BETWEEN :start AND :end', { start: startDate, end: endDate })
      .groupBy("EXTRACT(MONTH FROM po.createdAt)")
      .orderBy("EXTRACT(MONTH FROM po.createdAt)", 'ASC')
      .getRawMany();

    const trendMap = new Map<number, { count: number; amount: number }>();
    for (const row of rows) {
      trendMap.set(Number(row.month), {
        count: Number(row.count),
        amount: Number(row.amount),
      });
    }

    const result: Array<{ month: number; count: number; amount: number }> = [];
    for (let month = 1; month <= 12; month++) {
      const data = trendMap.get(month);
      result.push({
        month,
        count: data?.count ?? 0,
        amount: data?.amount ?? 0,
      });
    }

    return result;
  }

  async getVendorRanking(startDate: Date, endDate: Date, limit: number = 10) {
    const rows = await this.purchaseOrderRepo
      .createQueryBuilder('po')
      .select('po.vendorId', 'vendor_id')
      .addSelect('COUNT(po.id)', 'count')
      .addSelect('COALESCE(SUM(po.totalAmount), 0)', 'amount')
      .where('po.status = :status', { status: 'confirmed' })
      .andWhere('po.createdAt BETWEEN :start AND :end', { start: startDate, end: endDate })
      .groupBy('po.vendorId')
      .orderBy('amount', 'DESC')
      .limit(limit)
      .getRawMany();

    const vendorIds = rows.map((r) => r.vendor_id);
    const vendors = vendorIds.length > 0 ? await this.vendorRepo.find({ where: { id: In([...vendorIds]) } }) : [];

    const vendorMap = new Map(vendors.map((v) => [v.id, v.name]));

    return rows.map((r) => ({
      vendorId: r.vendor_id,
      vendorName: vendorMap.get(r.vendor_id) ?? '未知供应商',
      orderCount: Number(r.count),
      totalAmount: Number(r.amount),
    }));
  }

  async getCategoryDistribution(startDate: Date, endDate: Date) {
    const rows = await this.purchaseOrderRepo
      .createQueryBuilder('po')
      .leftJoin('po.items', 'poi')
      .leftJoin('poi.style', 's')
      .leftJoin('s.category', 'c')
      .select('s.categoryId', 'category_id')
      .addSelect('COUNT(DISTINCT po.id)', 'order_count')
      .addSelect('COALESCE(SUM(poi.quantity), 0)', 'quantity')
      .addSelect('COALESCE(SUM(poi.quantity * poi.unitPrice), 0)', 'amount')
      .where('po.status = :status', { status: 'confirmed' })
      .andWhere('po.createdAt BETWEEN :start AND :end', { start: startDate, end: endDate })
      .groupBy('s.categoryId')
      .getRawMany();

    const categoryIds = rows.map((r) => r.category_id).filter(Boolean);
    const categories = categoryIds.length > 0 ? await this.categoryRepo.find({ where: { id: In([...categoryIds]) } }) : [];

    const categoryMap = new Map(categories.map((c) => [c.id, c.name]));

    return rows
      .filter((r) => r.category_id !== null)
      .map((r) => ({
        categoryId: r.category_id,
        categoryName: categoryMap.get(r.category_id) ?? '未知类别',
        orderCount: Number(r.order_count),
        quantity: Number(r.quantity),
        totalAmount: Number(r.amount),
      }));
  }

  async getPurchaseDetails(startDate: Date, endDate: Date, vendorId?: string) {
    const where: any = {
      status: 'confirmed',
      createdAt: Between(startDate, endDate),
    };

    if (vendorId) {
      where.vendorId = vendorId;
    }

    const orders = await this.purchaseOrderRepo.find({
      where,
      relations: ['vendor', 'items'],
      order: { createdAt: 'DESC' },
    });

    return orders.map((order) => ({
      id: order.id,
      orderNo: order.orderNo,
      vendorId: order.vendorId,
      vendorName: order.vendor?.name ?? '未知',
      totalAmount: order.totalAmount,
      createdAt: order.createdAt,
      itemCount: order.items.length,
    }));
  }
}