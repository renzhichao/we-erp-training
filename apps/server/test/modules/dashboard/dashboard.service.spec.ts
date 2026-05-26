import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { PurchaseDashboardService } from '@/modules/dashboard/purchase.service';
import { InventoryDashboardService } from '@/modules/dashboard/inventory.service';
import { FinanceDashboardService } from '@/modules/dashboard/finance.service';
import { PurchaseOrderEntity } from '@/modules/purchase/purchase-order/entities/purchase-order.entity';
import { VendorEntity } from '@/modules/base/vendor/entities/vendor.entity';
import { CategoryEntity } from '@/modules/base/category/entities/category.entity';
import { MaterialEntity, StockLogEntity } from '@/modules/inventory/material/entities/material.entity';
import { WarehouseEntity } from '@/modules/base/warehouse/entities/warehouse.entity';
import { SalePaymentEntity } from '@/modules/sale/entities/sale-payment.entity';
import { ReceivableEntity } from '@/modules/finance/receivable/entities/receivable.entity';
import { PayableEntity } from '@/modules/finance/payable/entities/payable.entity';
import { ChargeEntity } from '@/modules/finance/charge/entities/charge.entity';
import { TransactionEntity } from '@/modules/finance/transaction/entities/transaction.entity';

describe('PurchaseDashboardService', () => {
  let service: PurchaseDashboardService;
  let purchaseOrderRepo: Repository<PurchaseOrderEntity>;

  const mockPurchaseOrderRepo = {
    createQueryBuilder: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PurchaseDashboardService,
        {
          provide: getRepositoryToken(PurchaseOrderEntity),
          useValue: mockPurchaseOrderRepo,
        },
        {
          provide: getRepositoryToken(VendorEntity),
          useValue: { findBy: jest.fn() },
        },
        {
          provide: getRepositoryToken(CategoryEntity),
          useValue: { find: jest.fn() },
        },
      ],
    }).compile();

    service = module.get<PurchaseDashboardService>(PurchaseDashboardService);
    purchaseOrderRepo = module.get<Repository<PurchaseOrderEntity>>(getRepositoryToken(PurchaseOrderEntity));
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('getPurchaseKPI', () => {
    it('should return KPI metrics', async () => {
      const mockQueryBuilder = {
        select: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        getRawOne: jest.fn(),
      };

      mockPurchaseOrderRepo.createQueryBuilder.mockReturnValue(mockQueryBuilder);
      mockQueryBuilder.getRawOne
        .mockResolvedValueOnce({ total: 10000 })
        .mockResolvedValueOnce({ total: 5 })
        .mockResolvedValueOnce({ avg: 2000 });

      const startDate = new Date('2024-01-01');
      const endDate = new Date('2024-01-31');

      const result = await service.getPurchaseKPI(startDate, endDate);

      expect(result).toEqual({
        totalAmount: 10000,
        orderCount: 5,
        avgAmount: 2000,
      });
    });
  });

  describe('getMonthlyTrend', () => {
    it('should return monthly trend data', async () => {
      const mockQueryBuilder = {
        select: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        groupBy: jest.fn().mockReturnThis(),
        orderBy: jest.fn().mockReturnThis(),
        getRawMany: jest.fn(),
      };

      mockPurchaseOrderRepo.createQueryBuilder.mockReturnValue(mockQueryBuilder);
      mockQueryBuilder.getRawMany.mockResolvedValue([
        { month: 1, count: 10, amount: 50000 },
        { month: 2, count: 15, amount: 75000 },
      ]);

      const result = await service.getMonthlyTrend(2024);

      expect(Array.isArray(result)).toBe(true);
      expect(result.length).toBe(12);
      expect(result[0]).toHaveProperty('month');
      expect(result[0]).toHaveProperty('count');
      expect(result[0]).toHaveProperty('amount');
    });
  });
});

