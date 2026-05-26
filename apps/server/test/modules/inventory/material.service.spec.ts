import { Repository, DataSource } from 'typeorm';
import { NotFoundException } from '@nestjs/common';
import { MaterialService } from '@/modules/inventory/material/material.service';
import { MaterialEntity, StockLogEntity } from '@/modules/inventory/material/entities/material.entity';

describe('MaterialService', () => {
  let service: MaterialService;
  let materialRepo: jest.Mocked<Repository<MaterialEntity>>;
  let stockLogRepo: jest.Mocked<Repository<StockLogEntity>>;
  let dataSource: jest.Mocked<DataSource>;
  let queryRunner: any;
  let manager: any;
  let mockQb: any;

  const mockMaterial: any = {
    id: 'mat-1',
    materialCode: 'JEWEL001',
    barcode: 'BRC001',
    name: '黄金项链',
    bigCateId: 'big-cate-1',
    smallCateId: 'small-cate-1',
    warehouseId: 'wh-1',
    status: 'in_stock',
    costPrice: 5000,
    quantity: 10,
    createdAt: new Date('2026-01-01'),
    updatedAt: new Date('2026-05-01'),
    bigCate: { id: 'big-cate-1', name: '黄金' },
    smallCate: { id: 'small-cate-1', name: '项链' },
    warehouse: { id: 'wh-1', name: '主仓库' },
  };

  beforeEach(() => {
    mockQb = {
      leftJoinAndSelect: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      orderBy: jest.fn().mockReturnThis(),
      skip: jest.fn().mockReturnThis(),
      take: jest.fn().mockReturnThis(),
      getManyAndCount: jest.fn(),
      select: jest.fn().mockReturnThis(),
      addSelect: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      groupBy: jest.fn().mockReturnThis(),
      getRawMany: jest.fn(),
    };

    manager = {
      find: jest.fn(),
      save: jest.fn(),
    };

    queryRunner = {
      connect: jest.fn(),
      startTransaction: jest.fn(),
      commitTransaction: jest.fn(),
      rollbackTransaction: jest.fn(),
      release: jest.fn(),
      manager,
    };

    materialRepo = {
      createQueryBuilder: jest.fn().mockReturnValue(mockQb),
      find: jest.fn(),
      findOne: jest.fn(),
    } as any;

    stockLogRepo = {
      create: jest.fn(),
    } as any;

    dataSource = {
      createQueryRunner: jest.fn().mockReturnValue(queryRunner),
    } as any;

    service = new MaterialService(materialRepo as any, stockLogRepo as any, dataSource as any);
    jest.clearAllMocks();
  });

  describe('findAll', () => {
    it('should return paginated results with default params', async () => {
      mockQb.getManyAndCount.mockResolvedValue([[mockMaterial], 1]);

      const result = await service.findAll({} as any);

      expect(materialRepo.createQueryBuilder).toHaveBeenCalledWith('m');
      expect(mockQb.leftJoinAndSelect).toHaveBeenCalledTimes(4);
      expect(mockQb.orderBy).toHaveBeenCalledWith('m.createdAt', 'DESC');
      expect(mockQb.skip).toHaveBeenCalledWith(0);
      expect(mockQb.take).toHaveBeenCalledWith(10);
      expect(result).toEqual({ items: [mockMaterial], total: 1, page: 1, pageSize: 10 });
    });

    it('should apply bigCateId filter', async () => {
      mockQb.getManyAndCount.mockResolvedValue([[mockMaterial], 1]);

      await service.findAll({ bigCateId: 'big-cate-1' } as any);

      expect(mockQb.andWhere).toHaveBeenCalledWith('m.bigCateId = :bigCateId', { bigCateId: 'big-cate-1' });
    });

    it('should apply multi-condition filters', async () => {
      mockQb.getManyAndCount.mockResolvedValue([[mockMaterial], 1]);

      await service.findAll({
        bigCateId: 'big-1',
        smallCateId: 'small-1',
        warehouseId: 'wh-1',
        status: 'in_stock',
        minPrice: 1000,
        maxPrice: 10000,
      } as any);

      expect(mockQb.andWhere).toHaveBeenCalledWith('m.bigCateId = :bigCateId', { bigCateId: 'big-1' });
      expect(mockQb.andWhere).toHaveBeenCalledWith('m.smallCateId = :smallCateId', { smallCateId: 'small-1' });
      expect(mockQb.andWhere).toHaveBeenCalledWith('m.warehouseId = :warehouseId', { warehouseId: 'wh-1' });
      expect(mockQb.andWhere).toHaveBeenCalledWith('m.status = :status', { status: 'in_stock' });
      expect(mockQb.andWhere).toHaveBeenCalledWith('m.costPrice >= :minPrice', { minPrice: 1000 });
      expect(mockQb.andWhere).toHaveBeenCalledWith('m.costPrice <= :maxPrice', { maxPrice: 10000 });
    });

    it('should apply date range filters', async () => {
      mockQb.getManyAndCount.mockResolvedValue([[mockMaterial], 1]);

      await service.findAll({ startDate: new Date('2026-01-01'), endDate: new Date('2026-06-01') } as any);

      expect(mockQb.andWhere).toHaveBeenCalledWith('m.createdAt >= :startDate', { startDate: new Date('2026-01-01') });
      expect(mockQb.andWhere).toHaveBeenCalledWith('m.createdAt <= :endDate', { endDate: new Date('2026-06-01') });
    });

    it('should apply keyword search with Brackets (barcode exact / name fuzzy)', async () => {
      mockQb.getManyAndCount.mockResolvedValue([[mockMaterial], 1]);

      await service.findAll({ keyword: '黄金' } as any);

      expect(mockQb.andWhere).toHaveBeenCalledWith(
        expect.any(Object),
      );
    });

    it('should sort by costPrice ASC', async () => {
      mockQb.getManyAndCount.mockResolvedValue([[mockMaterial], 1]);

      await service.findAll({ sortBy: 'costPrice', sortOrder: 'ASC' } as any);

      expect(mockQb.orderBy).toHaveBeenCalledWith('m.costPrice', 'ASC');
    });
  });

  describe('search', () => {
    it('should return empty array for empty keyword', async () => {
      const result = await service.search('');
      expect(result).toEqual([]);

      const result2 = await service.search('   ');
      expect(result2).toEqual([]);
    });

    it('should search by barcode exact match', async () => {
      materialRepo.find.mockResolvedValue([mockMaterial]);

      const result = await service.search('BRC001');

      expect(materialRepo.find).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { barcode: 'BRC001' },
          take: 20,
        }),
      );
      expect(result).toEqual([mockMaterial]);
    });

    it('should fallback to name fuzzy search when barcode not found', async () => {
      materialRepo.find
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce([mockMaterial]);

      const result = await service.search('项链');

      expect(materialRepo.find).toHaveBeenCalledTimes(2);
      expect(materialRepo.find).toHaveBeenLastCalledWith(
        expect.objectContaining({
          where: [{ name: expect.anything() }],
          take: 20,
        }),
      );
      expect(result).toEqual([mockMaterial]);
    });
  });

  describe('findOne', () => {
    it('should return material with all relations and ordered stockLogs', async () => {
      const materialWithLogs = {
        ...mockMaterial,
        style: { id: 'style-1', name: '经典款' },
        stockLogs: [],
      };
      materialRepo.findOne.mockResolvedValue(materialWithLogs);

      const result = await service.findOne('mat-1');

      expect(materialRepo.findOne).toHaveBeenCalledWith({
        where: { id: 'mat-1' },
        relations: ['bigCate', 'smallCate', 'warehouse', 'style', 'stockLogs'],
        order: { stockLogs: { createdAt: 'DESC' } },
      });
      expect(result).toEqual(materialWithLogs);
    });

    it('should throw NotFoundException when not found', async () => {
      materialRepo.findOne.mockResolvedValue(null);

      await expect(service.findOne('nonexistent')).rejects.toThrow(NotFoundException);
    });
  });

  describe('batchPriceAdjust', () => {
    it('should update prices and create stock logs within transaction', async () => {
      const materials = [
        { ...mockMaterial, id: 'mat-1', costPrice: 5000 },
        { ...mockMaterial, id: 'mat-2', costPrice: 8000 },
      ];
      manager.find.mockResolvedValue(materials);
      manager.save.mockImplementation((e: any) => Promise.resolve(e));
      stockLogRepo.create.mockImplementation((e: any) => ({ id: 'log-new', ...e }));

      const result = await service.batchPriceAdjust({
        ids: ['mat-1', 'mat-2'],
        costPrice: 6000,
        remark: '调价',
      });

      expect(queryRunner.connect).toHaveBeenCalled();
      expect(queryRunner.startTransaction).toHaveBeenCalled();
      expect(manager.find).toHaveBeenCalledWith(MaterialEntity, {
        where: { id: expect.anything() },
      });
      expect(manager.save).toHaveBeenCalledTimes(4);
      expect(stockLogRepo.create).toHaveBeenCalledTimes(2);
      expect(stockLogRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({
          materialId: 'mat-1',
          action: 'price_adjust',
          priceBefore: 5000,
          priceAfter: 6000,
        }),
      );
      expect(queryRunner.commitTransaction).toHaveBeenCalled();
      expect(queryRunner.rollbackTransaction).not.toHaveBeenCalled();
      expect(result).toEqual({ success: true, count: 2 });
    });

    it('should rollback transaction on error', async () => {
      manager.find.mockRejectedValue(new Error('DB error'));

      await expect(service.batchPriceAdjust({
        ids: ['mat-1'],
        costPrice: 6000,
      })).rejects.toThrow('DB error');

      expect(queryRunner.rollbackTransaction).toHaveBeenCalled();
      expect(queryRunner.commitTransaction).not.toHaveBeenCalled();
      expect(queryRunner.release).toHaveBeenCalled();
    });
  });

  describe('batchTransfer', () => {
    it('should transfer materials and log warehouse changes', async () => {
      const materials = [
        { ...mockMaterial, id: 'mat-1', warehouseId: 'wh-old' },
      ];
      manager.find.mockResolvedValue(materials);
      manager.save.mockImplementation((e: any) => Promise.resolve(e));
      stockLogRepo.create.mockImplementation((e: any) => ({ id: 'log-new', ...e }));

      const result = await service.batchTransfer({
        ids: ['mat-1'],
        warehouseId: 'wh-new',
        remark: '调拨',
      });

      expect(stockLogRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({
          materialId: 'mat-1',
          action: 'transfer',
          warehouseBefore: 'wh-old',
          warehouseAfter: 'wh-new',
          remark: '调拨',
        }),
      );
      expect(queryRunner.commitTransaction).toHaveBeenCalled();
      expect(result).toEqual({ success: true, count: 1 });
    });
  });

  describe('batchStatusChange', () => {
    it('should change status and log status changes', async () => {
      const materials = [
        { ...mockMaterial, id: 'mat-1', status: 'in_stock' },
      ];
      manager.find.mockResolvedValue(materials);
      manager.save.mockImplementation((e: any) => Promise.resolve(e));
      stockLogRepo.create.mockImplementation((e: any) => ({ id: 'log-new', ...e }));

      const result = await service.batchStatusChange({
        ids: ['mat-1'],
        status: 'disposed',
        remark: '处置',
      });

      expect(stockLogRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({
          materialId: 'mat-1',
          action: 'status_change',
          beforeStatus: 'in_stock',
          afterStatus: 'disposed',
          remark: '处置',
        }),
      );
      expect(queryRunner.commitTransaction).toHaveBeenCalled();
      expect(result).toEqual({ success: true, count: 1 });
    });
  });

  describe('categorySummary', () => {
    it('should return grouped category summary', async () => {
      const rawResult = [
        { bigCateId: 'big-1', count: '5', totalCost: '25000' },
        { bigCateId: 'big-2', count: '3', totalCost: '15000' },
      ];
      mockQb.getRawMany.mockResolvedValue(rawResult);

      const result = await service.categorySummary();

      expect(materialRepo.createQueryBuilder).toHaveBeenCalledWith('m');
      expect(mockQb.select).toHaveBeenCalledWith('m.bigCateId', 'bigCateId');
      expect(mockQb.addSelect).toHaveBeenCalledWith('COUNT(m.id)', 'count');
      expect(mockQb.where).toHaveBeenCalledWith('m.deletedAt IS NULL');
      expect(mockQb.groupBy).toHaveBeenCalledWith('m.bigCateId');
      expect(result).toEqual(rawResult);
    });
  });

  describe('warehouseSummary', () => {
    it('should return grouped warehouse summary', async () => {
      const rawResult = [
        { warehouseId: 'wh-1', count: '10', totalCost: '50000' },
      ];
      mockQb.getRawMany.mockResolvedValue(rawResult);

      const result = await service.warehouseSummary();

      expect(materialRepo.createQueryBuilder).toHaveBeenCalledWith('m');
      expect(mockQb.select).toHaveBeenCalledWith('m.warehouseId', 'warehouseId');
      expect(mockQb.addSelect).toHaveBeenCalledWith('COUNT(m.id)', 'count');
      expect(mockQb.where).toHaveBeenCalledWith('m.deletedAt IS NULL');
      expect(mockQb.groupBy).toHaveBeenCalledWith('m.warehouseId');
      expect(result).toEqual(rawResult);
    });
  });

  describe('alerts', () => {
    it('should return lowStock, overdueLent, and longInStock alerts', async () => {
      materialRepo.find
        .mockResolvedValueOnce([
          { ...mockMaterial, id: 'mat-low', quantity: 2, status: 'in_stock' },
        ])
        .mockResolvedValueOnce([
          { ...mockMaterial, id: 'mat-overdue', status: 'lent', updatedAt: new Date('2024-01-01') },
        ])
        .mockResolvedValueOnce([
          { ...mockMaterial, id: 'mat-long', status: 'in_stock', createdAt: new Date('2024-01-01') },
        ]);

      const result = await service.alerts();

      expect(result.lowStock).toHaveLength(1);
      expect(result.lowStock[0].id).toBe('mat-low');
      expect(result.overdueLent).toHaveLength(1);
      expect(result.overdueLent[0].id).toBe('mat-overdue');
      expect(result.longInStock).toHaveLength(1);
      expect(result.longInStock[0].id).toBe('mat-long');
    });

    it('should return empty arrays when no alerts', async () => {
      materialRepo.find
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce([]);

      const result = await service.alerts();

      expect(result.lowStock).toEqual([]);
      expect(result.overdueLent).toEqual([]);
      expect(result.longInStock).toEqual([]);
    });
  });

  describe('trace', () => {
    it('should return stock logs for a material', async () => {
      materialRepo.findOne.mockResolvedValue(mockMaterial);
      const logs = [
        { id: 'log-1', materialId: 'mat-1', action: 'price_adjust', createdAt: new Date() },
      ];
      stockLogRepo.find = jest.fn().mockResolvedValue(logs) as any;

      const result = await service.trace('mat-1');

      expect(stockLogRepo.find).toHaveBeenCalledWith({
        where: { materialId: 'mat-1' },
        order: { createdAt: 'DESC' },
        take: 200,
      });
      expect(result).toEqual(logs);
    });

    it('should throw NotFoundException for unknown material', async () => {
      materialRepo.findOne.mockResolvedValue(null);

      await expect(service.trace('nonexistent')).rejects.toThrow(NotFoundException);
    });
  });
});
