import { Repository, DataSource, QueryRunner } from 'typeorm';
import { NotFoundException, BadRequestException } from '@nestjs/common';
import { DisposeOrderService } from '@/modules/outbound/dispose/dispose-order.service';
import { DisposeOrderEntity } from '@/modules/outbound/dispose/entities/dispose-order.entity';
import { DisposeOrderItemEntity } from '@/modules/outbound/dispose/entities/dispose-order-item.entity';
import { MaterialEntity, StockLogEntity } from '@/modules/inventory/material/entities/material.entity';
import { OrderNoGenerator } from '@/common/services/order-no-generator';

describe('DisposeOrderService', () => {
  let service: DisposeOrderService;
  let disposeRepo: jest.Mocked<Repository<DisposeOrderEntity>>;
  let itemRepo: jest.Mocked<Repository<DisposeOrderItemEntity>>;
  let materialRepo: jest.Mocked<Repository<MaterialEntity>>;
  let stockLogRepo: jest.Mocked<Repository<StockLogEntity>>;
  let dataSource: jest.Mocked<DataSource>;
  let orderNoGenerator: jest.Mocked<OrderNoGenerator>;
  let queryRunner: jest.Mocked<QueryRunner>;

  const mockDate = new Date('2026-05-26');

  const createMockItem = (overrides: Partial<DisposeOrderItemEntity> = {}): DisposeOrderItemEntity => ({
    id: 'disp-item-1',
    disposeOrderId: 'disp-1',
    materialId: 'mat-1',
    quantity: 1,
    unitPrice: undefined,
    totalPrice: undefined,
    createdAt: mockDate,
    disposeOrder: undefined as any,
    ...overrides,
  });

  const createMockOrder = (overrides: Partial<DisposeOrderEntity> = {}): DisposeOrderEntity => ({
    id: 'disp-1',
    disposeNo: 'CZ202605260001',
    warehouseId: 'warehouse-1',
    disposeType: 'SCRAP',
    status: 'DRAFT',
    totalAmount: undefined,
    notes: undefined,
    items: [createMockItem()],
    createdAt: mockDate,
    updatedAt: mockDate,
    deletedAt: undefined as any,
    ...overrides,
  });

  const createMockMaterial = (overrides: Partial<MaterialEntity> = {}): MaterialEntity => ({
    id: 'mat-1',
    materialCode: 'Z-J-001',
    barcode: undefined,
    name: 'Test Material',
    bigCateId: 'big-cate-1',
    smallCateId: 'small-cate-1',
    styleId: undefined,
    warehouseId: 'warehouse-1',
    quantity: 1,
    weight: undefined,
    goldWeight: undefined,
    stoneWeight: undefined,
    costPrice: undefined,
    salePrice: undefined,
    tagPrice: undefined,
    certNo: undefined,
    material: undefined,
    location: undefined,
    status: 'in_stock',
    imageUrl: undefined,
    attributes: undefined,
    supplierId: undefined,
    purchaseDate: undefined,
    version: 1,
    stockLogs: [],
    bigCate: undefined as any,
    smallCate: undefined as any,
    style: undefined as any,
    warehouse: undefined as any,
    createdAt: mockDate,
    updatedAt: mockDate,
    deletedAt: undefined as any,
    ...overrides,
  });

  let mockQueryBuilder: any;

  beforeEach(() => {
    mockQueryBuilder = {
      whereInIds: jest.fn().mockReturnThis(),
      setLock: jest.fn().mockReturnThis(),
      getMany: jest.fn(),
    };

    queryRunner = {
      connect: jest.fn(),
      startTransaction: jest.fn(),
      commitTransaction: jest.fn(),
      rollbackTransaction: jest.fn(),
      release: jest.fn(),
      manager: {
        update: jest.fn(),
        save: jest.fn(),
        createQueryBuilder: jest.fn().mockReturnValue(mockQueryBuilder),
      } as any,
    } as any;

    dataSource = {
      createQueryRunner: jest.fn().mockReturnValue(queryRunner),
    } as any;

    disposeRepo = {
      create: jest.fn(),
      save: jest.fn(),
      findOne: jest.fn(),
      findOneBy: jest.fn(),
      findBy: jest.fn(),
      find: jest.fn(),
      findAndCount: jest.fn(),
      createQueryBuilder: jest.fn(),
      softRemove: jest.fn(),
      count: jest.fn(),
    } as any;

    itemRepo = {
      create: jest.fn(),
      save: jest.fn(),
      findOne: jest.fn(),
      findOneBy: jest.fn(),
      findBy: jest.fn(),
      find: jest.fn(),
      delete: jest.fn(),
    } as any;

    materialRepo = {
      create: jest.fn(),
      save: jest.fn(),
      findOne: jest.fn(),
      findOneBy: jest.fn(),
      findBy: jest.fn(),
      update: jest.fn(),
      find: jest.fn(),
    } as any;

    stockLogRepo = {
      create: jest.fn(),
      save: jest.fn(),
    } as any;

    orderNoGenerator = {
      generate: jest.fn(),
      generateForPurchase: jest.fn(),
      generateForInbound: jest.fn(),
    } as any;

    service = new DisposeOrderService(
      disposeRepo as any,
      itemRepo as any,
      materialRepo as any,
      stockLogRepo as any,
      dataSource as any,
      orderNoGenerator as any,
    );

    jest.clearAllMocks();
  });

  describe('create', () => {
    it('should create a draft dispose order with CZ prefix', async () => {
      const dto = {
        warehouseId: 'warehouse-1',
        disposeType: 'SCRAP',
        items: [{ materialId: 'mat-1', quantity: 1 }],
      };

      const material = createMockMaterial();
      materialRepo.findBy.mockResolvedValue([material]);
      orderNoGenerator.generate.mockResolvedValue('CZ202605260001');

      const mockItemEntity = createMockItem();
      const entity = createMockOrder();
      itemRepo.create.mockReturnValue(mockItemEntity);
      disposeRepo.create.mockReturnValue(entity);
      disposeRepo.save.mockResolvedValue(entity);

      const result = await service.create(dto as any);

      expect(orderNoGenerator.generate).toHaveBeenCalledWith(
        'CZ', 'yyyyMMdd', 4, 'dispose_orders', 'dispose_no',
      );
      expect(disposeRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({
          disposeNo: 'CZ202605260001',
          warehouseId: 'warehouse-1',
          disposeType: 'SCRAP',
          status: 'DRAFT',
          totalAmount: undefined,
        }),
      );
      expect(result).toEqual(entity);
    });

    it('should compute totalAmount when unitPrice provided', async () => {
      const dto = {
        warehouseId: 'warehouse-1',
        disposeType: 'DISCOUNT',
        items: [{ materialId: 'mat-1', quantity: 2, unitPrice: 1500.50 }],
      };

      materialRepo.findBy.mockResolvedValue([createMockMaterial()]);
      orderNoGenerator.generate.mockResolvedValue('CZ202605260001');

      itemRepo.create.mockReturnValue(createMockItem({ unitPrice: 1500.50, totalPrice: 3001 }));
      disposeRepo.create.mockReturnValue(createMockOrder({ totalAmount: 3001 }));
      disposeRepo.save.mockImplementation((e: any) => Promise.resolve(e));

      const result = await service.create(dto as any);

      expect(disposeRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({ totalAmount: 3001 }),
      );
    });

    it('should throw when some materials not found', async () => {
      const dto = {
        warehouseId: 'warehouse-1',
        disposeType: 'SCRAP',
        items: [{ materialId: 'mat-1', quantity: 1 }, { materialId: 'nonexistent', quantity: 1 }],
      };

      materialRepo.findBy.mockResolvedValue([createMockMaterial()]);

      await expect(service.create(dto as any)).rejects.toThrow(BadRequestException);
    });

    it('should throw when material not in_stock', async () => {
      const dto = {
        warehouseId: 'warehouse-1',
        disposeType: 'SCRAP',
        items: [{ materialId: 'mat-1', quantity: 1 }],
      };

      materialRepo.findBy.mockResolvedValue([createMockMaterial({ status: 'sold' })]);

      await expect(service.create(dto as any)).rejects.toThrow(BadRequestException);
    });

    it('should generate dispose no with CZ prefix', async () => {
      materialRepo.findBy.mockResolvedValue([createMockMaterial()]);
      orderNoGenerator.generate.mockResolvedValue('CZ202605260001');

      itemRepo.create.mockReturnValue(createMockItem());
      const entity = createMockOrder();
      disposeRepo.create.mockReturnValue(entity);
      disposeRepo.save.mockResolvedValue(entity);

      const result = await service.create({
        warehouseId: 'warehouse-1',
        disposeType: 'SCRAP',
        items: [{ materialId: 'mat-1', quantity: 1 }],
      } as any);

      expect(result.disposeNo).toMatch(/^CZ\d{12}$/);
    });
  });

  describe('findAll', () => {
    it('should return paginated results', async () => {
      const entity = createMockOrder();
      disposeRepo.findAndCount.mockResolvedValue([[entity], 1]);

      const result = await service.findAll({ page: 1, pageSize: 10 } as any);

      expect(result).toEqual({ items: [entity], total: 1, page: 1, pageSize: 10 });
    });

    it('should filter by status and disposeType', async () => {
      disposeRepo.findAndCount.mockResolvedValue([[], 0]);

      await service.findAll({ page: 1, pageSize: 10, status: 'CONFIRMED', disposeType: 'SCRAP' } as any);

      expect(disposeRepo.findAndCount).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { status: 'CONFIRMED', disposeType: 'SCRAP' },
        }),
      );
    });
  });

  describe('findOne', () => {
    it('should return order with items', async () => {
      const entity = createMockOrder();
      disposeRepo.findOne.mockResolvedValue(entity);

      const result = await service.findOne('disp-1');

      expect(disposeRepo.findOne).toHaveBeenCalledWith({
        where: { id: 'disp-1' },
        relations: ['items'],
      });
      expect(result).toEqual(entity);
    });

    it('should throw when not found', async () => {
      disposeRepo.findOne.mockResolvedValue(null);

      await expect(service.findOne('nonexistent')).rejects.toThrow(NotFoundException);
    });
  });

  describe('update', () => {
    it('should update a draft order', async () => {
      const entity = createMockOrder();
      disposeRepo.findOne.mockResolvedValue(entity);
      disposeRepo.save.mockImplementation((e: any) => Promise.resolve(e));

      const result = await service.update('disp-1', { notes: 'Updated' } as any);

      expect(result.notes).toBe('Updated');
    });

    it('should reject update on non-draft', async () => {
      disposeRepo.findOne.mockResolvedValue(createMockOrder({ status: 'CONFIRMED' }));

      await expect(service.update('disp-1', { notes: 'test' } as any)).rejects.toThrow(BadRequestException);
    });
  });

  describe('remove', () => {
    it('should soft delete draft', async () => {
      const entity = createMockOrder();
      disposeRepo.findOne.mockResolvedValue(entity);
      disposeRepo.softRemove.mockResolvedValue(entity as any);

      const result = await service.remove('disp-1');

      expect(disposeRepo.softRemove).toHaveBeenCalledWith(entity);
      expect(result).toEqual({ success: true });
    });

    it('should reject delete on non-draft', async () => {
      disposeRepo.findOne.mockResolvedValue(createMockOrder({ status: 'CONFIRMED' }));

      await expect(service.remove('disp-1')).rejects.toThrow(BadRequestException);
    });
  });

  describe('confirm', () => {
    it.each(['SCRAP', 'DISCOUNT', 'DONATE', 'LOST'])(
      'should confirm %s disposal type',
      async (disposeType) => {
        const item = createMockItem({ id: 'disp-item-1', materialId: 'mat-1' });
        const entity = createMockOrder({ disposeType, items: [item] });
        const material = createMockMaterial();

        disposeRepo.findOne
          .mockResolvedValueOnce(entity)
          .mockResolvedValueOnce({ ...entity, status: 'CONFIRMED' });
        queryRunner.manager.createQueryBuilder().getMany.mockResolvedValue([material]);
        stockLogRepo.create.mockReturnValue({} as any);

        const result = await service.confirm('disp-1');

        expect(queryRunner.manager.update).toHaveBeenCalledWith(
          MaterialEntity, 'mat-1', { status: 'disposed' },
        );
        expect(stockLogRepo.create).toHaveBeenCalledWith(
          expect.objectContaining({
            materialId: 'mat-1',
            action: 'dispose',
            quantity: -1,
            beforeStatus: 'in_stock',
            afterStatus: 'disposed',
          }),
        );
        expect(queryRunner.commitTransaction).toHaveBeenCalled();
        expect(result.status).toBe('CONFIRMED');
      },
    );

    it('should throw when order not found', async () => {
      disposeRepo.findOne.mockResolvedValue(null);

      await expect(service.confirm('nonexistent')).rejects.toThrow(NotFoundException);
    });

    it('should throw when order not DRAFT', async () => {
      disposeRepo.findOne.mockResolvedValue(createMockOrder({ status: 'CONFIRMED' }));

      await expect(service.confirm('disp-1')).rejects.toThrow(BadRequestException);
      await expect(service.confirm('disp-1')).rejects.toThrow('只有草稿状态的处置单可以确认');
    });

    it('should throw when no items', async () => {
      disposeRepo.findOne.mockResolvedValue(createMockOrder({ items: [] }));

      await expect(service.confirm('disp-1')).rejects.toThrow(BadRequestException);
    });

    it('should throw when material no longer in_stock', async () => {
      const item = createMockItem({ id: 'disp-item-1', materialId: 'mat-1' });
      const entity = createMockOrder({ items: [item] });
      const material = createMockMaterial({ status: 'sold' });

      disposeRepo.findOne.mockResolvedValue(entity);
      queryRunner.manager.createQueryBuilder().getMany.mockResolvedValue([material]);

      await expect(service.confirm('disp-1')).rejects.toThrow(BadRequestException);
      expect(queryRunner.rollbackTransaction).toHaveBeenCalled();
    });

    it('should rollback on error', async () => {
      const item = createMockItem({ id: 'disp-item-1', materialId: 'mat-1' });
      const entity = createMockOrder({ items: [item] });

      disposeRepo.findOne.mockResolvedValue(entity);
      queryRunner.manager.createQueryBuilder().getMany.mockRejectedValue(new Error('DB error'));

      await expect(service.confirm('disp-1')).rejects.toThrow('DB error');
      expect(queryRunner.rollbackTransaction).toHaveBeenCalled();
      expect(queryRunner.release).toHaveBeenCalled();
    });
  });
});