describe('InventoryDashboardService', () => {
  let service: InventoryDashboardService;
  let materialRepo: Repository<MaterialEntity>;
  let stockLogRepo: Repository<StockLogEntity>;

  const mockMaterialRepo = {
    count: jest.fn(),
    createQueryBuilder: jest.fn(),
    find: jest.fn(),
  };

  const mockStockLogRepo = {
    createQueryBuilder: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        InventoryDashboardService,
        {
          provide: getRepositoryToken(MaterialEntity),
          useValue: mockMaterialRepo,
        },
        {
          provide: getRepositoryToken(StockLogEntity),
          useValue: mockStockLogRepo,
        },
        {
          provide: getRepositoryToken(CategoryEntity),
          useValue: { find: jest.fn() },
        },
        {
          provide: getRepositoryToken(WarehouseEntity),
          useValue: { find: jest.fn() },
        },
      ],
    }).compile();

    service = module.get<InventoryDashboardService>(InventoryDashboardService);
    materialRepo = module.get<Repository<MaterialEntity>>(getRepositoryToken(MaterialEntity));
    stockLogRepo = module.get<Repository<StockLogEntity>>(getRepositoryToken(StockLogEntity));
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('getInventoryKPI', () => {
    it('should return inventory KPI', async () => {
      const mockQueryBuilder = {
        select: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        getRawOne: jest.fn(),
      };

      mockMaterialRepo.count.mockResolvedValue(100);
      mockMaterialRepo.createQueryBuilder.mockReturnValue(mockQueryBuilder);
      mockQueryBuilder.getRawOne
        .mockResolvedValueOnce({ total: 500000 })
        .mockResolvedValueOnce({ total: 1000 });

      const result = await service.getInventoryKPI();

      expect(result).toEqual({
        totalCount: 100,
        totalValue: 500000,
        totalWeight: 1000,
        lowStockCount: 0,
      });
    });
  });

  describe('getStockAgeDistribution', () => {
    it('should return stock age distribution', async () => {
      mockMaterialRepo.count.mockResolvedValue(10);

      const result = await service.getStockAgeDistribution();

      expect(Array.isArray(result)).toBe(true);
      expect(result.length).toBe(5);
      result.forEach(item => {
        expect(item).toHaveProperty('range');
        expect(item).toHaveProperty('count');
        expect(item).toHaveProperty('value');
      });
    });
  });

  describe('getTurnoverTrend', () => {
    it('should return turnover trend', async () => {
      const mockQueryBuilder = {
        select: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        groupBy: jest.fn().mockReturnThis(),
        orderBy: jest.fn().mockReturnThis(),
        getRawMany: jest.fn(),
      };

      mockStockLogRepo.createQueryBuilder.mockReturnValue(mockQueryBuilder);
      mockQueryBuilder.getRawMany.mockResolvedValue([
        { year: 2024, month: 1, count: 100, turnover: 500 },
        { year: 2024, month: 2, count: 120, turnover: 600 },
      ]);

      const result = await service.getTurnoverTrend(12);

      expect(Array.isArray(result)).toBe(true);
      expect(result.length).toBe(12);
    });
  });
});

