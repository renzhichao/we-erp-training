import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { SaleEntity } from '../sale/entities/sale.entity';
import { SaleItemEntity } from '../sale/entities/sale-item.entity';
import { MaterialEntity } from '../inventory/material/entities/material.entity';
import { StockLogEntity } from '../inventory/material/entities/material.entity';
import { ReceivableEntity } from '../finance/receivable/entities/receivable.entity';
import { TransactionEntity } from '../finance/transaction/entities/transaction.entity';
import { ReportQueryDto, YearQueryDto } from './dto/report-query.dto';
import type {
  PaginatedResult,
  SalesDetailRow,
  MonthlySalesRow,
  SalesCategoryRow,
  InventoryDetailRow,
  StockSummaryRow,
  FlowRecordRow,
  ReceivablesAnalysisRow,
  CashFlowRow,
} from './types/report.types';

@Injectable()
export class ReportService {
  constructor(
    @InjectRepository(SaleEntity)
    private readonly saleRepo: Repository<SaleEntity>,
    @InjectRepository(SaleItemEntity)
    private readonly saleItemRepo: Repository<SaleItemEntity>,
    @InjectRepository(MaterialEntity)
    private readonly materialRepo: Repository<MaterialEntity>,
    @InjectRepository(StockLogEntity)
    private readonly stockLogRepo: Repository<StockLogEntity>,
    @InjectRepository(ReceivableEntity)
    private readonly receivableRepo: Repository<ReceivableEntity>,
    @InjectRepository(TransactionEntity)
    private readonly transactionRepo: Repository<TransactionEntity>,
  ) {}

  async getSalesDetail(query: ReportQueryDto): Promise<PaginatedResult<SalesDetailRow>> {
    const { page = 1, pageSize = 10, startDate, endDate, vendorId } = query;

    const qb = this.saleRepo.createQueryBuilder('s')
      .leftJoin('s.customer', 'customer')
      .leftJoin('s.items', 'items')
      .leftJoin('items.material', 'material')
      .leftJoin('material.bigCate', 'bigCate')
      .select([
        's.saleNo AS "saleNo"',
        's.createdAt AS "createdAt"',
        'customer.name AS "customerName"',
        'material.materialCode AS "materialCode"',
        'material.name AS "materialName"',
        'bigCate.name AS "categoryName"',
        '1 AS "quantity"',
        'items.salePrice AS "unitPrice"',
        'items.discount AS "discount"',
        'items.actualPrice AS "actualPrice"',
        's.actualAmount AS "totalAmount"',
        's.paymentStatus AS "paymentStatus"',
        'customer.name AS "salesPerson"',
      ])
      .where('s.deletedAt IS NULL');

    if (startDate) {
      qb.andWhere('s.createdAt >= :startDate', { startDate });
    }
    if (endDate) {
      qb.andWhere('s.createdAt <= :endDate', { endDate });
    }
    if (vendorId) {
      qb.andWhere('s.customerId = :vendorId', { vendorId });
    }

    const total = await qb.getCount();
    const rows = await qb
      .orderBy('s.createdAt', 'DESC')
      .skip((page - 1) * pageSize)
      .take(pageSize)
      .getRawMany();

    const items = rows.map((r) => ({
      ...r,
      unitPrice: Number(r.unitPrice),
      discount: Number(r.discount),
      actualPrice: Number(r.actualPrice),
      totalAmount: Number(r.totalAmount),
    }));

    return { items, total, page, pageSize };
  }

  async getMonthlySales(query: YearQueryDto): Promise<MonthlySalesRow[]> {
    const year = query.year || new Date().getFullYear();

    const raw = await this.saleRepo.query(
      `
      WITH yearly AS (
        SELECT
          EXTRACT(YEAR FROM s.created_at)::int AS "year",
          EXTRACT(MONTH FROM s.created_at)::int AS "month",
          COALESCE(SUM(s.actual_amount), 0) AS total_amount,
          COUNT(s.id) AS order_count
        FROM sales s
        WHERE s.deleted_at IS NULL
          AND EXTRACT(YEAR FROM s.created_at) IN ($1, $1::int - 1)
          AND s.status = 'confirmed'
        GROUP BY EXTRACT(YEAR FROM s.created_at), EXTRACT(MONTH FROM s.created_at)
      )
      SELECT
        cur.year,
        cur.month,
        cur.total_amount::numeric(14,2) AS "totalAmount",
        cur.order_count::int AS "orderCount",
        CASE
          WHEN COALESCE(prev.total_amount, 0) = 0 THEN 0
          ELSE ROUND((cur.total_amount - prev.total_amount) / prev.total_amount * 100, 2)
        END AS "同比"
      FROM yearly cur
      LEFT JOIN yearly prev
        ON prev.year = cur.year - 1
       AND prev.month = cur.month
      WHERE cur.year = $1
      ORDER BY cur.month
      `,
      [year],
    );

    return raw.map((r: any) => ({
      year: r.year,
      month: r.month,
      totalAmount: Number(r.totalAmount),
      orderCount: r.orderCount,
      同比: Number(r.同比),
    }));
  }

