import { BadRequestException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken, getDataSourceToken } from '@nestjs/typeorm';
import { Repository, DataSource, QueryRunner } from 'typeorm';
import { LendOrderService } from '@/modules/outbound/lend/lend-order.service';
import { LendOrderEntity } from '@/modules/outbound/lend/entities/lend-order.entity';
import { LendOrderItemEntity } from '@/modules/outbound/lend/entities/lend-order-item.entity';
import { MaterialEntity, StockLogEntity } from '@/modules/inventory/material/entities/material.entity';
import { OrderNoGenerator } from '@/common/services/order-no-generator';

describe('LendOrderService Integration: lend lifecycle', () => {
  let service: LendOrderService;
  let lendRepo: jest.Mocked<Repository<LendOrderEntity>>;
  let materialRepo: jest.Mocked<Repository<MaterialEntity>>;
  let stockLogRepo: jest.Mocked<Repository<StockLogEntity>>;
  let orderNoGenerator: jest.Mocked<OrderNoGenerator>;
  let queryRunner: jest.Mocked<QueryRunner>;
  let dataSource: jest.Mocked<DataSource>;

  const mockDate = new Date('2026-05-26');

  const createMockItem = (overrides: Partial<LendOrderItemEntity> = {}): LendOrderItemEntity => ({
    id: 'item-1',
    lendOrderId: 'order-1',
    materialId: 'mat-1',
    quantity: 5,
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
    totalQuantity: 5,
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
    name: 'Test Jewelry',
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

  beforeEach(async () => {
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
      createQueryBuilder: jest.fn(),
      softRemove: jest.fn(),
      findBy: jest.fn(),
    } as any;

    const lendItemRepo = {
      create: jest.fn(),
      save: jest.fn(),
      delete: jest.fn(),
    } as any;

    materialRepo = {
      findBy: jest.fn(),
      findOneBy: jest.fn(),
      update: jest.fn(),
      create: jest.fn(),
      save: jest.fn(),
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

  it('should complete full lifecycle: create → lend → partial return → full return', async () => {
    // Step 1: Create draft
    const material = createMockMaterial();
    materialRepo.findBy.mockResolvedValue([material]);
    orderNoGenerator.generate.mockResolvedValue('JC202605260001');

    const draftItem = createMockItem();
    const draftOrder = createMockOrder();
    lendRepo.create.mockReturnValue(draftOrder);
    lendRepo.save.mockResolvedValue(draftOrder);

    const created = await service.create({
      vendorId: 'vendor-1',
      warehouseId: 'warehouse-1',
      items: [{ materialId: 'mat-1', quantity: 5 }],
    } as any);

    expect(created.status).toBe('DRAFT');
    expect(created.lendNo).toMatch(/^JC\d{12}$/);
    expect(created.totalQuantity).toBe(5);

    // Step 2: Lend
    const lentOrder = createMockOrder({
      status: 'LENT',
      items: [createMockItem({ id: 'item-1', quantity: 5 })],
    });
    lendRepo.findOne.mockResolvedValueOnce(draftOrder);
    lendRepo.findOne.mockResolvedValueOnce(lentOrder);

    const afterLend = await service.lend('order-1');

    // Verify material updated to lent
    expect(queryRunner.manager.update).toHaveBeenCalledWith(
      MaterialEntity, 'mat-1', { status: 'lent' },
    );
    // Verify StockLog created for lend_out
    expect(stockLogRepo.create).toHaveBeenCalledWith(
      expect.objectContaining({
        materialId: 'mat-1',
        action: 'lend_out',
        quantity: -5,
        beforeStatus: 'in_stock',
        afterStatus: 'lent',
        remark: '借出: JC202605260001',
      }),
    );
    // Verify save order with LENT
    expect(queryRunner.manager.save).toHaveBeenCalledWith(
      LendOrderEntity,
      expect.objectContaining({ status: 'LENT' }),
    );
    expect(afterLend.status).toBe('LENT');

    // Step 3: Partial return (2 of 5)
    const partiallyReturnedItem = createMockItem({
      id: 'item-1',
      quantity: 5,
      returnedQuantity: 2,
      soldQuantity: 0,
    });
    const partiallyReturnedOrder = createMockOrder({
      status: 'PARTIALLY_RETURNED',
      returnedQuantity: 2,
      items: [partiallyReturnedItem],
    });

    lendRepo.findOne.mockResolvedValueOnce(lentOrder);
    lendRepo.findOne.mockResolvedValueOnce(partiallyReturnedOrder);

    const afterPartial = await service.returnItems('order-1', {
      items: [{ itemId: 'item-1', quantity: 2, soldQuantity: 0 }],
    } as any);

    // Verify material returned to in_stock for the returned qty
    expect(queryRunner.manager.update).toHaveBeenCalledWith(
      MaterialEntity, 'mat-1', { status: 'in_stock' },
    );
    // Verify StockLog for return
    expect(stockLogRepo.create).toHaveBeenCalledWith(
      expect.objectContaining({
        materialId: 'mat-1',
        action: 'lend_return',
        quantity: 2,
        beforeStatus: 'lent',
        afterStatus: 'in_stock',
        remark: '借出归还: JC202605260001',
      }),
    );
    expect(afterPartial.status).toBe('PARTIALLY_RETURNED');
    expect(afterPartial.returnedQuantity).toBe(2);

    // Step 4: Full return (remaining 3 of 5)
    const fullyReturnedItem = createMockItem({
      id: 'item-1',
      quantity: 5,
      returnedQuantity: 5,
      soldQuantity: 0,
    });
    const fullyReturnedOrder = createMockOrder({
      status: 'RETURNED',
      returnedQuantity: 5,
      items: [fullyReturnedItem],
      actualReturnDate: new Date(),
    });

    lendRepo.findOne.mockResolvedValueOnce(partiallyReturnedOrder);
    lendRepo.findOne.mockResolvedValueOnce(fullyReturnedOrder);

    const afterFullReturn = await service.returnItems('order-1', {
      items: [{ itemId: 'item-1', quantity: 3, soldQuantity: 0 }],
    } as any);

    expect(afterFullReturn.status).toBe('RETURNED');
    expect(afterFullReturn.returnedQuantity).toBe(5);
    expect(afterFullReturn.actualReturnDate).toBeDefined();

    // Verify StockLog created for each return action
    expect(stockLogRepo.create).toHaveBeenCalledTimes(3); // 1 lend_out + 2 returns
  });

  it('should handle return with partial sale conversion', async () => {
    // Create -> Lend -> Return with sale
    const lentOrder = createMockOrder({
      status: 'LENT',
      items: [createMockItem({ id: 'item-1', quantity: 5 })],
    });

    const soldItem = createMockItem({
      id: 'item-1',
      quantity: 5,
      returnedQuantity: 2,
      soldQuantity: 3,
      saleOrderId: 'sale-1',
    });
    const soldOrder = createMockOrder({
      status: 'RETURNED',
      returnedQuantity: 5,
      items: [soldItem],
      actualReturnDate: new Date(),
    });

    lendRepo.findOne.mockResolvedValueOnce(lentOrder);
    lendRepo.findOne.mockResolvedValueOnce(soldOrder);

    const result = await service.returnItems('order-1', {
      items: [{ itemId: 'item-1', quantity: 2, soldQuantity: 3, saleOrderId: 'sale-1' }],
    } as any);

    // Verify sold material status
    expect(queryRunner.manager.update).toHaveBeenCalledWith(
      MaterialEntity, 'mat-1', { status: 'sold' },
    );
    // Verify return material status
    expect(queryRunner.manager.update).toHaveBeenCalledWith(
      MaterialEntity, 'mat-1', { status: 'in_stock' },
    );

    // Verify StockLogs created for both return and sale
    expect(stockLogRepo.create).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'lend_return',
        quantity: 2,
      }),
    );
    expect(stockLogRepo.create).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'lend_to_sale',
        quantity: -3,
      }),
    );

    expect(result.status).toBe('RETURNED');
    expect(result.returnedQuantity).toBe(5);
  });

  it('should rollback entire lifecycle step on failure', async () => {
    const draftOrder = createMockOrder();
    lendRepo.findOne.mockResolvedValue(draftOrder);
    queryRunner.manager.update.mockRejectedValue(new Error('DB failure'));

    await expect(service.lend('order-1')).rejects.toThrow('DB failure');
    expect(queryRunner.rollbackTransaction).toHaveBeenCalled();
    expect(queryRunner.release).toHaveBeenCalled();
  });

  it('should prevent lend from non-DRAFT state', async () => {
    lendRepo.findOne.mockResolvedValue(createMockOrder({ status: 'LENT' }));
    await expect(service.lend('order-1')).rejects.toThrow(BadRequestException);
  });

  it('should prevent return from non-LENT/PARTIALLY_RETURNED state', async () => {
    lendRepo.findOne.mockResolvedValue(createMockOrder({ status: 'DRAFT' }));
    await expect(service.returnItems('order-1', {
      items: [{ itemId: 'item-1', quantity: 1, soldQuantity: 0 }],
    } as any)).rejects.toThrow(BadRequestException);
  });
});
