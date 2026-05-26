import { Repository } from 'typeorm';
import { ReportService } from '@/modules/report/report.service';
import { ExportService } from '@/modules/report/export.service';
import { SaleEntity } from '@/modules/sale/entities/sale.entity';
import { SaleItemEntity } from '@/modules/sale/entities/sale-item.entity';
import { MaterialEntity, StockLogEntity } from '@/modules/inventory/material/entities/material.entity';
import { ReceivableEntity } from '@/modules/finance/receivable/entities/receivable.entity';
import { TransactionEntity } from '@/modules/finance/transaction/entities/transaction.entity';

describe('Report Flow (E2E) — 8 Report APIs + Export', () => {
  let reportService: ReportService;
  let exportService: ExportService;
  let saleRepo: jest.Mocked<Repository<SaleEntity>>;
  let saleItemRepo: jest.Mocked<Repository<SaleItemEntity>>;
  let materialRepo: jest.Mocked<Repository<MaterialEntity>>;
  let stockLogRepo: jest.Mocked<Repository<StockLogEntity>>;
  let receivableRepo: jest.Mocked<Repository<ReceivableEntity>>;
  let transactionRepo: jest.Mocked<Repository<TransactionEntity>>;

  const mockRawQb = (rows: any[] = [], total = 0) => ({
    leftJoin: jest.fn().mockReturnThis(),
    select: jest.fn().mockReturnThis(),
    where: jest.fn().mockReturnThis(),
    andWhere: jest.fn().mockReturnThis(),
    groupBy: jest.fn().mockReturnThis(),
    addGroupBy: jest.fn().mockReturnThis(),
    orderBy: jest.fn().mockReturnThis(),
    skip: jest.fn().mockReturnThis(),
    take: jest.fn().mockReturnThis(),
    getRawMany: jest.fn().mockResolvedValue(rows),
    getCount: jest.fn().mockResolvedValue(total || rows.length),
  });

  beforeEach(() => {
    const rawQb = () => mockRawQb();

    saleRepo = {
      createQueryBuilder: jest.fn().mockReturnValue(rawQb()),
      query: jest.fn(),
    } as any;

    saleItemRepo = {
      createQueryBuilder: jest.fn().mockReturnValue(rawQb()),
    } as any;

    materialRepo = {
      createQueryBuilder: jest.fn().mockReturnValue(rawQb()),
    } as any;

    stockLogRepo = {
      createQueryBuilder: jest.fn().mockReturnValue(rawQb()),
    } as any;

    receivableRepo = {
      query: jest.fn(),
    } as any;

    transactionRepo = {
      query: jest.fn(),
      createQueryBuilder: jest.fn().mockReturnValue(rawQb()),
    } as any;

    reportService = new ReportService(
      saleRepo as any,
      saleItemRepo as any,
      materialRepo as any,
      stockLogRepo as any,
      receivableRepo as any,
      transactionRepo as any,
    );

    exportService = new ExportService(reportService as any);

    jest.clearAllMocks();
  });

  describe('Report APIs return correct format', () => {
    it('should get sales-detail with paginated format', async () => {
      const rows = [{
        saleNo: 'SL202605260001',
        createdAt: new Date(),
        customerName: 'Test Customer',
        materialCode: 'GOLD-001',
        materialName: 'Gold Ring',
        categoryName: 'Gold',
        quantity: 1,
        unitPrice: '5000',
        discount: '0',
        actualPrice: '5000',
        totalAmount: '5000',
        paymentStatus: 'paid',
        salesPerson: 'Sales Person',
      }];
      const qb = mockRawQb(rows, 1);
      saleRepo.createQueryBuilder.mockReturnValue(qb);

      const result = await reportService.getSalesDetail({
        page: 1, pageSize: 10, startDate: new Date('2026-01-01'), endDate: new Date('2026-12-31'),
      } as any);

      expect(result.items).toHaveLength(1);
      expect(result.total).toBe(1);
      expect(result.page).toBe(1);
      expect(result.pageSize).toBe(10);
      expect(result.items[0].unitPrice).toBe(5000);
      expect(result.items[0].actualPrice).toBe(5000);
      expect(result.items[0].totalAmount).toBe(5000);
      expect(qb.where).toHaveBeenCalled();
    });

    it('should get monthly-sales with year-over-year data', async () => {
      const rows = [
        { year: 2026, month: 1, totalAmount: '50000', orderCount: 10, '同比': 15.5 },
        { year: 2026, month: 2, totalAmount: '60000', orderCount: 12, '同比': 20.0 },
      ];
      (saleRepo.query as jest.Mock).mockResolvedValue(rows);

      const result = await reportService.getMonthlySales({ year: 2026 } as any);

      expect(result).toHaveLength(2);
      expect(result[0].year).toBe(2026);
      expect(result[0].month).toBe(1);
      expect(result[0].totalAmount).toBe(50000);
      expect(result[0].orderCount).toBe(10);
      expect(result[0]['同比']).toBe(15.5);
    });

    it('should get sales-category with percentage', async () => {
      const rows = [
        { categoryName: 'Gold', totalAmount: '80000', orderCount: 15 },
        { categoryName: 'Silver', totalAmount: '20000', orderCount: 5 },
      ];
      const qb = mockRawQb(rows);
      saleItemRepo.createQueryBuilder.mockReturnValue(qb);

      const result = await reportService.getSalesCategory({} as any);

      expect(result).toHaveLength(2);
      expect(result[0].categoryName).toBe('Gold');
      expect(result[0].totalAmount).toBe(80000);
      expect(result[0].percentage).toBe(80);
      expect(result[0].orderCount).toBe(15);
    });

    it('should get inventory-detail with filters', async () => {
      const rows = [{
        materialCode: 'GOLD-RING-001',
        barcode: 'BARCODE-001',
        name: 'Gold Ring',
        categoryName: 'Gold',
        styleName: 'Classic',
        warehouseName: 'Main WH',
        status: 'in_stock',
        costPrice: '3000',
        salePrice: '5000',
        weight: '10.5',
        material: 'Gold',
        color: 'Yellow',
        clarity: 'VS1',
        certNo: 'CERT-001',
        location: 'A-01',
        quantity: 1,
        tagPrice: '8000',
        createdAt: new Date(),
      }];
      const qb = mockRawQb(rows, 1);
      materialRepo.createQueryBuilder.mockReturnValue(qb);

      const result = await reportService.getInventoryDetail({
        page: 1, pageSize: 10, categoryId: 'cate-1', warehouseId: 'wh-1',
      } as any);

      expect(result.items).toHaveLength(1);
      expect(result.items[0].costPrice).toBe(3000);
      expect(result.items[0].salePrice).toBe(5000);
      expect(result.items[0].materialCode).toBe('GOLD-RING-001');
    });

    it('should get stock-summary grouped by category and warehouse', async () => {
      const rows = [
        { categoryName: 'Gold', warehouseName: 'Main WH', totalCount: 50, totalCost: '150000', totalValue: '250000' },
        { categoryName: 'Silver', warehouseName: 'Main WH', totalCount: 30, totalCost: '30000', totalValue: '45000' },
      ];
      const qb = mockRawQb(rows);
      materialRepo.createQueryBuilder.mockReturnValue(qb);

      const result = await reportService.getStockSummary();

      expect(result).toHaveLength(2);
      expect(result[0].categoryName).toBe('Gold');
      expect(result[0].totalCount).toBe(50);
      expect(result[0].totalCost).toBe(150000);
      expect(result[0].totalValue).toBe(250000);
    });

    it('should get flow-records with pagination', async () => {
      const rows = [{
        createdAt: new Date(),
        materialName: 'Gold Ring',
        barcode: 'BARCODE-001',
        type: 'sale_out',
        quantity: '-1',
        referenceNo: 'SL202605260001',
        operator: 'admin',
        remark: 'Sale out',
      }];
      const qb = mockRawQb(rows, 1);
      stockLogRepo.createQueryBuilder.mockReturnValue(qb);

      const result = await reportService.getFlowRecords({
        page: 1, pageSize: 10, startDate: new Date('2026-01-01'),
      } as any);

      expect(result.items).toHaveLength(1);
      expect(result.items[0].quantity).toBe(-1);
      expect(result.items[0].type).toBe('sale_out');
    });

    it('should get receivables-analysis with overdue buckets', async () => {
      const rows = [{
        customerName: 'Test Customer',
        totalReceivable: '50000',
        within30Days: '20000',
        within60Days: '10000',
        over60Days: '5000',
        overdueAmount: '15000',
        totalReceived: '35000',
      }];
      (receivableRepo.query as jest.Mock).mockResolvedValue(rows);

      const result = await reportService.getReceivablesAnalysis();

      expect(result).toHaveLength(1);
      expect(result[0].customerName).toBe('Test Customer');
      expect(result[0].totalReceivable).toBe(50000);
      expect(result[0].within30Days).toBe(20000);
      expect(result[0].overdueAmount).toBe(15000);
    });

    it('should get cash-flow with daily aggregation', async () => {
      const rows = [
        { date: new Date('2026-05-26'), incomeAmount: '10000', expenseAmount: '3000', incomeCount: 2, expenseCount: 1 },
        { date: new Date('2026-05-25'), incomeAmount: '5000', expenseAmount: '0', incomeCount: 1, expenseCount: 0 },
      ];
      (transactionRepo.query as jest.Mock).mockResolvedValue(rows);

      const result = await reportService.getCashFlow({ startDate: new Date('2026-05-01') } as any);

      expect(result).toHaveLength(2);
      expect(result[0].incomeAmount).toBe(10000);
      expect(result[0].expenseAmount).toBe(3000);
      expect(result[0].netAmount).toBe(7000);
      expect(result[1].netAmount).toBe(5000);
    });
  });

  describe('Excel Export', () => {
    it('should export sales-detail as readable stream with filename', async () => {
      const rows = [{
        saleNo: 'SL001', createdAt: new Date(), customerName: 'C1',
        materialCode: 'M1', materialName: 'Gold', categoryName: 'Gold',
        quantity: 1, unitPrice: 5000, discount: 0, actualPrice: 5000,
        totalAmount: 5000, paymentStatus: 'paid', salesPerson: 'Admin',
      }];
      const qb = mockRawQb(rows, 1);
      saleRepo.createQueryBuilder.mockReturnValue(qb);

      const { stream, filename } = await exportService.export('sales-detail', {
        format: 'excel', startDate: '2026-01-01', endDate: '2026-12-31',
      } as any);

      expect(stream).toBeDefined();
      expect(stream.readable).toBe(true);
      expect(filename).toMatch(/^sales-detail_\d+\.xlsx$/);
    });

    it('should export monthly-sales as xlsx', async () => {
      (saleRepo.query as jest.Mock).mockResolvedValue([
        { year: 2026, month: 1, totalAmount: '50000', orderCount: 10, '同比': 0 },
      ]);

      const { stream, filename } = await exportService.export('monthly-sales', {
        format: 'excel', year: '2026',
      } as any);

      expect(stream.readable).toBe(true);
      expect(filename).toMatch(/\.xlsx$/);
    });

    it('should export stock-summary', async () => {
      const rows = [{ categoryName: 'Gold', warehouseName: 'Main', totalCount: 10, totalCost: '50000', totalValue: '80000' }];
      const qb = mockRawQb(rows);
      materialRepo.createQueryBuilder.mockReturnValue(qb);

      const { stream, filename } = await exportService.export('stock-summary', { format: 'excel' } as any);

      expect(stream.readable).toBe(true);
      expect(filename).toMatch(/\.xlsx$/);
    });

    it('should export cash-flow', async () => {
      (transactionRepo.query as jest.Mock).mockResolvedValue([
        { date: new Date('2026-05-26'), incomeAmount: '10000', expenseAmount: '3000', incomeCount: 2, expenseCount: 1 },
      ]);

      const { stream } = await exportService.export('cash-flow', { format: 'excel' } as any);

      expect(stream.readable).toBe(true);
    });
  });
});