  async getSalesCategory(query: ReportQueryDto): Promise<SalesCategoryRow[]> {
    const { startDate, endDate } = query;

    const qb = this.saleItemRepo.createQueryBuilder('si')
      .leftJoin('si.sale', 's')
      .leftJoin('si.material', 'm')
      .leftJoin('m.bigCate', 'c')
      .select([
        'c.name AS "categoryName"',
        'COALESCE(SUM(si.actual_price), 0) AS "totalAmount"',
        'COUNT(DISTINCT s.id) AS "orderCount"',
      ])
      .where('s.deletedAt IS NULL')
      .andWhere('s.status = :status', { status: 'confirmed' });

    if (startDate) {
      qb.andWhere('s.createdAt >= :startDate', { startDate });
    }
    if (endDate) {
      qb.andWhere('s.createdAt <= :endDate', { endDate });
    }

    const rows = await qb
      .groupBy('c.name')
      .orderBy('"totalAmount"', 'DESC')
      .getRawMany();

    const total = rows.reduce((sum, r) => sum + Number(r.totalAmount), 0);

    return rows.map((r: any) => ({
      categoryName: r.categoryName,
      totalAmount: Number(r.totalAmount),
      percentage: total > 0 ? Number((Number(r.totalAmount) / total * 100).toFixed(2)) : 0,
      orderCount: Number(r.orderCount),
    }));
  }

  async getInventoryDetail(query: ReportQueryDto): Promise<PaginatedResult<InventoryDetailRow>> {
    const { page = 1, pageSize = 10, categoryId, warehouseId } = query;

    const qb = this.materialRepo.createQueryBuilder('m')
      .leftJoin('m.bigCate', 'bigCate')
      .leftJoin('m.style', 'style')
      .leftJoin('m.warehouse', 'warehouse')
      .select([
        'm.materialCode AS "materialCode"',
        'm.barcode AS "barcode"',
        'm.name AS "name"',
        'bigCate.name AS "categoryName"',
        'style.name AS "styleName"',
        'warehouse.name AS "warehouseName"',
        'm.status AS "status"',
        'm.costPrice AS "costPrice"',
        'm.salePrice AS "salePrice"',
        'm.weight AS "weight"',
        'm.material AS "material"',
        `m.attributes->>'color' AS "color"`,
        `m.attributes->>'clarity' AS "clarity"`,
        'm.certNo AS "certNo"',
        'm.location AS "location"',
        'm.quantity AS "quantity"',
        'm.tagPrice AS "tagPrice"',
        'm.createdAt AS "createdAt"',
      ])
      .where('m.deletedAt IS NULL');

    if (categoryId) {
      qb.andWhere('(m.bigCateId = :categoryId OR m.smallCateId = :categoryId)', { categoryId });
    }
    if (warehouseId) {
      qb.andWhere('m.warehouseId = :warehouseId', { warehouseId });
    }

    const total = await qb.getCount();
    const rows = await qb
      .orderBy('m.createdAt', 'DESC')
      .skip((page - 1) * pageSize)
      .take(pageSize)
      .getRawMany();

    const items = rows.map((r: any) => ({
      ...r,
      costPrice: r.costPrice ? Number(r.costPrice) : null,
      salePrice: r.salePrice ? Number(r.salePrice) : null,
      weight: r.weight ? Number(r.weight) : null,
      tagPrice: r.tagPrice ? Number(r.tagPrice) : null,
    }));

    return { items, total, page, pageSize };
  }

  async getStockSummary(): Promise<StockSummaryRow[]> {
    const rows = await this.materialRepo.createQueryBuilder('m')
      .leftJoin('m.bigCate', 'c')
      .leftJoin('m.warehouse', 'w')
      .select([
        'c.name AS "categoryName"',
        'w.name AS "warehouseName"',
        'COUNT(m.id)::int AS "totalCount"',
        'COALESCE(SUM(m.costPrice * m.quantity), 0) AS "totalCost"',
        'COALESCE(SUM(m.salePrice * m.quantity), 0) AS "totalValue"',
      ])
      .where('m.deletedAt IS NULL')
      .andWhere('m.status = :status', { status: 'in_stock' })
      .groupBy('c.name')
      .addGroupBy('w.name')
      .orderBy('c.name')
      .getRawMany();

    return rows.map((r: any) => ({
      categoryName: r.categoryName,
      warehouseName: r.warehouseName,
      totalCount: r.totalCount,
      totalCost: Number(r.totalCost),
      totalValue: Number(r.totalValue),
    }));
  }

