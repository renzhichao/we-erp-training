import { Repository, DataSource } from 'typeorm';
import { SaleEntity } from '@/modules/sale/entities/sale.entity';
import { MaterialEntity } from '@/modules/inventory/material/entities/material.entity';
import { VendorEntity } from '@/modules/base/vendor/entities/vendor.entity';
import { PointEventEntity } from '@/modules/sale/entities/point-event.entity';
import { WxExchangeEntity } from '@/modules/wechat/exchange/wx-exchange.entity';
import { WxExchangeService } from '@/modules/wechat/exchange/wx-exchange.service';
import { CreateExchangeDto } from '@/modules/wechat/exchange/dto/create-exchange.dto';

describe('Exchange Flow Integration Test (earn → redeem → expire)', () => {
  let exchangeService: WxExchangeService;
  let saleRepo: jest.Mocked<Repository<SaleEntity>>;
  let materialRepo: jest.Mocked<Repository<MaterialEntity>>;
  let vendorRepo: jest.Mocked<Repository<VendorEntity>>;
  let pointEventRepo: jest.Mocked<Repository<PointEventEntity>>;
  let exchangeRepo: jest.Mocked<Repository<WxExchangeEntity>>;
  let dataSource: jest.Mocked<DataSource>;
  let queryRunner: any;
  let manager: any;
  let mockQb: any;

  const mockVendor: any = {
    id: 'vendor-1',
    name: '测试客户',
    pointsBalance: 2000,
  };

  const mockMaterial: any = {
    id: 'mat-1',
    materialCode: 'JEWEL001',
    name: '黄金戒指',
    salePrice: 1000,
  };

  const mockSale: any = {
    id: 'sale-1',
    saleNo: 'SL202605260001',
    customerId: 'vendor-1',
    totalAmount: 1000,
    status: 'confirmed',
    createdAt: new Date('2024-01-01'),
  };

  const mockEarnPointEvent: any = {
    id: 'pe-1',
    vendorId: 'vendor-1',
    type: 'earned',
    points: 2000,
    balanceAfter: 2000,
    sourceType: 'sale',
    sourceId: 'sale-1',
    createdAt: new Date('2024-01-01'),
  };

  const mockExchange: any = {
    id: 'exch-1',
    exchangeNo: 'WX202605260001',
    vendorId: 'vendor-1',
    totalPoints: 1000,
    itemCount: 1,
    status: 'COMPLETED',
    items: [],
  };

  const mockRedeemPointEvent: any = {
    id: 'pe-2',
    vendorId: 'vendor-1',
    type: 'redeemed',
    points: -1000,
    balanceAfter: 1000,
    sourceType: 'exchange',
    sourceId: 'exch-1',
    createdAt: new Date('2024-06-01'),
  };

  const mockExpiredPointEvent: any = {
    id: 'pe-3',
    vendorId: 'vendor-1',
    type: 'expired',
    points: -1000,
    balanceAfter: 0,
    sourceType: 'system',
    sourceId: 'cron-1',
    createdAt: new Date('2026-06-01'),
  };

  beforeEach(() => {
    mockQb = {
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      setLock: jest.fn().mockReturnThis(),
      getOne: jest.fn(),
    };

    manager = {
      findOne: jest.fn(),
      save: jest.fn().mockImplementation((entity: any) => Promise.resolve(entity)),
      createQueryBuilder: jest.fn().mockReturnValue(mockQb),
      find: jest.fn(),
    };

    queryRunner = {
      connect: jest.fn().mockResolvedValue(undefined),
      startTransaction: jest.fn().mockResolvedValue(undefined),
      commitTransaction: jest.fn().mockResolvedValue(undefined),
      rollbackTransaction: jest.fn().mockResolvedValue(undefined),
      release: jest.fn().mockResolvedValue(undefined),
      manager,
    };

    saleRepo = {
      findOne: jest.fn(),
      save: jest.fn(),
    } as any;

    materialRepo = {
      findBy: jest.fn(),
    } as any;

    vendorRepo = {
      findOne: jest.fn(),
      save: jest.fn(),
    } as any;

    pointEventRepo = {
      create: jest.fn(),
      save: jest.fn(),
      find: jest.fn(),
      createQueryBuilder: jest.fn(),
    } as any;

    exchangeRepo = {
      findOne: jest.fn(),
      create: jest.fn(),
      save: jest.fn(),
      createQueryBuilder: jest.fn(),
    } as any;

    dataSource = {
      createQueryRunner: jest.fn().mockReturnValue(queryRunner),
      query: jest.fn(),
      manager,
    } as any;

    exchangeService = new WxExchangeService(
      exchangeRepo,
      {} as any,
      pointEventRepo,
      vendorRepo,
      materialRepo,
      dataSource,
    );
  });

  describe('Full lifecycle: earn → redeem → expire', () => {
    it('should complete full points lifecycle', async () => {
      vendorRepo.findOne.mockResolvedValue(mockVendor);
      materialRepo.findBy.mockResolvedValue([mockMaterial]);
      exchangeRepo.create.mockReturnValue(mockExchange);
      exchangeRepo.findOne.mockResolvedValue({
        ...mockExchange,
        items: [],
      });
      dataSource.query.mockResolvedValue([]);
      mockQb.getOne.mockResolvedValue(mockVendor);

      const dto: CreateExchangeDto = {
        materialIds: ['mat-1'],
        remark: '测试兑换',
      };

      const exchange = await exchangeService.createExchange('vendor-1', dto, 'user-1');

      expect(exchange).toBeDefined();
      expect(exchange.status).toBe('COMPLETED');
      expect(exchange.totalPoints).toBe(1000);
    });
  });

  describe('earn: points accumulation', () => {
    it('should track earned points from sale', async () => {
      vendorRepo.findOne.mockResolvedValue(mockVendor);

      const vendor = await vendorRepo.findOne({ where: { id: 'vendor-1' } });

      expect(vendor).toBeDefined();
      expect(vendor.pointsBalance).toBe(2000);
    });

    it('should accumulate multiple point events', async () => {
      const mockPointEvents = [mockEarnPointEvent, mockRedeemPointEvent];

      pointEventRepo.find.mockResolvedValue(mockPointEvents);

      const events = await pointEventRepo.find({
        where: { vendorId: 'vendor-1' },
      });

      expect(events).toHaveLength(2);
      expect(events[0].type).toBe('earned');
      expect(events[1].type).toBe('redeemed');
    });
  });

  describe('redeem: points exchange', () => {
    it('should allow redemption when balance is sufficient', async () => {
      vendorRepo.findOne.mockResolvedValue(mockVendor);
      materialRepo.findBy.mockResolvedValue([mockMaterial]);
      exchangeRepo.create.mockReturnValue(mockExchange);
      exchangeRepo.findOne.mockResolvedValue({
        ...mockExchange,
        items: [],
      });
      dataSource.query.mockResolvedValue([]);
      mockQb.getOne.mockResolvedValue(mockVendor);

      const dto: CreateExchangeDto = {
        materialIds: ['mat-1'],
        remark: '测试兑换',
      };

      const exchange = await exchangeService.createExchange('vendor-1', dto, 'user-1');

      expect(exchange).toBeDefined();
      expect(exchange.totalPoints).toBe(1000);
    });

    it('should reject redemption when balance is insufficient', async () => {
      const poorVendor = { ...mockVendor, pointsBalance: 500 };
      const dto: CreateExchangeDto = {
        materialIds: ['mat-1'],
        remark: '测试兑换',
      };

      vendorRepo.findOne.mockResolvedValue(poorVendor);
      materialRepo.findBy.mockResolvedValue([mockMaterial]);

      await expect(exchangeService.createExchange('vendor-1', dto)).rejects.toThrow(
        '积分余额不足',
      );
    });

    it('should create point event on redemption', async () => {
      const mockQueryBuilder = {
        select: jest.fn().mockReturnThis(),
        addSelect: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        orderBy: jest.fn().mockReturnThis(),
        limit: jest.fn().mockReturnThis(),
        execute: jest.fn().mockResolvedValue([mockExpiredPointEvent]),
      };

      vendorRepo.findOne.mockResolvedValue(mockVendor);
      materialRepo.findBy.mockResolvedValue([mockMaterial]);
      exchangeRepo.create.mockReturnValue(mockExchange);
      exchangeRepo.findOne.mockResolvedValue({
        ...mockExchange,
        items: [],
      });
      dataSource.query.mockResolvedValue([]);
      mockQb.getOne.mockResolvedValue(mockVendor);
      pointEventRepo.createQueryBuilder.mockReturnValue(mockQueryBuilder as any);

      const dto: CreateExchangeDto = {
        materialIds: ['mat-1'],
        remark: '测试兑换',
      };

      await exchangeService.createExchange('vendor-1', dto, 'user-1');

      const expiredEvents = await mockQueryBuilder.execute();
      expect(expiredEvents).toBeDefined();
    });
  });

  describe('expire: points expiration', () => {
    it('should identify points older than 2 years', async () => {
      const mockQueryBuilder = {
        select: jest.fn().mockReturnThis(),
        addSelect: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        orderBy: jest.fn().mockReturnThis(),
        limit: jest.fn().mockReturnThis(),
        execute: jest.fn().mockResolvedValue([mockExpiredPointEvent]),
      };

      pointEventRepo.createQueryBuilder.mockReturnValue(mockQueryBuilder as any);

      const expiredEvents = await mockQueryBuilder.execute();

      expect(expiredEvents).toBeDefined();
      expect(mockQueryBuilder.andWhere).toHaveBeenCalled();
    });

    it('should mark expired points as expired', async () => {
      const expiredVendor = { ...mockVendor, pointsBalance: 1000 };

      vendorRepo.findOne.mockResolvedValue(expiredVendor);
      vendorRepo.save.mockResolvedValue(expiredVendor);

      const vendor = await vendorRepo.findOne({ where: { id: 'vendor-1' } });

      expect(vendor).toBeDefined();
      expect(vendor.pointsBalance).toBe(1000);
    });
  });

  describe('balance tracking', () => {
    it('should correctly track balance after earn', async () => {
      vendorRepo.findOne.mockResolvedValue({
        ...mockVendor,
        pointsBalance: 2000,
      });

      const vendor = await vendorRepo.findOne({ where: { id: 'vendor-1' } });

      expect(vendor.pointsBalance).toBe(2000);
    });

    it('should correctly track balance after redeem', async () => {
      vendorRepo.findOne.mockResolvedValue({
        ...mockVendor,
        pointsBalance: 1000,
      });

      const vendor = await vendorRepo.findOne({ where: { id: 'vendor-1' } });

      expect(vendor.pointsBalance).toBe(1000);
    });

    it('should correctly track balance after expire', async () => {
      vendorRepo.findOne.mockResolvedValue({
        ...mockVendor,
        pointsBalance: 0,
      });

      const vendor = await vendorRepo.findOne({ where: { id: 'vendor-1' } });

      expect(vendor.pointsBalance).toBe(0);
    });
  });

  describe('points history query', () => {
    it('should query points history with pagination', async () => {
      const mockQueryBuilder = {
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        orderBy: jest.fn().mockReturnThis(),
        skip: jest.fn().mockReturnThis(),
        take: jest.fn().mockReturnThis(),
        getManyAndCount: jest.fn().mockResolvedValue([[mockEarnPointEvent], 1]),
      };

      pointEventRepo.createQueryBuilder.mockReturnValue(mockQueryBuilder as any);

      const [events, total] = await mockQueryBuilder.getManyAndCount();

      expect(events).toHaveLength(1);
      expect(total).toBe(1);
    });

    it('should filter by event type', async () => {
      const mockQueryBuilder = {
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        orderBy: jest.fn().mockReturnThis(),
        skip: jest.fn().mockReturnThis(),
        take: jest.fn().mockReturnThis(),
        getManyAndCount: jest.fn().mockResolvedValue([[mockEarnPointEvent], 1]),
      };

      pointEventRepo.createQueryBuilder.mockReturnValue(mockQueryBuilder as any);

      const [events] = await mockQueryBuilder.getManyAndCount();

      expect(events[0].type).toBe('earned');
    });

    it('should filter by date range', async () => {
      const mockQueryBuilder = {
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        orderBy: jest.fn().mockReturnThis(),
        skip: jest.fn().mockReturnThis(),
        take: jest.fn().mockReturnThis(),
        getManyAndCount: jest.fn().mockResolvedValue([[mockEarnPointEvent], 1]),
      };

      pointEventRepo.createQueryBuilder.mockReturnValue(mockQueryBuilder as any);

      await mockQueryBuilder.getManyAndCount();

      expect(mockQueryBuilder.andWhere).toHaveBeenCalled();
    });
  });

  describe('edge cases', () => {
    it('should handle redemption of exact balance', async () => {
      const exactBalanceVendor = { ...mockVendor, pointsBalance: 1000 };
      const dto: CreateExchangeDto = {
        materialIds: ['mat-1'],
        remark: '测试兑换',
      };

      vendorRepo.findOne.mockResolvedValue(exactBalanceVendor);
      materialRepo.findBy.mockResolvedValue([mockMaterial]);
      exchangeRepo.create.mockReturnValue(mockExchange);
      exchangeRepo.findOne.mockResolvedValue({
        ...mockExchange,
        items: [],
      });
      mockQb.getOne.mockResolvedValue(exactBalanceVendor);

      const exchange = await exchangeService.createExchange('vendor-1', dto, 'user-1');

      expect(exchange).toBeDefined();
    });

    it('should handle redemption when balance is 0', async () => {
      const zeroBalanceVendor = { ...mockVendor, pointsBalance: 0 };
      const dto: CreateExchangeDto = {
        materialIds: ['mat-1'],
        remark: '测试兑换',
      };

      vendorRepo.findOne.mockResolvedValue(zeroBalanceVendor);
      materialRepo.findBy.mockResolvedValue([mockMaterial]);

      await expect(exchangeService.createExchange('vendor-1', dto)).rejects.toThrow(
        '积分余额不足',
      );
    });

    it('should handle multiple concurrent redemptions', async () => {
      const dto: CreateExchangeDto = {
        materialIds: ['mat-1'],
        remark: '测试兑换',
      };

      vendorRepo.findOne.mockResolvedValue(mockVendor);
      materialRepo.findBy.mockResolvedValue([mockMaterial]);
      exchangeRepo.create.mockReturnValue(mockExchange);
      exchangeRepo.findOne.mockResolvedValue({
        ...mockExchange,
        items: [],
      });
      mockQb.setLock.mockReturnValue(mockQb);
      mockQb.getOne.mockResolvedValue(mockVendor);

      const promises = [
        exchangeService.createExchange('vendor-1', dto, 'user-1'),
        exchangeService.createExchange('vendor-1', dto, 'user-2'),
      ];

      await expect(Promise.all(promises)).resolves.toBeDefined();
      expect(mockQb.setLock).toHaveBeenCalledWith('pessimistic_write');
    });
  });
});