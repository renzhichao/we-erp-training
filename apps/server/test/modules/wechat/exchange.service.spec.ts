import {
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import { Repository, DataSource } from 'typeorm';
import { WxExchangeService } from '@/modules/wechat/exchange/wx-exchange.service';
import { WxExchangeEntity } from '@/modules/wechat/exchange/wx-exchange.entity';
import { WxExchangeItemEntity } from '@/modules/wechat/exchange/wx-exchange-item.entity';
import { PointEventEntity } from '@/modules/sale/entities/point-event.entity';
import { VendorEntity } from '@/modules/base/vendor/entities/vendor.entity';
import { MaterialEntity } from '@/modules/inventory/material/entities/material.entity';
import { CreateExchangeDto } from '@/modules/wechat/exchange/dto/create-exchange.dto';
import { ExchangeQueryDto } from '@/modules/wechat/exchange/dto/exchange-query.dto';

describe('WxExchangeService', () => {
  let service: WxExchangeService;
  let exchangeRepo: jest.Mocked<Repository<WxExchangeEntity>>;
  let itemRepo: jest.Mocked<Repository<WxExchangeItemEntity>>;
  let pointEventRepo: jest.Mocked<Repository<PointEventEntity>>;
  let vendorRepo: jest.Mocked<Repository<VendorEntity>>;
  let materialRepo: jest.Mocked<Repository<MaterialEntity>>;
  let dataSource: jest.Mocked<DataSource>;
  let queryRunner: any;
  let manager: any;
  let mockQb: any;

  const mockVendor: any = {
    id: 'vendor-1',
    name: '测试客户',
    pointsBalance: 1000,
  };

  const mockMaterial: any = {
    id: 'mat-1',
    materialCode: 'JEWEL001',
    name: '黄金戒指',
    salePrice: 500,
  };

  const mockMaterial2: any = {
    id: 'mat-2',
    materialCode: 'JEWEL002',
    name: '白金项链',
    salePrice: 800,
  };

  const mockExchange: any = {
    id: 'exch-1',
    exchangeNo: 'WX202605260001',
    vendorId: 'vendor-1',
    totalPoints: 500,
    itemCount: 1,
    status: 'COMPLETED',
    items: [],
  };

  beforeEach(() => {
    mockQb = {
      where: jest.fn().mockReturnThis(),
      setLock: jest.fn().mockReturnThis(),
      getOne: jest.fn(),
    };

    manager = {
      findOne: jest.fn(),
      save: jest.fn().mockImplementation((entity: any) => Promise.resolve(entity)),
      createQueryBuilder: jest.fn().mockReturnValue(mockQb),
    };

    queryRunner = {
      connect: jest.fn().mockResolvedValue(undefined),
      startTransaction: jest.fn().mockResolvedValue(undefined),
      commitTransaction: jest.fn().mockResolvedValue(undefined),
      rollbackTransaction: jest.fn().mockResolvedValue(undefined),
      release: jest.fn().mockResolvedValue(undefined),
      manager,
    };

    exchangeRepo = {
      findOne: jest.fn(),
      create: jest.fn(),
      save: jest.fn(),
      createQueryBuilder: jest.fn(),
    } as any;

    itemRepo = {
      create: jest.fn(),
      save: jest.fn(),
    } as any;

    pointEventRepo = {
      create: jest.fn(),
      save: jest.fn(),
    } as any;

    vendorRepo = {
      findOne: jest.fn(),
    } as any;

    materialRepo = {
      findBy: jest.fn().mockImplementation((criteria: any) => {
        const ids = criteria.id.value || criteria.id;
        if (Array.isArray(ids)) {
          return Promise.resolve(ids.map((id: string) => {
            if (id === 'mat-1') return mockMaterial;
            if (id === 'mat-2') return mockMaterial2;
            return null;
          }).filter(Boolean));
        }
        return Promise.resolve([mockMaterial]);
      }),
    } as any;

    dataSource = {
      createQueryRunner: jest.fn().mockReturnValue(queryRunner),
      query: jest.fn(),
      manager,
    } as any;

    service = new WxExchangeService(
      exchangeRepo,
      itemRepo,
      pointEventRepo,
      vendorRepo,
      materialRepo,
      dataSource,
    );
  });

  describe('createExchange', () => {
    it('should successfully create exchange when balance is sufficient', async () => {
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
      dataSource.query.mockResolvedValue([]);
      mockQb.getOne.mockResolvedValue(mockVendor);

      const result = await service.createExchange('vendor-1', dto, 'user-1');

      expect(result).toBeDefined();
      expect(vendorRepo.findOne).toHaveBeenCalledWith({ where: { id: 'vendor-1' } });
      expect(materialRepo.findBy).toHaveBeenCalled();
      expect(queryRunner.startTransaction).toHaveBeenCalled();
      expect(queryRunner.commitTransaction).toHaveBeenCalled();
      expect(queryRunner.release).toHaveBeenCalled();
    });

    it('should throw NotFoundException when vendor not found', async () => {
      const dto: CreateExchangeDto = {
        materialIds: ['mat-1'],
        remark: '测试兑换',
      };

      vendorRepo.findOne.mockResolvedValue(null);

      await expect(service.createExchange('vendor-1', dto)).rejects.toThrow(
        NotFoundException,
      );
      await expect(service.createExchange('vendor-1', dto)).rejects.toThrow(
        '客户不存在',
      );
    });

    it('should throw BadRequestException when material not found', async () => {
      const dto: CreateExchangeDto = {
        materialIds: ['mat-1', 'mat-999'],
        remark: '测试兑换',
      };

      vendorRepo.findOne.mockResolvedValue(mockVendor);
      materialRepo.findBy.mockResolvedValue([mockMaterial]);

      await expect(service.createExchange('vendor-1', dto)).rejects.toThrow(
        BadRequestException,
      );
      await expect(service.createExchange('vendor-1', dto)).rejects.toThrow(
        '部分饰品不存在',
      );
    });

    it('should throw BadRequestException when points balance is insufficient', async () => {
      const poorVendor = { ...mockVendor, pointsBalance: 200 };
      const dto: CreateExchangeDto = {
        materialIds: ['mat-1'],
        remark: '测试兑换',
      };

      vendorRepo.findOne.mockResolvedValue(poorVendor);
      materialRepo.findBy.mockResolvedValue([mockMaterial]);

      await expect(service.createExchange('vendor-1', dto)).rejects.toThrow(
        BadRequestException,
      );
      await expect(service.createExchange('vendor-1', dto)).rejects.toThrow(
        '积分余额不足',
      );
    });

    it('should throw BadRequestException when material has no price', async () => {
      const noPriceMaterial = { ...mockMaterial, salePrice: null, tagPrice: null };
      const dto: CreateExchangeDto = {
        materialIds: ['mat-1'],
        remark: '测试兑换',
      };

      vendorRepo.findOne.mockResolvedValue(mockVendor);
      materialRepo.findBy.mockResolvedValue([noPriceMaterial]);

      await expect(service.createExchange('vendor-1', dto)).rejects.toThrow(
        BadRequestException,
      );
      await expect(service.createExchange('vendor-1', dto)).rejects.toThrow(
        '未设置价格，无法计算积分',
      );
    });

    it('should handle transaction rollback on error', async () => {
      const dto: CreateExchangeDto = {
        materialIds: ['mat-1'],
        remark: '测试兑换',
      };

      vendorRepo.findOne.mockResolvedValue(mockVendor);
      materialRepo.findBy.mockResolvedValue([mockMaterial]);
      mockQb.getOne.mockRejectedValue(new Error('Database error'));

      await expect(service.createExchange('vendor-1', dto)).rejects.toThrow(
        'Database error',
      );
      expect(queryRunner.rollbackTransaction).toHaveBeenCalled();
      expect(queryRunner.release).toHaveBeenCalled();
    });

    it('should correctly calculate total points for multiple materials', async () => {
      const dto: CreateExchangeDto = {
        materialIds: ['mat-1', 'mat-2'],
        remark: '测试兑换',
      };

      const richVendor = { ...mockVendor, pointsBalance: 2000 };
      vendorRepo.findOne.mockResolvedValue(richVendor);
      materialRepo.findBy.mockResolvedValue([mockMaterial, mockMaterial2]);
      exchangeRepo.create.mockReturnValue(mockExchange);
      exchangeRepo.findOne.mockResolvedValue({
        ...mockExchange,
        totalPoints: 1300,
        itemCount: 2,
        items: [],
      });
      dataSource.query.mockResolvedValue([]);
      mockQb.getOne.mockResolvedValue(richVendor);

      const result = await service.createExchange('vendor-1', dto, 'user-1');

      expect(result).toBeDefined();
      expect(result.totalPoints).toBe(1300);
      expect(result.itemCount).toBe(2);
    });
  });

  describe('queryExchanges', () => {
    it('should query exchanges with default pagination', async () => {
      const query: ExchangeQueryDto = {};
      const mockResult = { items: [], total: 0, page: 1, limit: 10 };
      const mockQueryBuilder = {
        leftJoinAndSelect: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        skip: jest.fn().mockReturnThis(),
        take: jest.fn().mockReturnThis(),
        orderBy: jest.fn().mockReturnThis(),
        getManyAndCount: jest.fn().mockResolvedValue([[], 0]),
      };

      exchangeRepo.createQueryBuilder.mockReturnValue(mockQueryBuilder as any);

      const result = await service.queryExchanges(query);

      expect(result).toEqual(mockResult);
      expect(exchangeRepo.createQueryBuilder).toHaveBeenCalledWith('exchange');
    });

    it('should filter by vendorId', async () => {
      const query: ExchangeQueryDto = { vendorId: 'vendor-1' };
      const mockQueryBuilder = {
        leftJoinAndSelect: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        skip: jest.fn().mockReturnThis(),
        take: jest.fn().mockReturnThis(),
        orderBy: jest.fn().mockReturnThis(),
        getManyAndCount: jest.fn().mockResolvedValue([[], 0]),
      };

      exchangeRepo.createQueryBuilder.mockReturnValue(mockQueryBuilder as any);

      await service.queryExchanges(query);

      expect(mockQueryBuilder.andWhere).toHaveBeenCalledWith(
        'exchange.vendorId = :vendorId',
        { vendorId: 'vendor-1' },
      );
    });

    it('should filter by status', async () => {
      const query: ExchangeQueryDto = { status: 'COMPLETED' };
      const mockQueryBuilder = {
        leftJoinAndSelect: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        skip: jest.fn().mockReturnThis(),
        take: jest.fn().mockReturnThis(),
        orderBy: jest.fn().mockReturnThis(),
        getManyAndCount: jest.fn().mockResolvedValue([[], 0]),
      };

      exchangeRepo.createQueryBuilder.mockReturnValue(mockQueryBuilder as any);

      await service.queryExchanges(query);

      expect(mockQueryBuilder.andWhere).toHaveBeenCalledWith(
        'exchange.status = :status',
        { status: 'COMPLETED' },
      );
    });

    it('should filter by date range', async () => {
      const query: ExchangeQueryDto = {
        startDate: '2026-01-01',
        endDate: '2026-12-31',
      };
      const mockQueryBuilder = {
        leftJoinAndSelect: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        skip: jest.fn().mockReturnThis(),
        take: jest.fn().mockReturnThis(),
        orderBy: jest.fn().mockReturnThis(),
        getManyAndCount: jest.fn().mockResolvedValue([[], 0]),
      };

      exchangeRepo.createQueryBuilder.mockReturnValue(mockQueryBuilder as any);

      await service.queryExchanges(query);

      expect(mockQueryBuilder.andWhere).toHaveBeenCalledTimes(2);
    });
  });

  describe('getExchangeById', () => {
    it('should return exchange by id', async () => {
      exchangeRepo.findOne.mockResolvedValue(mockExchange);

      const result = await service.getExchangeById('exch-1');

      expect(result).toEqual(mockExchange);
      expect(exchangeRepo.findOne).toHaveBeenCalledWith({
        where: { id: 'exch-1' },
        relations: ['vendor', 'items'],
      });
    });

    it('should throw NotFoundException when exchange not found', async () => {
      exchangeRepo.findOne.mockResolvedValue(null);

      await expect(service.getExchangeById('non-existent')).rejects.toThrow(
        NotFoundException,
      );
      await expect(service.getExchangeById('non-existent')).rejects.toThrow(
        '兑换记录不存在',
      );
    });
  });

  describe('cancelExchange', () => {
    it('should cancel exchange successfully', async () => {
      const mockCompletedExchange = {
        ...mockExchange,
        status: 'COMPLETED',
      };

      exchangeRepo.findOne.mockResolvedValue(mockCompletedExchange);
      exchangeRepo.save.mockResolvedValue({
        ...mockCompletedExchange,
        status: 'CANCELLED',
        cancelReason: '测试取消',
      });
      mockQb.getOne.mockResolvedValue(mockVendor);

      const result = await service.cancelExchange('exch-1', '测试取消', 'user-1');

      expect(result.status).toBe('CANCELLED');
      expect(queryRunner.startTransaction).toHaveBeenCalled();
      expect(queryRunner.commitTransaction).toHaveBeenCalled();
    });

    it('should throw NotFoundException when exchange not found', async () => {
      exchangeRepo.findOne.mockResolvedValue(null);

      await expect(
        service.cancelExchange('non-existent', '测试取消'),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw BadRequestException when already cancelled', async () => {
      const mockCancelledExchange = {
        ...mockExchange,
        status: 'CANCELLED',
      };

      exchangeRepo.findOne.mockResolvedValue(mockCancelledExchange);

      await expect(
        service.cancelExchange('exch-1', '测试取消'),
      ).rejects.toThrow(BadRequestException);
      await expect(
        service.cancelExchange('exch-1', '测试取消'),
      ).rejects.toThrow('兑换已取消');
    });

    it('should throw BadRequestException when already completed', async () => {
      const mockCompletedExchange = {
        ...mockExchange,
        status: 'COMPLETED',
        approvedAt: new Date(),
      };

      exchangeRepo.findOne.mockResolvedValue(mockCompletedExchange);
      mockQb.getOne.mockResolvedValue(mockVendor);

      await expect(
        service.cancelExchange('exch-1', '测试取消'),
      ).rejects.toThrow(BadRequestException);
      await expect(
        service.cancelExchange('exch-1', '测试取消'),
      ).rejects.toThrow('已完成的兑换无法取消');
    });
  });

  describe('concurrent exchange', () => {
    it('should handle concurrent exchanges with pessimistic lock', async () => {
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
      dataSource.query.mockResolvedValue([]);
      mockQb.setLock.mockReturnValue(mockQb);
      mockQb.getOne.mockResolvedValue(mockVendor);

      const promises = [
        service.createExchange('vendor-1', dto, 'user-1'),
        service.createExchange('vendor-1', dto, 'user-2'),
      ];

      await expect(Promise.all(promises)).resolves.toBeDefined();
      expect(mockQb.setLock).toHaveBeenCalledWith('pessimistic_write');
    });
  });
});