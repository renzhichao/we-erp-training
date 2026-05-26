import { Repository } from 'typeorm';
import { ReportService } from '@/modules/report/report.service';
import { SaleEntity } from '@/modules/sale/entities/sale.entity';
import { SaleItemEntity } from '@/modules/sale/entities/sale-item.entity';
import { MaterialEntity, StockLogEntity } from '@/modules/inventory/material/entities/material.entity';
import { ReceivableEntity } from '@/modules/finance/receivable/entities/receivable.entity';
import { TransactionEntity } from '@/modules/finance/transaction/entities/transaction.entity';

describe('ReportService', () => {
  let service: ReportService;
  let saleRepo: jest.Mocked<Repository<SaleEntity>>;
  let saleItemRepo: jest.Mocked<Repository<SaleItemEntity>>;
  let materialRepo: jest.Mocked<Repository<MaterialEntity>>;
  let stockLogRepo: jest.Mocked<Repository<StockLogEntity>>;
  let receivableRepo: jest.Mocked<Repository<ReceivableEntity>>;
  let transactionRepo: jest.Mocked<Repository<TransactionEntity>>;

  beforeEach(() => {
    saleRepo = {
      createQueryBuilder: jest.fn(),
      query: jest.fn(),
    } as any;

    saleItemRepo = {
      createQueryBuilder: jest.fn(),
    } as any;

    materialRepo = {
      createQueryBuilder: jest.fn(),
    } as any;

    stockLogRepo = {
      createQueryBuilder: jest.fn(),
    } as any;

    receivableRepo = {
      query: jest.fn(),
    } as any;

    transactionRepo = {
      query: jest.fn(),
    } as any;

    service = new ReportService(
      saleRepo as any,
      saleItemRepo as any,
      materialRepo as any,
      stockLogRepo as any,
      receivableRepo as any,
      transactionRepo as any,
    );

    jest.clearAllMocks();
  });

  describe('getMonthlySales', () => {
    it('should calculate YoY comparison correctly when previous year has data', async () => {
      const rawResult = [
        { year: 2026, month: 1, totalAmount: '20000', orderCount: 10, '同比': '100.00' },
        { year: 2026, month: 2, totalAmount: '15000', orderCount: 8, '同比': '50.00' },
        { year: 2026, month: 3, totalAmount: '30000', orderCount: 15, '同比': '-25.00' },
      ];
      saleRepo.query.mockResolvedValue(rawResult);

      const result = await service.getMonthlySales({ year: 2026 });

      expect(saleRepo.query).toHaveBeenCalledWith(
        expect.stringContaining('EXTRACT(YEAR FROM s.created_at)'),
        [2026],
      );
      expect(result).toHaveLength(3);
      expect(result[0].year).toBe(2026);
      expect(result[0].month).toBe(1);
      expect(result[0].totalAmount).toBe(20000);
      expect(result[0].orderCount).toBe(10);
      expect(result[0]['同比']).toBe(100);
    });

    it('should return zero YoY when previous year has no data', async () => {
      const rawResult = [
        { year: 2026, month: 1, totalAmount: '10000', orderCount: 5, '同比': '0' },
      ];
      saleRepo.query.mockResolvedValue(rawResult);

      const result = await service.getMonthlySales({ year: 2026 });

      expect(result[0]['同比']).toBe(0);
    });

    it('should default to current year when no year provided', async () => {
      saleRepo.query.mockResolvedValue([]);

      await service.getMonthlySales({});

      expect(saleRepo.query).toHaveBeenCalledWith(
        expect.any(String),
        [new Date().getFullYear()],
      );
    });

    it('should convert string amounts to numbers', async () => {
      const rawResult = [
        { year: 2026, month: 5, totalAmount: '25000.50', orderCount: 12, '同比': '0' },
      ];
      saleRepo.query.mockResolvedValue(rawResult);

      const result = await service.getMonthlySales({ year: 2026 });

      expect(typeof result[0].totalAmount).toBe('number');
      expect(result[0].totalAmount).toBe(25000.5);
    });
  });

  describe('getReceivablesAnalysis', () => {
    it('should return aging segments with correct structure', async () => {
      const rawResult = [
        {
          customerName: '客户A',
          totalReceivable: '100000',
          within30Days: '30000',
          within60Days: '20000',
          over60Days: '10000',
          overdueAmount: '30000',
          totalReceived: '40000',
        },
        {
          customerName: '客户B',
          totalReceivable: '50000',
          within30Days: '10000',
          within60Days: '5000',
          over60Days: '5000',
          overdueAmount: '10000',
          totalReceived: '30000',
        },
      ];
      receivableRepo.query.mockResolvedValue(rawResult);

      const result = await service.getReceivablesAnalysis();

      expect(receivableRepo.query).toHaveBeenCalledWith(expect.stringContaining('receivables'));
      expect(result).toHaveLength(2);
      expect(result[0].customerName).toBe('客户A');
      expect(result[0].totalReceivable).toBe(100000);
      expect(result[0].within30Days).toBe(30000);
      expect(result[0].within60Days).toBe(20000);
      expect(result[0].over60Days).toBe(10000);
      expect(result[0].overdueAmount).toBe(30000);
      expect(result[0].totalReceived).toBe(40000);
    });

    it('should return empty array when no receivables', async () => {
      receivableRepo.query.mockResolvedValue([]);

      const result = await service.getReceivablesAnalysis();

      expect(result).toEqual([]);
    });
  });

  describe('getCashFlow', () => {
    it('should summarize income and expense correctly', async () => {
      const rawResult = [
        {
          date: '2026-05-01',
          incomeAmount: '50000',
          expenseAmount: '30000',
          incomeCount: 5,
          expenseCount: 3,
        },
        {
          date: '2026-05-02',
          incomeAmount: '20000',
          expenseAmount: '10000',
          incomeCount: 2,
          expenseCount: 1,
        },
      ];
      transactionRepo.query.mockResolvedValue(rawResult);

      const result = await service.getCashFlow({
        startDate: new Date('2026-05-01'),
        endDate: new Date('2026-05-31'),
      });

      expect(result).toHaveLength(2);
      expect(result[0].date).toBe('2026-05-01');
      expect(result[0].incomeAmount).toBe(50000);
      expect(result[0].expenseAmount).toBe(30000);
      expect(result[0].netAmount).toBe(20000);
      expect(result[0].incomeCount).toBe(5);
      expect(result[0].expenseCount).toBe(3);
    });

    it('should apply date filters', async () => {
      transactionRepo.query.mockResolvedValue([]);
      const startDate = new Date('2026-01-01');
      const endDate = new Date('2026-06-30');

      await service.getCashFlow({ startDate, endDate });

      expect(transactionRepo.query).toHaveBeenCalledWith(
        expect.stringContaining('$1'),
        [startDate, endDate],
      );
    });

    it('should handle empty result', async () => {
      transactionRepo.query.mockResolvedValue([]);

      const result = await service.getCashFlow({});

      expect(result).toEqual([]);
    });

    it('should compute netAmount as income - expense', async () => {
      const rawResult = [
        {
          date: '2026-05-15',
          incomeAmount: '10000',
          expenseAmount: '15000',
          incomeCount: 2,
          expenseCount: 3,
        },
      ];
      transactionRepo.query.mockResolvedValue(rawResult);

      const result = await service.getCashFlow({} as any);

      expect(result[0].netAmount).toBe(-5000);
    });
  });

  describe('getSalesCategory', () => {
    let mockQb: any;

    beforeEach(() => {
      mockQb = {
        leftJoin: jest.fn().mockReturnThis(),
        select: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        groupBy: jest.fn().mockReturnThis(),
        orderBy: jest.fn().mockReturnThis(),
        getRawMany: jest.fn(),
      };
      saleItemRepo.createQueryBuilder.mockReturnValue(mockQb);
    });

    it('should aggregate sales by category with percentage', async () => {
      mockQb.getRawMany.mockResolvedValue([
        { categoryName: '黄金', totalAmount: '50000', orderCount: 10 },
        { categoryName: '钻石', totalAmount: '30000', orderCount: 5 },
        { categoryName: '翡翠', totalAmount: '20000', orderCount: 3 },
      ]);

      const result = await service.getSalesCategory({});

      expect(result).toHaveLength(3);
      expect(result[0].categoryName).toBe('黄金');
      expect(result[0].totalAmount).toBe(50000);
      expect(result[0].percentage).toBe(50);
      expect(result[0].orderCount).toBe(10);
    });

    it('should handle empty result', async () => {
      mockQb.getRawMany.mockResolvedValue([]);

      const result = await service.getSalesCategory({});

      expect(result).toEqual([]);
    });

    it('should handle startDate and endDate filters', async () => {
      mockQb.getRawMany.mockResolvedValue([]);
      const startDate = new Date('2026-01-01');
      const endDate = new Date('2026-06-30');

      await service.getSalesCategory({ startDate, endDate });

      expect(mockQb.andWhere).toHaveBeenCalledWith('s.createdAt >= :startDate', { startDate });
      expect(mockQb.andWhere).toHaveBeenCalledWith('s.createdAt <= :endDate', { endDate });
    });

    it('should filter confirmed sales only', async () => {
      mockQb.getRawMany.mockResolvedValue([{ categoryName: '黄金', totalAmount: '10000', orderCount: 2 }]);

      await service.getSalesCategory({});

      expect(mockQb.andWhere).toHaveBeenCalledWith('s.status = :status', { status: 'confirmed' });
    });
  });

  describe('getSalesDetail', () => {
    let mockQb: any;

    beforeEach(() => {
      mockQb = {
        leftJoin: jest.fn().mockReturnThis(),
        select: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        orderBy: jest.fn().mockReturnThis(),
        skip: jest.fn().mockReturnThis(),
        take: jest.fn().mockReturnThis(),
        getCount: jest.fn(),
        getRawMany: jest.fn(),
      };
      saleRepo.createQueryBuilder.mockReturnValue(mockQb);
    });

    it('should return paginated sales detail', async () => {
      const rawRows = [
        {
          saleNo: 'SO001',
          createdAt: new Date('2026-05-01'),
          customerName: '客户A',
          materialCode: 'J001',
          materialName: '黄金项链',
          categoryName: '黄金',
          quantity: 1,
          unitPrice: '5000',
          discount: '500',
          actualPrice: '4500',
          totalAmount: '4500',
          paymentStatus: 'paid',
          salesPerson: '张三',
        },
      ];
      mockQb.getCount.mockResolvedValue(1);
      mockQb.getRawMany.mockResolvedValue(rawRows);

      const result = await service.getSalesDetail({ page: 1, pageSize: 10 } as any);

      expect(result.items).toHaveLength(1);
      expect(result.total).toBe(1);
      expect(typeof result.items[0].unitPrice).toBe('number');
      expect(result.items[0].saleNo).toBe('SO001');
    });

    it('should apply vendorId filter', async () => {
      mockQb.getCount.mockResolvedValue(0);
      mockQb.getRawMany.mockResolvedValue([]);

      await service.getSalesDetail({ vendorId: 'vendor-1' } as any);

      expect(mockQb.andWhere).toHaveBeenCalledWith('s.customerId = :vendorId', { vendorId: 'vendor-1' });
    });
  });

  describe('getInventoryDetail', () => {
    let mockQb: any;

    beforeEach(() => {
      mockQb = {
        leftJoin: jest.fn().mockReturnThis(),
        select: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        orderBy: jest.fn().mockReturnThis(),
        skip: jest.fn().mockReturnThis(),
        take: jest.fn().mockReturnThis(),
        getCount: jest.fn(),
        getRawMany: jest.fn(),
      };
      materialRepo.createQueryBuilder.mockReturnValue(mockQb);
    });

    it('should return paginated inventory detail', async () => {
      const rawRows = [
        {
          materialCode: 'J001',
          barcode: 'BRC001',
          name: '黄金项链',
          categoryName: '黄金',
          styleName: '经典款',
          warehouseName: '主仓库',
          status: 'in_stock',
          costPrice: '3000',
          salePrice: '5000',
          weight: '15.5',
          material: '足金',
          color: null,
          clarity: null,
          certNo: 'CERT001',
          location: 'A1',
          quantity: 10,
          tagPrice: '6000',
          createdAt: new Date('2026-01-01'),
        },
      ];
      mockQb.getCount.mockResolvedValue(1);
      mockQb.getRawMany.mockResolvedValue(rawRows);

      const result = await service.getInventoryDetail({ page: 1, pageSize: 10 } as any);

      expect(result.items).toHaveLength(1);
      expect(result.items[0].costPrice).toBe(3000);
      expect(result.items[0].salePrice).toBe(5000);
      expect(result.items[0].weight).toBe(15.5);
    });

    it('should apply categoryId and warehouseId filters', async () => {
      mockQb.getCount.mockResolvedValue(0);
      mockQb.getRawMany.mockResolvedValue([]);

      await service.getInventoryDetail({ categoryId: 'cate-1', warehouseId: 'wh-1' } as any);

      expect(mockQb.andWhere).toHaveBeenCalledWith(
        '(m.bigCateId = :categoryId OR m.smallCateId = :categoryId)',
        { categoryId: 'cate-1' },
      );
      expect(mockQb.andWhere).toHaveBeenCalledWith('m.warehouseId = :warehouseId', { warehouseId: 'wh-1' });
    });
  });

  describe('getStockSummary', () => {
    let mockQb: any;

    beforeEach(() => {
      mockQb = {
        leftJoin: jest.fn().mockReturnThis(),
        select: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        groupBy: jest.fn().mockReturnThis(),
        addGroupBy: jest.fn().mockReturnThis(),
        orderBy: jest.fn().mockReturnThis(),
        getRawMany: jest.fn(),
      };
      materialRepo.createQueryBuilder.mockReturnValue(mockQb);
    });

    it('should return stock summary grouped by category and warehouse', async () => {
      mockQb.getRawMany.mockResolvedValue([
        { categoryName: '黄金', warehouseName: '主仓库', totalCount: 10, totalCost: '50000', totalValue: '80000' },
        { categoryName: '钻石', warehouseName: '主仓库', totalCount: 5, totalCost: '100000', totalValue: '150000' },
      ]);

      const result = await service.getStockSummary();

      expect(result).toHaveLength(2);
      expect(result[0].categoryName).toBe('黄金');
      expect(result[0].totalCount).toBe(10);
      expect(result[0].totalCost).toBe(50000);
      expect(result[0].totalValue).toBe(80000);
    });
  });

  describe('getFlowRecords', () => {
    let mockQb: any;

    beforeEach(() => {
      mockQb = {
        leftJoin: jest.fn().mockReturnThis(),
        select: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        orderBy: jest.fn().mockReturnThis(),
        skip: jest.fn().mockReturnThis(),
        take: jest.fn().mockReturnThis(),
        getCount: jest.fn(),
        getRawMany: jest.fn(),
      };
      stockLogRepo.createQueryBuilder.mockReturnValue(mockQb);
    });

    it('should return paginated flow records', async () => {
      const rawRows = [
        {
          createdAt: new Date('2026-05-01'),
          materialName: '黄金项链',
          barcode: 'BRC001',
          type: 'stock_adjust',
          quantity: '5',
          referenceNo: '备注',
          operator: 'admin',
          remark: '入库',
        },
      ];
      mockQb.getCount.mockResolvedValue(1);
      mockQb.getRawMany.mockResolvedValue(rawRows);

      const result = await service.getFlowRecords({ page: 1, pageSize: 10 } as any);

      expect(result.items).toHaveLength(1);
      expect(result.items[0].quantity).toBe(5);
    });

    it('should apply date filters', async () => {
      mockQb.getCount.mockResolvedValue(0);
      mockQb.getRawMany.mockResolvedValue([]);

      await service.getFlowRecords({ startDate: new Date('2026-01-01'), endDate: new Date('2026-06-30') } as any);

      expect(mockQb.andWhere).toHaveBeenCalledWith('sl.createdAt >= :startDate', { startDate: new Date('2026-01-01') });
      expect(mockQb.andWhere).toHaveBeenCalledWith('sl.createdAt <= :endDate', { endDate: new Date('2026-06-30') });
    });
  });
});
