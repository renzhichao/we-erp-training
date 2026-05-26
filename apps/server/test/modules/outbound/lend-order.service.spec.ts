import { Repository, DataSource, QueryRunner } from 'typeorm';
import { NotFoundException, BadRequestException } from '@nestjs/common';
import { LendOrderService } from '@/modules/outbound/lend/lend-order.service';
import { LendOrderEntity } from '@/modules/outbound/lend/entities/lend-order.entity';
import { LendOrderItemEntity } from '@/modules/outbound/lend/entities/lend-order-item.entity';
import { MaterialEntity, StockLogEntity } from '@/modules/inventory/material/entities/material.entity';
import { OrderNoGenerator } from '@/common/services/order-no-generator';

describe('LendOrderService', () => {
  let service: LendOrderService;
  let lendRepo: jest.Mocked<Repository<LendOrderEntity>>;
  let lendItemRepo: jest.Mocked<Repository<LendOrderItemEntity>>;
  let materialRepo: jest.Mocked<Repository<MaterialEntity>>;
  let stockLogRepo: jest.Mocked<Repository<StockLogEntity>>;
  let dataSource: jest.Mocked<DataSource>;
  let orderNoGenerator: jest.Mocked<OrderNoGenerator>;
  let queryRunner: jest.Mocked<QueryRunner>;

  const mockDate = new Date('2026-05-26');

  const createMockItem = (overrides: Partial<LendOrderItemEntity> = {}): LendOrderItemEntity => ({
    id: 'item-1',
    lendOrderId: 'order-1',
    materialId: 'mat-1',
    quantity: 2,
    returnedQuantity: 0,
    soldQuantity: 0,
    saleOrderId: undefined,
    createdAt: mockDate,
    order: undefined as any,
    material: undefined as any,
    ...overrides,
  });

  const createMockOrder = (overrides: Partial<LendOrderEntity> = {}): LendOrderEntity => ({
    id: 'order-1',
    lendNo: 'JC202605260001',
    vendorId: 'vendor-1',
    warehouseId: 'warehouse-1',
    status: 'DRAFT',
    totalQuantity: 2,
    returnedQuantity: 0,
    expectedReturnDate: undefined,
    actualReturnDate: undefined,
    notes: undefined,
    items: [createMockItem()],
    vendor: undefined as any,
    warehouse: undefined as any,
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

  beforeEach(() => {
    queryRunner = {
      connect: jest.fn(),
      startTransaction: jest.fn(),
      commitTransaction: jest.fn(),
      rollbackTransaction: jest.fn(),
      release: jest.fn(),
      manager: {
        update: jest.fn(),
        save: jest.fn(),
        findOne: jest.fn(),
      } as any,
    } as any;

    dataSource = {
      createQueryRunner: jest.fn().mockReturnValue(queryRunner),
    } as any;

    lendRepo = {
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
      delete: jest.fn(),
    } as any;

    lendItemRepo = {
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

    service = new LendOrderService(
      lendRepo as any,
      lendItemRepo as any,
      materialRepo as any,
      stockLogRepo as any,
      dataSource as any,
      orderNoGenerator as any,
    );

    jest.clearAllMocks();
  });

  describe('create', () => {
    it('should create a draft lend order with generated lend no', async () => {
      const dto = {
        vendorId: 'vendor-1',
        warehouseId: 'warehouse-1',
        items: [{ materialId: 'mat-1', quantity: 2 }],
      };

      const material = createMockMaterial();
      materialRepo.findBy.mockResolvedValue([material]);
      orderNoGenerator.generate.mockResolvedValue('JC202605260001');

      const entity = createMockOrder();
      lendRepo.create.mockReturnValue(entity);
      lendRepo.save.mockResolvedValue(entity);

      const result = await service.create(dto as any);

      expect(orderNoGenerator.generate).toHaveBeenCalledWith(
        'JC', 'yyyyMMdd', 4, 'lend_orders', 'lend_no',
      );
      expect(materialRepo.findBy).toHaveBeenCalledWith({ id: ['mat-1'] as any });
      expect(lendRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({
          lendNo: 'JC202605260001',
          vendorId: 'vendor-1',
          warehouseId: 'warehouse-1',
          status: 'DRAFT',
          totalQuantity: 2,
          returnedQuantity: 0,
        }),
      );
      expect(lendRepo.save).toHaveBeenCalledWith(entity);
      expect(result).toEqual(entity);
    });

    it('should throw when some materials do not exist', async () => {
      const dto = {
        vendorId: 'vendor-1',
        warehouseId: 'warehouse-1',
        items: [{ materialId: 'mat-1', quantity: 1 }, { materialId: 'mat-nonexistent', quantity: 1 }],
      };

      materialRepo.findBy.mockResolvedValue([createMockMaterial()]);

      await expect(service.create(dto as any)).rejects.toThrow(BadRequestException);
      await expect(service.create(dto as any)).rejects.toThrow('部分饰品不存在');
    });

    it('should throw when material is not in_stock', async () => {
      const dto = {
        vendorId: 'vendor-1',
        warehouseId: 'warehouse-1',
        items: [{ materialId: 'mat-1', quantity: 1 }],
      };

      const material = createMockMaterial({ status: 'sold' });
      materialRepo.findBy.mockResolvedValue([material]);

      await expect(service.create(dto as any)).rejects.toThrow(BadRequestException);
      await expect(service.create(dto as any)).rejects.toThrow('状态非在库');
    });

    it('should generate lend no with correct format JC + yyyyMMdd + 4-digit seq', async () => {
      const dto = {
        vendorId: 'vendor-1',
        warehouseId: 'warehouse-1',
        items: [{ materialId: 'mat-1', quantity: 1 }],
      };

      materialRepo.findBy.mockResolvedValue([createMockMaterial()]);
      orderNoGenerator.generate.mockResolvedValue('JC202605260001');

      const entity = createMockOrder();
      lendRepo.create.mockReturnValue(entity);
      lendRepo.save.mockResolvedValue(entity);

      const result = await service.create(dto as any);

      expect(orderNoGenerator.generate).toHaveBeenCalled();
      expect(result.lendNo).toMatch(/^JC\d{12}$/);
    });
  });

  describe('findAll', () => {
    it('should return paginated results', async () => {
      const query = { page: 1, pageSize: 10 };
      const mockQueryBuilder = {
        leftJoinAndSelect: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        orderBy: jest.fn().mockReturnThis(),
        skip: jest.fn().mockReturnThis(),
        take: jest.fn().mockReturnThis(),
        getMany: jest.fn().mockResolvedValue([createMockOrder()]),
        getCount: jest.fn().mockResolvedValue(1),
      };

      lendRepo.createQueryBuilder.mockReturnValue(mockQueryBuilder as any);

      const result = await service.findAll(query as any);

      expect(mockQueryBuilder.where).toHaveBeenCalledWith('lo.deletedAt IS NULL');
      expect(result).toEqual({ items: [createMockOrder()], total: 1, page: 1, pageSize: 10 });
    });

    it('should filter by status, vendorId and date range', async () => {
      const query = { page: 1, pageSize: 10, status: 'LENT', vendorId: 'vendor-1', startDate: new Date('2026-01-01'), endDate: new Date('2026-12-31') };
      const mockQueryBuilder = {
        leftJoinAndSelect: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        orderBy: jest.fn().mockReturnThis(),
        skip: jest.fn().mockReturnThis(),
        take: jest.fn().mockReturnThis(),
        getMany: jest.fn().mockResolvedValue([]),
        getCount: jest.fn().mockResolvedValue(0),
      };

      lendRepo.createQueryBuilder.mockReturnValue(mockQueryBuilder as any);

      await service.findAll(query as any);

      expect(mockQueryBuilder.andWhere).toHaveBeenCalledWith('lo.status = :status', { status: 'LENT' });
      expect(mockQueryBuilder.andWhere).toHaveBeenCalledWith('lo.vendorId = :vendorId', { vendorId: 'vendor-1' });
    });
  });

  describe('findOne', () => {
    it('should return order with relations', async () => {
      const entity = createMockOrder();
      lendRepo.findOne.mockResolvedValue(entity);

      const result = await service.findOne('order-1');

      expect(lendRepo.findOne).toHaveBeenCalledWith({
        where: { id: 'order-1' },
        relations: ['vendor', 'warehouse', 'items', 'items.material'],
      });
      expect(result).toEqual(entity);
    });

    it('should throw NotFoundException when not found', async () => {
      lendRepo.findOne.mockResolvedValue(null);

      await expect(service.findOne('nonexistent')).rejects.toThrow(NotFoundException);
    });
  });

  describe('update', () => {
    it('should update a draft lend order', async () => {
      const entity = createMockOrder();
      lendRepo.findOne.mockResolvedValue(entity);
      lendRepo.save.mockImplementation((e: any) => Promise.resolve(e));

      const result = await service.update('order-1', { notes: 'Updated notes' } as any);

      expect(result.notes).toBe('Updated notes');
    });

    it('should reject update on non-draft order', async () => {
      lendRepo.findOne.mockResolvedValue(createMockOrder({ status: 'LENT' }));

      await expect(service.update('order-1', { notes: 'test' } as any)).rejects.toThrow(BadRequestException);
    });
  });

  describe('remove', () => {
    it('should soft delete a draft order', async () => {
      const entity = createMockOrder();
      lendRepo.findOne.mockResolvedValue(entity);
      lendRepo.softRemove.mockResolvedValue(entity as any);

      const result = await service.remove('order-1');

      expect(lendRepo.softRemove).toHaveBeenCalledWith(entity);
      expect(result).toEqual({ success: true });
    });

    it('should reject delete on non-draft order', async () => {
      lendRepo.findOne.mockResolvedValue(createMockOrder({ status: 'LENT' }));

      await expect(service.remove('order-1')).rejects.toThrow(BadRequestException);
    });
  });

  describe('lend', () => {
    it('should change status to LENT and update material to lent', async () => {
      const order = createMockOrder({ status: 'DRAFT' });
      lendRepo.findOne.mockResolvedValue(order);
      stockLogRepo.create.mockReturnValue({ id: 'log-1' });

      await service.lend('order-1');

      expect(queryRunner.manager.update).toHaveBeenCalledWith(
        MaterialEntity, 'mat-1', { status: 'lent' },
      );
      expect(stockLogRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({
          materialId: 'mat-1',
          action: 'lend_out',
          quantity: -2,
          beforeStatus: 'in_stock',
          afterStatus: 'lent',
        }),
      );
      expect(queryRunner.manager.save).toHaveBeenCalledWith(
        StockLogEntity, expect.any(Object),
      );
      expect(queryRunner.manager.save).toHaveBeenCalledWith(
        LendOrderEntity, expect.objectContaining({ status: 'LENT' }),
      );
      expect(queryRunner.commitTransaction).toHaveBeenCalled();
    });

    it('should throw when order status is not DRAFT', async () => {
      lendRepo.findOne.mockResolvedValue(createMockOrder({ status: 'LENT' }));

      await expect(service.lend('order-1')).rejects.toThrow(BadRequestException);
      await expect(service.lend('order-1')).rejects.toThrow('只有草稿状态的借出单可以执行借出操作');
    });

    it('should rollback transaction on error', async () => {
      const order = createMockOrder({ status: 'DRAFT' });
      lendRepo.findOne.mockResolvedValue(order);
      queryRunner.manager.update.mockRejectedValue(new Error('DB error'));

      await expect(service.lend('order-1')).rejects.toThrow('DB error');
      expect(queryRunner.rollbackTransaction).toHaveBeenCalled();
      expect(queryRunner.release).toHaveBeenCalled();
    });
  });

  describe('returnItems', () => {
    it('should partially return items, setting status to PARTIALLY_RETURNED', async () => {
      const item = createMockItem({ id: 'item-1', materialId: 'mat-1', quantity: 5, returnedQuantity: 0, soldQuantity: 0 });
      const order = createMockOrder({ id: 'order-1', status: 'LENT', items: [item] });
      lendRepo.findOne.mockResolvedValue(order);

      const dto = { items: [{ itemId: 'item-1', quantity: 2, soldQuantity: 0 }] };

      await service.returnItems('order-1', dto as any);

      expect(queryRunner.manager.save).toHaveBeenCalledWith(
        LendOrderItemEntity,
        expect.objectContaining({ id: 'item-1', returnedQuantity: 2 }),
      );
      expect(queryRunner.manager.update).toHaveBeenCalledWith(
        MaterialEntity, 'mat-1', { status: 'in_stock' },
      );
      expect(queryRunner.manager.save).toHaveBeenCalledWith(
        LendOrderEntity,
        expect.objectContaining({ status: 'PARTIALLY_RETURNED', returnedQuantity: 2 }),
      );
      expect(queryRunner.commitTransaction).toHaveBeenCalled();
    });

    it('should fully return, setting status to RETURNED and material back to in_stock', async () => {
      const item = createMockItem({ id: 'item-1', materialId: 'mat-1', quantity: 3, returnedQuantity: 0, soldQuantity: 0 });
      const order = createMockOrder({ id: 'order-1', status: 'LENT', items: [item] });
      lendRepo.findOne.mockResolvedValue(order);

      const dto = { items: [{ itemId: 'item-1', quantity: 3, soldQuantity: 0 }] };

      await service.returnItems('order-1', dto as any);

      expect(queryRunner.manager.save).toHaveBeenCalledWith(
        LendOrderEntity,
        expect.objectContaining({ status: 'RETURNED', returnedQuantity: 3 }),
      );
      expect(queryRunner.commitTransaction).toHaveBeenCalled();
    });

    it('should handle return with sale, soldQuantity correct', async () => {
      const item = createMockItem({ id: 'item-1', materialId: 'mat-1', quantity: 5, returnedQuantity: 0, soldQuantity: 0 });
      const order = createMockOrder({ id: 'order-1', status: 'LENT', items: [item] });
      lendRepo.findOne.mockResolvedValue(order);

      const dto = { items: [{ itemId: 'item-1', quantity: 2, soldQuantity: 3, saleOrderId: 'sale-1' }] };

      await service.returnItems('order-1', dto as any);

      expect(queryRunner.manager.save).toHaveBeenCalledWith(
        LendOrderItemEntity,
        expect.objectContaining({ id: 'item-1', returnedQuantity: 2, soldQuantity: 3, saleOrderId: 'sale-1' }),
      );
      expect(queryRunner.manager.save).toHaveBeenCalledWith(
        LendOrderEntity,
        expect.objectContaining({ status: 'RETURNED', returnedQuantity: 5 }),
      );
    });

    it('should throw when quantity exceeds available', async () => {
      const item = createMockItem({ id: 'item-1', materialId: 'mat-1', quantity: 3, returnedQuantity: 0, soldQuantity: 0 });
      const order = createMockOrder({ id: 'order-1', status: 'LENT', items: [item] });
      lendRepo.findOne.mockResolvedValue(order);

      const dto = { items: [{ itemId: 'item-1', quantity: 4, soldQuantity: 0 }] };

      await expect(service.returnItems('order-1', dto as any)).rejects.toThrow(BadRequestException);
    });

    it('should throw when order status is not LENT or PARTIALLY_RETURNED', async () => {
      lendRepo.findOne.mockResolvedValue(createMockOrder({ status: 'DRAFT' }));

      const dto = { items: [{ itemId: 'item-1', quantity: 1, soldQuantity: 0 }] };

      await expect(service.returnItems('order-1', dto as any)).rejects.toThrow(BadRequestException);
      await expect(service.returnItems('order-1', dto as any)).rejects.toThrow('当前状态不允许归还');
    });

    it('should throw when item not found in order', async () => {
      const item = createMockItem({ id: 'item-1' });
      const order = createMockOrder({ id: 'order-1', status: 'LENT', items: [item] });
      lendRepo.findOne.mockResolvedValue(order);

      const dto = { items: [{ itemId: 'nonexistent-item', quantity: 1, soldQuantity: 0 }] };

      await expect(service.returnItems('order-1', dto as any)).rejects.toThrow(NotFoundException);
    });

    it('should rollback on error', async () => {
      const item = createMockItem({ id: 'item-1', materialId: 'mat-1', quantity: 2 });
      const order = createMockOrder({ id: 'order-1', status: 'LENT', items: [item] });
      lendRepo.findOne.mockResolvedValue(order);
      queryRunner.manager.save.mockRejectedValue(new Error('DB error'));

      const dto = { items: [{ itemId: 'item-1', quantity: 1, soldQuantity: 0 }] };

      await expect(service.returnItems('order-1', dto as any)).rejects.toThrow('DB error');
      expect(queryRunner.rollbackTransaction).toHaveBeenCalled();
    });
  });
});