  async getFlowRecords(query: ReportQueryDto): Promise<PaginatedResult<FlowRecordRow>> {
    const { page = 1, pageSize = 10, startDate, endDate } = query;

    const qb = this.stockLogRepo.createQueryBuilder('sl')
      .leftJoin('sl.material', 'm')
      .select([
        'sl.createdAt AS "createdAt"',
        'm.name AS "materialName"',
        'm.barcode AS "barcode"',
        'sl.action AS "type"',
        'sl.quantity AS "quantity"',
        'sl.remark AS "referenceNo"',
        'sl.operatorId AS "operator"',
        'sl.remark AS "remark"',
      ]);

    if (startDate) {
      qb.andWhere('sl.createdAt >= :startDate', { startDate });
    }
    if (endDate) {
      qb.andWhere('sl.createdAt <= :endDate', { endDate });
    }

    const total = await qb.getCount();
    const rows = await qb
      .orderBy('sl.createdAt', 'DESC')
      .skip((page - 1) * pageSize)
      .take(pageSize)
      .getRawMany();

    const items = rows.map((r: any) => ({
      ...r,
      quantity: Number(r.quantity),
    }));

    return { items, total, page, pageSize };
  }

  async getReceivablesAnalysis(): Promise<ReceivablesAnalysisRow[]> {
    const rows = await this.receivableRepo.query(
      `
      SELECT
        v.name AS "customerName",
        COALESCE(SUM(r.total_amount), 0)::numeric(14,2) AS "totalReceivable",
        COALESCE(SUM(
          CASE
            WHEN r.due_date >= NOW() THEN r.total_amount - r.received_amount
            ELSE 0
          END
        ), 0)::numeric(14,2) AS "within30Days",
        COALESCE(SUM(
          CASE
            WHEN r.due_date < NOW() AND r.due_date >= NOW() - INTERVAL '30 days'
              THEN r.total_amount - r.received_amount
            ELSE 0
          END
        ), 0)::numeric(14,2) AS "within60Days",
        COALESCE(SUM(
          CASE
            WHEN r.due_date < NOW() - INTERVAL '60 days'
              THEN r.total_amount - r.received_amount
            ELSE 0
          END
        ), 0)::numeric(14,2) AS "over60Days",
        COALESCE(SUM(
          CASE
            WHEN r.due_date < NOW() THEN r.total_amount - r.received_amount
            ELSE 0
          END
        ), 0)::numeric(14,2) AS "overdueAmount",
        COALESCE(SUM(r.received_amount), 0)::numeric(14,2) AS "totalReceived"
      FROM receivables r
      LEFT JOIN vendors v ON v.id = r.vendor_id
      WHERE r.deleted_at IS NULL
      GROUP BY v.name
      ORDER BY "totalReceivable" DESC
      `,
    );

    return rows.map((r: any) => ({
      customerName: r.customerName,
      totalReceivable: Number(r.totalReceivable),
      within30Days: Number(r.within30Days),
      within60Days: Number(r.within60Days),
      over60Days: Number(r.over60Days),
      overdueAmount: Number(r.overdueAmount),
      totalReceived: Number(r.totalReceived),
    }));
  }

  async getCashFlow(query: ReportQueryDto): Promise<CashFlowRow[]> {
    const { startDate, endDate } = query;

    let sql = `
      SELECT
        DATE(t.transaction_date) AS "date",
        COALESCE(SUM(CASE WHEN t.direction = 'in' THEN t.amount ELSE 0 END), 0)::numeric(14,2) AS "incomeAmount",
        COALESCE(SUM(CASE WHEN t.direction = 'out' THEN t.amount ELSE 0 END), 0)::numeric(14,2) AS "expenseAmount",
        COUNT(CASE WHEN t.direction = 'in' THEN 1 END)::int AS "incomeCount",
        COUNT(CASE WHEN t.direction = 'out' THEN 1 END)::int AS "expenseCount"
      FROM transactions t
      WHERE 1=1
    `;
    const params: any[] = [];

    if (startDate) {
      params.push(startDate);
      sql += ` AND t.transaction_date >= $${params.length}`;
    }
    if (endDate) {
      params.push(endDate);
      sql += ` AND t.transaction_date <= $${params.length}`;
    }

    sql += `
      GROUP BY DATE(t.transaction_date)
      ORDER BY DATE(t.transaction_date) DESC
    `;

    const rows = await this.transactionRepo.query(sql, params);

    return rows.map((r: any) => ({
      date: r.date,
      incomeAmount: Number(r.incomeAmount),
      expenseAmount: Number(r.expenseAmount),
      netAmount: Number(r.incomeAmount) - Number(r.expenseAmount),
      incomeCount: r.incomeCount,
      expenseCount: r.expenseCount,
    }));
  }
}
