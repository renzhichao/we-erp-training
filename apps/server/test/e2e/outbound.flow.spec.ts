import { Repository, DataSource, QueryRunner } from 'typeorm';
import { BadRequestException } from '@nestjs/common';
import { LendOrderService } from '@/modules/outbound/lend/lend-order.service';
import { LendOrderEntity } from '@/modules/outbound/lend/entities/lend-order.entity';
import { LendOrderItemEntity } from '@/modules/outbound/lend/entities/lend-order-item.entity';
import { ModifyOrderService } from '@/modules/outbound/modify/modify-order.service';
import { ModifyOrderEntity } from '@/modules/outbound/modify/entities/modify-order.entity';
import { DisposeOrderService } from '@/modules/outbound/dispose/dispose-order.service';
import { DisposeOrderEntity } from '@/modules/outbound/dispose/entities/dispose-order.entity';
import { DisposeOrderItemEntity } from '@/modules/outbound/dispose/entities/dispose-order-item.entity';
import { MaterialEntity, StockLogEntity } from '@/modules/inventory/material/entities/material.entity';
import { OrderNoGenerator } from '@/common/services/order-no-generator';

describe('Outbound Flow (E2E) — Lend → Modify → Dispose', () => {
  let lendService: LendOrderService;
  let modifyService: ModifyOrderService;
  let disposeService: DisposeOrderService;
  let lendRepo: jest.Mocked<Repository<LendOrderEntity>>;
  let lendItemRepo: jest.Mocked<Repository<LendOrderItemEntity>>;
  let modifyRepo: jest.Mocked<Repository<ModifyOrderEntity>>;
  let disposeRepo: jest.Mocked<Repository<DisposeOrderEntity>>;
  let disposeItemRepo: jest.Mocked<Repository<DisposeOrderItemEntity>>;
  let materialRepo: jest.Mocked<Repository<MaterialEntity>>;
  let stockLogRepo: jest.Mocked<Repository<StockLogEntity>>;
  let orderNoGenerator: jest.Mocked<OrderNoGenerator>;
  let queryRunner: jest.Mocked<QueryRunner>;
  let dataSource: jest.Mocked<DataSource>;

  const mockDate = new Date('2026-05-26');

  const createMaterial = (overrides: Partial<MaterialEntity> = {}): MaterialEntity => ({
    id: 'mat-out-1',
    materialCode: 'GOLD-NECKLACE-001',
    name: 'Gold Necklace',
    bigCateId: 'big-cate-1',
    smallCateId: 'small-cate-1',
    warehouseId: 'wh-out-1',
    quantity: 1,
    status: 'in_stock',
    version: 1,
    stockLogs: [],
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
        createQueryBuilder: jest.fn().mockReturnThis(),
        whereInIds: jest.fn().mockReturnThis(),
        setLock: jest.fn().mockReturnThis(),
        getMany: jest.fn(),
      } as any,
    } as any;

    dataSource = { createQueryRunner: jest.fn().mockReturnValue(queryRunner) } as any;

    lendRepo = {
      create: jest.fn(), save: jest.fn(), findOne: jest.fn(),
      createQueryBuilder: jest.fn(), softRemove: jest.fn(), findBy: jest.fn(),
    } as any;

    lendItemRepo = { create: jest.fn(), save: jest.fn(), delete: jest.fn() } as any;

    modifyRepo = {
      create: jest.fn(), save: jest.fn(), findOne: jest.fn(),
      findAndCount: jest.fn(), softRemove: jest.fn(),
    } as any;

    disposeRepo = {
      create: jest.fn(), save: jest.fn(), findOne: jest.fn(),
      findAndCount: jest.fn(), softRemove: jest.fn(), findBy: jest.fn(),
    } as any;

    disposeItemRepo = { create: jest.fn(), save: jest.fn(), delete: jest.fn() } as any;

    materialRepo = {
      findBy: jest.fn(), findOneBy: jest.fn(), update: jest.fn(),
      create: jest.fn(), save: jest.fn(),
    } as any;

    stockLogRepo = { create: jest.fn(), save: jest.fn() } as any;

    orderNoGenerator = {
      generate: jest.fn(),
      generateForPurchase: jest.fn(),
      generateForInbound: jest.fn(),
    } as any;

    lendService = new LendOrderService(
      lendRepo as any, lendItemRepo as any, materialRepo as any,
      stockLogRepo as any, dataSource as any, orderNoGenerator as any,
    );

    modifyService = new ModifyOrderService(
      modifyRepo as any, materialRepo as any, stockLogRepo as any,
      dataSource as any, orderNoGenerator as any,
    );

    disposeService = new DisposeOrderService(
      disposeRepo as any, disposeItemRepo as any, materialRepo as any,
      stockLogRepo as any, dataSource as any, orderNoGenerator as any,
    );

    jest.clearAllMocks();
  });

  describe('Lend — Full Lifecycle: Create → Lend → Partial Return → Full Return', () => {
    const material = createMaterial();
    let materialStatus = 'in_stock';

    beforeEach(() => {
      materialStatus = 'in_stock';
      materialRepo.findBy.mockResolvedValue([material]);
    });

    it('should create a draft lend order', async () => {
      orderNoGenerator.generate.mockResolvedValue('JC202605260001');
      const item: any = { materialId: 'mat-out-1', quantity: 5 };
      const draftOrder: any = {
        id: 'lend-flow-1', lendNo: 'JC202605260001',
        vendorId: 'vendor-out-1', warehouseId: 'wh-out-1',
        status: 'DRAFT', totalQuantity: 5, returnedQuantity: 0,
        items: [item], expectedReturnDate: undefined, notes: undefined,
        createdAt: mockDate, updatedAt: mockDate, deletedAt: undefined,
      };
      lendRepo.create.mockReturnValue(draftOrder);
      lendRepo.save.mockResolvedValue(draftOrder);

      const result = await lendService.create({
        vendorId: 'vendor-out-1', warehouseId: 'wh-out-1',
        items: [{ materialId: 'mat-out-1', quantity: 5 }],
      } as any);

      expect(result.status).toBe('DRAFT');
      expect(result.lendNo).toMatch(/^JC/);
      expect(result.totalQuantity).toBe(5);
    });

    it('should execute lend → material status LENT + StockLog', async () => {
      const itemEntity: any = {
        id: 'lend-item-1', lendOrderId: 'lend-flow-1',
        materialId: 'mat-out-1', quantity: 5,
        returnedQuantity: 0, soldQuantity: 0,
      };
      const draftOrder: any = {
        id: 'lend-flow-1', lendNo: 'JC202605260001',
        status: 'DRAFT', totalQuantity: 5, returnedQuantity: 0,
        vendorId: 'vendor-out-1', warehouseId: 'wh-out-1',
        items: [itemEntity],
      };
      lendRepo.findOne.mockResolvedValueOnce(draftOrder);

      queryRunner.manager.update.mockImplementation((_entity: any, _id: string, data: any) => {
        if (data.status) materialStatus = data.status;
        return Promise.resolve({ affected: 1 });
      });
      queryRunner.manager.save.mockImplementation((_entity: any, data?: any) => {
        const obj = data || _entity;
        if (obj && obj.status === 'LENT') return Promise.resolve(obj);
        return Promise.resolve(obj);
      });
      stockLogRepo.create.mockImplementation((e: any) => ({ id: 'log-lend', ...e }));

      lendRepo.findOne.mockResolvedValueOnce({
        ...draftOrder, status: 'LENT',
      });

      const result = await lendService.lend('lend-flow-1');

      expect(queryRunner.manager.update).toHaveBeenCalledWith(
        MaterialEntity, 'mat-out-1', { status: 'lent' },
      );
      expect(stockLogRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({
          materialId: 'mat-out-1', action: 'lend_out', quantity: -5,
          beforeStatus: 'in_stock', afterStatus: 'lent',
        }),
      );
      expect(queryRunner.manager.save).toHaveBeenCalledWith(
        LendOrderEntity, expect.objectContaining({ status: 'LENT' }),
      );
      expect(result.status).toBe('LENT');
    });

    it('should process partial return → PARTIALLY_RETURNED + material back to IN_STOCK', async () => {
      const itemEntity: any = {
        id: 'lend-item-1', lendOrderId: 'lend-flow-1',
        materialId: 'mat-out-1', quantity: 5,
        returnedQuantity: 0, soldQuantity: 0,
      };
      const lentOrder: any = {
        id: 'lend-flow-1', lendNo: 'JC202605260001',
        status: 'LENT', totalQuantity: 5, returnedQuantity: 0,
        vendorId: 'vendor-out-1', warehouseId: 'wh-out-1',
        items: [itemEntity],
      };
      lendRepo.findOne
        .mockResolvedValueOnce(lentOrder)
        .mockResolvedValueOnce({
          ...lentOrder, status: 'PARTIALLY_RETURNED', returnedQuantity: 2,
          items: [{ ...itemEntity, returnedQuantity: 2 }],
        });

      queryRunner.manager.update.mockImplementation((_entity: any, _id: string, data: any) => {
        if (data.status) materialStatus = data.status;
        return Promise.resolve({ affected: 1 });
      });
      queryRunner.manager.save.mockImplementation((obj: any) => Promise.resolve(obj));
      stockLogRepo.create.mockImplementation((e: any) => ({ id: 'log-return', ...e }));

      const result = await lendService.returnItems('lend-flow-1', {
        items: [{ itemId: 'lend-item-1', quantity: 2, soldQuantity: 0 }],
      } as any);

      expect(queryRunner.manager.update).toHaveBeenCalledWith(
        MaterialEntity, 'mat-out-1', { status: 'in_stock' },
      );
      expect(stockLogRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({ action: 'lend_return', quantity: 2 }),
      );
      expect(result.status).toBe('PARTIALLY_RETURNED');
      expect(result.returnedQuantity).toBe(2);
    });

    it('should process full return → RETURNED + actualReturnDate set', async () => {
      const itemEntity: any = {
        id: 'lend-item-1', lendOrderId: 'lend-flow-1',
        materialId: 'mat-out-1', quantity: 5,
        returnedQuantity: 2, soldQuantity: 0,
      };
      const partialOrder: any = {
        id: 'lend-flow-1', lendNo: 'JC202605260001',
        status: 'PARTIALLY_RETURNED', totalQuantity: 5, returnedQuantity: 2,
        vendorId: 'vendor-out-1', warehouseId: 'wh-out-1',
        items: [itemEntity],
      };
      lendRepo.findOne
        .mockResolvedValueOnce(partialOrder)
        .mockResolvedValueOnce({
          ...partialOrder, status: 'RETURNED', returnedQuantity: 5,
          actualReturnDate: new Date(),
          items: [{ ...itemEntity, returnedQuantity: 5 }],
        });

      queryRunner.manager.save.mockImplementation((obj: any) => Promise.resolve(obj));
      stockLogRepo.create.mockImplementation((e: any) => ({ id: 'log-return-2', ...e }));

      const result = await lendService.returnItems('lend-flow-1', {
        items: [{ itemId: 'lend-item-1', quantity: 3, soldQuantity: 0 }],
      } as any);

      expect(result.status).toBe('RETURNED');
      expect(result.returnedQuantity).toBe(5);
      expect(result.actualReturnDate).toBeDefined();
    });

    it('should handle lend-to-sale conversion', async () => {
      const itemEntity: any = {
        id: 'lend-item-2', lendOrderId: 'lend-flow-2',
        materialId: 'mat-out-1', quantity: 5,
        returnedQuantity: 0, soldQuantity: 0,
      };
      const lentOrder: any = {
        id: 'lend-flow-2', lendNo: 'JC202605260002',
        status: 'LENT', totalQuantity: 5, returnedQuantity: 0,
        vendorId: 'vendor-out-1', warehouseId: 'wh-out-1',
        items: [itemEntity],
      };
      lendRepo.findOne
        .mockResolvedValueOnce(lentOrder)
        .mockResolvedValueOnce({
          ...lentOrder, status: 'RETURNED', returnedQuantity: 5,
          actualReturnDate: new Date(),
          items: [{ ...itemEntity, returnedQuantity: 2, soldQuantity: 3, saleOrderId: 'sale-1' }],
        });

      queryRunner.manager.save.mockImplementation((obj: any) => Promise.resolve(obj));
      stockLogRepo.create.mockImplementation((e: any) => ({ id: 'log-convert', ...e }));

      const result = await lendService.returnItems('lend-flow-2', {
        items: [{ itemId: 'lend-item-2', quantity: 2, soldQuantity: 3, saleOrderId: 'sale-1' }],
      } as any);

      expect(queryRunner.manager.update).toHaveBeenCalledWith(
        MaterialEntity, 'mat-out-1', { status: 'sold' },
      );
      expect(queryRunner.manager.update).toHaveBeenCalledWith(
        MaterialEntity, 'mat-out-1', { status: 'in_stock' },
      );
      expect(stockLogRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({ action: 'lend_return', quantity: 2 }),
      );
      expect(stockLogRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({ action: 'lend_to_sale', quantity: -3 }),
      );
      expect(result.status).toBe('RETURNED');
    });

    it('should rollback on lend failure', async () => {
      lendRepo.findOne.mockResolvedValue({
        id: 'lend-flow-err', status: 'DRAFT', items: [{ id: 'i1', materialId: 'mat-out-1', quantity: 1 }],
      } as any);
      queryRunner.manager.update.mockRejectedValue(new BadRequestException('DB error'));

      await expect(lendService.lend('lend-flow-err')).rejects.toThrow();
      expect(queryRunner.rollbackTransaction).toHaveBeenCalled();
    });

    it('should prevent lend from non-DRAFT', async () => {
      lendRepo.findOne.mockResolvedValue({
        id: 'lend-flow-x', status: 'LENT', items: [],
      } as any);

      await expect(lendService.lend('lend-flow-x')).rejects.toThrow(BadRequestException);
    });

    it('should prevent return from non-LENT/PARTIALLY_RETURNED', async () => {
      lendRepo.findOne.mockResolvedValue({
        id: 'lend-flow-x', status: 'DRAFT', items: [],
      } as any);

      await expect(
        lendService.returnItems('lend-flow-x', { items: [] } as any),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('Modify — Lifecycle: Create → Start → Complete', () => {
    const originalMaterial = createMaterial();

    it('should create a draft modify order', async () => {
      materialRepo.findOneBy.mockResolvedValue(originalMaterial);
      orderNoGenerator.generate.mockResolvedValue('GK202605260001');
      const entity: any = {
        id: 'modify-flow-1', modifyNo: 'GK202605260001',
        originalMaterialId: 'mat-out-1', newMaterialId: undefined,
        status: 'DRAFT', cost: 500, notes: 'Redesign',
        createdAt: mockDate, updatedAt: mockDate,
      };
      modifyRepo.create.mockReturnValue(entity);
      modifyRepo.save.mockResolvedValue(entity);

      const result = await modifyService.create({
        originalMaterialId: 'mat-out-1', cost: 500, notes: 'Redesign',
      } as any);

      expect(result.status).toBe('DRAFT');
      expect(result.modifyNo).toMatch(/^GK/);
      expect(result.originalMaterialId).toBe('mat-out-1');
    });

    it('should start modify → material status MODIFYING', async () => {
      modifyRepo.findOne.mockResolvedValue({
        id: 'modify-flow-1', status: 'DRAFT', originalMaterialId: 'mat-out-1',
      } as any);
      materialRepo.findOneBy.mockResolvedValue(originalMaterial);
      modifyRepo.save.mockImplementation((e: any) => Promise.resolve({
        ...e, status: 'PROCESSING',
      }));

      const result = await modifyService.startModify('modify-flow-1');

      expect(materialRepo.update).toHaveBeenCalledWith('mat-out-1', { status: 'modifying' });
      expect(result.status).toBe('PROCESSING');
    });

    it('should complete modify → new material created + StockLogs', async () => {
      modifyRepo.findOne
        .mockResolvedValueOnce({
          id: 'modify-flow-1', status: 'PROCESSING', modifyNo: 'GK202605260001',
          originalMaterialId: 'mat-out-1',
        } as any)
        .mockResolvedValueOnce({
          id: 'modify-flow-1', status: 'COMPLETED', modifyNo: 'GK202605260001',
          newMaterialId: 'new-mat-out-1', originalMaterialId: 'mat-out-1',
        } as any);

      queryRunner.manager.findOne.mockResolvedValue(originalMaterial);
      const newMaterial = createMaterial({ id: 'new-mat-out-1', name: 'New Design' });
      materialRepo.create.mockReturnValue(newMaterial);
      queryRunner.manager.save.mockResolvedValue(newMaterial);
      stockLogRepo.create.mockReturnValue({} as any);

      const result = await modifyService.completeModify('modify-flow-1', {
        newName: 'New Design', cost: 600,
      } as any);

      expect(materialRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({
          name: 'New Design', status: 'in_stock',
          barcode: 'MOD-GK202605260001',
        }),
      );
      expect(stockLogRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({ action: 'modify_out' }),
      );
      expect(stockLogRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({ action: 'modify_in' }),
      );
      expect(queryRunner.commitTransaction).toHaveBeenCalled();
      expect(result.status).toBe('COMPLETED');
      expect(result.newMaterialId).toBe('new-mat-out-1');
    });

    it('should rollback completeModify on failure', async () => {
      modifyRepo.findOne.mockResolvedValue({
        id: 'modify-flow-err', status: 'PROCESSING', originalMaterialId: 'mat-out-1',
      } as any);
      queryRunner.manager.findOne.mockRejectedValue(new Error('DB error'));

      await expect(
        modifyService.completeModify('modify-flow-err', {} as any),
      ).rejects.toThrow('DB error');
      expect(queryRunner.rollbackTransaction).toHaveBeenCalled();
    });
  });

  describe('Dispose — Lifecycle: Create → Confirm', () => {
    const material = createMaterial();

    it('should create a draft dispose order', async () => {
      materialRepo.findBy.mockResolvedValue([material]);
      orderNoGenerator.generate.mockResolvedValue('CZ202605260001');
      const itemEntity: any = {
        id: 'disp-item-1', materialId: 'mat-out-1', quantity: 1,
        unitPrice: undefined, totalPrice: undefined,
      };
      const entity: any = {
        id: 'disp-flow-1', disposeNo: 'CZ202605260001',
        warehouseId: 'wh-out-1', disposeType: 'SCRAP',
        status: 'DRAFT', totalAmount: undefined, items: [itemEntity],
        notes: undefined, createdAt: mockDate, updatedAt: mockDate,
      };
      disposeItemRepo.create.mockReturnValue(itemEntity);
      disposeRepo.create.mockReturnValue(entity);
      disposeRepo.save.mockResolvedValue(entity);

      const result = await disposeService.create({
        warehouseId: 'wh-out-1', disposeType: 'SCRAP',
        items: [{ materialId: 'mat-out-1', quantity: 1 }],
      } as any);

      expect(result.status).toBe('DRAFT');
      expect(result.disposeNo).toMatch(/^CZ/);
      expect(result.disposeType).toBe('SCRAP');
    });

    it('should confirm dispose → material status DISPOSED + StockLog', async () => {
      const item: any = { id: 'disp-item-1', materialId: 'mat-out-1', quantity: 1 };
      disposeRepo.findOne
        .mockResolvedValueOnce({
          id: 'disp-flow-1', disposeNo: 'CZ202605260001',
          disposeType: 'SCRAP', status: 'DRAFT', items: [item],
        } as any)
        .mockResolvedValueOnce({
          id: 'disp-flow-1', disposeNo: 'CZ202605260001',
          disposeType: 'SCRAP', status: 'CONFIRMED', items: [item],
        } as any);

      (queryRunner.manager.createQueryBuilder().getMany as jest.Mock).mockResolvedValue([material]);
      stockLogRepo.create.mockReturnValue({} as any);

      const result = await disposeService.confirm('disp-flow-1');

      expect(queryRunner.manager.update).toHaveBeenCalledWith(
        MaterialEntity, 'mat-out-1', { status: 'disposed' },
      );
      expect(stockLogRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({
          materialId: 'mat-out-1', action: 'dispose', quantity: -1,
          beforeStatus: 'in_stock', afterStatus: 'disposed',
        }),
      );
      expect(queryRunner.commitTransaction).toHaveBeenCalled();
      expect(result.status).toBe('CONFIRMED');
    });

    it('should confirm discount disposal type with totalAmount', async () => {
      materialRepo.findBy.mockResolvedValue([material]);
      orderNoGenerator.generate.mockResolvedValue('CZ202605260002');

      disposeItemRepo.create.mockReturnValue({
        materialId: 'mat-out-1', quantity: 2, unitPrice: 1500, totalPrice: 3000,
      } as any);
      disposeRepo.create.mockReturnValue({
        id: 'disp-flow-2', disposeNo: 'CZ202605260002',
        disposeType: 'DISCOUNT', totalAmount: 3000,
      } as any);
      disposeRepo.save.mockImplementation((e: any) => Promise.resolve(e));

      const created = await disposeService.create({
        warehouseId: 'wh-out-1', disposeType: 'DISCOUNT',
        items: [{ materialId: 'mat-out-1', quantity: 2, unitPrice: 1500 }],
      } as any);

      expect(created.totalAmount).toBe(3000);
    });

    it('should reject confirm on non-DRAFT', async () => {
      disposeRepo.findOne.mockResolvedValue({
        id: 'disp-flow-x', status: 'CONFIRMED',
      } as any);

      await expect(disposeService.confirm('disp-flow-x')).rejects.toThrow(BadRequestException);
    });

    it('should reject confirm with no items', async () => {
      disposeRepo.findOne.mockResolvedValue({
        id: 'disp-flow-x', status: 'DRAFT', items: [],
      } as any);

      await expect(disposeService.confirm('disp-flow-x')).rejects.toThrow(BadRequestException);
    });
  });
});