describe('FinanceDashboardService', () => {
  let service: FinanceDashboardService;

  const mockSalePaymentRepo = {
    createQueryBuilder: jest.fn(),
  };
  const mockReceivableRepo = {
    createQueryBuilder: jest.fn(),
    find: jest.fn(),
  };
  const mockPayableRepo = {
    createQueryBuilder: jest.fn(),
    find: jest.fn(),
  };
  const mockTransactionRepo = {
    createQueryBuilder: jest.fn(),
  };
  const mockChargeRepo = {
    createQueryBuilder: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        FinanceDashboardService,
        {
          provide: getRepositoryToken(SalePaymentEntity),
          useValue: mockSalePaymentRepo,
        },
        {
          provide: getRepositoryToken(ReceivableEntity),
          useValue: mockReceivableRepo,
        },
        {
          provide: getRepositoryToken(PayableEntity),
          useValue: mockPayableRepo,
        },
        {
          provide: getRepositoryToken(TransactionEntity),
          useValue: mockTransactionRepo,
        },
        {
          provide: getRepositoryToken(ChargeEntity),
          useValue: mockChargeRepo,
        },
      ],
    }).compile();

    service = module.get<FinanceDashboardService>(FinanceDashboardService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('getFinanceKPI', () => {
    it('should return finance KPI', async () => {
      const mockQueryBuilder = {
        select: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        getRawOne: jest.fn(),
      };

      mockReceivableRepo.createQueryBuilder.mockReturnValue(mockQueryBuilder);
      mockPayableRepo.createQueryBuilder.mockReturnValue(mockQueryBuilder);
      mockSalePaymentRepo.createQueryBuilder.mockReturnValue(mockQueryBuilder);
      mockChargeRepo.createQueryBuilder.mockReturnValue(mockQueryBuilder);
      mockTransactionRepo.createQueryBuilder.mockReturnValue(mockQueryBuilder);

      mockQueryBuilder.getRawOne
        .mockResolvedValueOnce({ total: 50000 })
        .mockResolvedValueOnce({ total: 30000 })
        .mockResolvedValueOnce({ total: 80000 })
        .mockResolvedValueOnce({ total: 20000 })
        .mockResolvedValueOnce({ total: 60000 });

      const startDate = new Date('2024-01-01');
      const endDate = new Date('2024-01-31');

      const result = await service.getFinanceKPI(startDate, endDate);

      expect(result).toEqual({
        totalReceivable: 50000,
        totalPayable: 30000,
        totalIncome: 80000,
        totalExpense: 20000,
        netCashFlow: 60000,
      });
    });
  });

  describe('getCashFlowTrend', () => {
    it('should return cash flow trend', async () => {
      const mockQueryBuilder = {
        select: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        groupBy: jest.fn().mockReturnThis(),
        orderBy: jest.fn().mockReturnThis(),
        getRawMany: jest.fn(),
      };

      mockSalePaymentRepo.createQueryBuilder.mockReturnValue(mockQueryBuilder);
      mockChargeRepo.createQueryBuilder.mockReturnValue(mockQueryBuilder);

      mockQueryBuilder.getRawMany
        .mockResolvedValueOnce([
          { year: 2024, month: 1, amount: 50000 },
        ])
        .mockResolvedValueOnce([
          { year: 2024, month: 1, amount: 20000 },
        ]);

      const result = await service.getCashFlowTrend(12);

      expect(Array.isArray(result)).toBe(true);
      expect(result.length).toBe(12);
      expect(result[0]).toHaveProperty('income');
      expect(result[0]).toHaveProperty('expense');
      expect(result[0]).toHaveProperty('net');
    });
  });

  describe('getReceivableAging', () => {
    it('should return receivable aging distribution', async () => {
      const mockQueryBuilder = {
        select: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        getRawOne: jest.fn(),
        getCount: jest.fn(),
      };

      mockReceivableRepo.createQueryBuilder.mockReturnValue(mockQueryBuilder);
      mockQueryBuilder.getCount.mockResolvedValue(10);
      mockQueryBuilder.getRawOne.mockResolvedValue({ total: 50000 });

      const result = await service.getReceivableAging();

      expect(Array.isArray(result)).toBe(true);
      expect(result.length).toBe(5);
      result.forEach(item => {
        expect(item).toHaveProperty('range');
        expect(item).toHaveProperty('count');
        expect(item).toHaveProperty('amount');
      });
    });
  });

  describe('getPaymentMethodDistribution', () => {
    it('should return payment method distribution', async () => {
      const mockQueryBuilder = {
        select: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        groupBy: jest.fn().mockReturnThis(),
        orderBy: jest.fn().mockReturnThis(),
        getRawMany: jest.fn(),
      };

      mockSalePaymentRepo.createQueryBuilder.mockReturnValue(mockQueryBuilder);
      mockQueryBuilder.getRawMany.mockResolvedValue([
        { method: 'cash', count: 10, amount: 20000 },
        { method: 'wechat', count: 20, amount: 50000 },
      ]);

      const startDate = new Date('2024-01-01');
      const endDate = new Date('2024-01-31');

      const result = await service.getPaymentMethodDistribution(startDate, endDate);

      expect(Array.isArray(result)).toBe(true);
      expect(result.length).toBe(2);
      expect(result[0]).toHaveProperty('method');
      expect(result[0]).toHaveProperty('count');
      expect(result[0]).toHaveProperty('amount');
    });
  });
});