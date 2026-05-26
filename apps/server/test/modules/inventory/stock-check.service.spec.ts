import { Repository, DataSource } from 'typeorm';
import { NotFoundException, BadRequestException } from '@nestjs/common';
import { StockCheckService } from '@/modules/inventory/stock-check/stock-check.service';
import { StockCheckEntity } from '@/modules/inventory/stock-check/entities/stock-check.entity';
import { StockCheckItemEntity } from '@/modules/inventory/stock-check/entities/stock-check-item.entity';
import { MaterialEntity, StockLogEntity } from '@/modules/inventory/material/entities/material.entity';
import { OrderNoGenerator } from '@/common/services/order-no-generator';

describe('StockCheckService', () => {
  let service: StockCheckService;
  let checkRepo: jest.Mocked<Repository<StockCheckEntity>>;
  let checkItemRepo: jest.Mocked<Repository<StockCheckItemEntity>>;
  let materialRepo: jest.Mocked<Repository<MaterialEntity>>;
  let orderNoGenerator: jest.Mocked<OrderNoGenerator>;
  let dataSource: jest.Mocked<DataSource>;
  let queryRunner: any;
  let manager: any;

  const mockWarehouseId = 'wh-001';
  const mockCheckId = 'check-001';
  const mockCheckNo = 'PD202605260001';
  const mockMaterialId = 'mat-001';
  const mockBarcode = 'BRC001';

  const mockMaterial: any = {
    id: mockMaterialId,
    barcode: mockBarcode,
    name: '黄金项链',
    warehouseId: mockWarehouseId,
    status: 'in_stock',
    quantity: 1,
  };

  const mockCheckItem: any = {
    id: 'item-001',
    stockCheckId: mockCheckId,
    materialId: mockMaterialId,
    systemQuantity: 1,
    actualQuantity: 0,
    difference: 0,
    status: 'PENDING',
  };

  const mockCheck: any = {
    id: mockCheckId,
    checkNo: mockCheckNo,
    warehouseId: mockWarehouseId,
    status: 'DRAFT',
    totalItems: 1,
    checkedItems: 0,
    matchCount: 0,
    excessCount: 0,
    shortageCount: 0,
    notes: null,
    startedAt: null,
    completedAt: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  beforeEach(() => {
    manager = {
      findOne: jest.fn(),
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

    checkRepo = {
      create: jest.fn(),
      save: jest.fn(),
      findOne: jest.fn(),
      softRemove: jest.fn(),
      createQueryBuilder: jest.fn(),
    } as any;

    checkItemRepo = {
      create: jest.fn(),
      save: jest.fn(),
      findOne: jest.fn(),
      find: jest.fn(),
      count: jest.fn(),
    } as any;

    materialRepo = {
      find: jest.fn(),
      findOne: jest.fn(),
    } as any;

    orderNoGenerator = {
      generate: jest.fn(),
    } as any;

    dataSource = {
      createQueryRunner: jest.fn().mockReturnValue(queryRunner),
    } as any;

    service = new StockCheckService(
      checkRepo as any,
      checkItemRepo as any,
      materialRepo as any,
      orderNoGenerator as any,
      dataSource as any,
    );

    jest.clearAllMocks();
  });

  describe('create', () => {
    it('should create a stock check with PD-prefixed order number', async () => {
      checkRepo.findOne.mockResolvedValue(null);
      orderNoGenerator.generate.mockResolvedValue(mockCheckNo);
      materialRepo.find.mockResolvedValue([mockMaterial]);
      checkRepo.create.mockImplementation((data: any) => ({ ...mockCheck, ...data }));
      checkItemRepo.create.mockReturnValue(mockCheckItem);
      checkRepo.save.mockResolvedValue({ ...mockCheck, items: [mockCheckItem] });

      const result = await service.create({ warehouseId: mockWarehouseId });

      expect(orderNoGenerator.generate).toHaveBeenCalledWith('PD', 'yyyyMMdd', 4, 'stock_checks', 'check_no');
      expect(materialRepo.find).toHaveBeenCalledWith({
        where: { warehouseId: mockWarehouseId, status: 'in_stock' },
      });
      expect(result.checkNo).toMatch(/^PD\d{12}$/);
    });

    it('should reject when warehouse has an active (non-COMPLETED) check', async () => {
      checkRepo.findOne.mockResolvedValue(mockCheck);

      await expect(service.create({ warehouseId: mockWarehouseId })).rejects.toThrow(
        BadRequestException,
      );
    });

    it('should auto-load in-stock materials from warehouse as check items', async () => {
      checkRepo.findOne.mockResolvedValue(null);
      orderNoGenerator.generate.mockResolvedValue(mockCheckNo);
      const materials = [
        { ...mockMaterial, id: 'mat-1' },
        { ...mockMaterial, id: 'mat-2' },
      ];
      materialRepo.find.mockResolvedValue(materials);
      checkRepo.create.mockImplementation((data: any) => ({ ...mockCheck, ...data }));
      checkItemRepo.create.mockImplementation((data: any) => ({ id: 'item-new', ...data }));
      checkRepo.save.mockResolvedValue({ ...mockCheck, totalItems: 2, items: [{ id: 'item-1' }, { id: 'item-2' }] });

      const result = await service.create({ warehouseId: mockWarehouseId });

      expect(result.totalItems).toBe(2);
      expect(checkItemRepo.create).toHaveBeenCalledTimes(2);
    });
  });

  describe('startCounting', () => {
    it('should transition DRAFT → COUNTING', async () => {
      const draftCheck = { ...mockCheck, status: 'DRAFT' };
      checkRepo.findOne.mockResolvedValue(draftCheck);
      checkRepo.save.mockImplementation((e: any) => Promise.resolve({ ...e, status: 'COUNTING', startedAt: new Date() }));

      const result = await service.startCounting(mockCheckId);

      expect(result.status).toBe('COUNTING');
      expect(result.startedAt).toBeDefined();
    });

    it('should reject non-DRAFT status', async () => {
      checkRepo.findOne.mockResolvedValue({ ...mockCheck, status: 'COUNTING' });

      await expect(service.startCounting(mockCheckId)).rejects.toThrow(BadRequestException);
    });
  });

  describe('scanItem', () => {
    it('should record MATCH result when quantities are equal', async () => {
      checkRepo.findOne.mockResolvedValue({ ...mockCheck, status: 'COUNTING' });
      materialRepo.findOne.mockResolvedValue(mockMaterial);
      const item = { ...mockCheckItem, systemQuantity: 1 };
      checkItemRepo.findOne.mockResolvedValue(item);
      checkItemRepo.save.mockImplementation((e: any) => Promise.resolve(e));
      checkItemRepo.count.mockResolvedValue(1);
      checkRepo.save.mockImplementation((e: any) => Promise.resolve(e));

      await service.scanItem(mockCheckId, { barcode: mockBarcode, actualQuantity: 1 });

      expect(checkItemRepo.save).toHaveBeenCalledWith(
        expect.objectContaining({ actualQuantity: 1, difference: 0, status: 'MATCH' }),
      );
    });

    it('should record EXCESS result when actual > system', async () => {
      checkRepo.findOne.mockResolvedValue({ ...mockCheck, status: 'COUNTING' });
      materialRepo.findOne.mockResolvedValue(mockMaterial);
      const item = { ...mockCheckItem, systemQuantity: 1 };
      checkItemRepo.findOne.mockResolvedValue(item);
      checkItemRepo.save.mockImplementation((e: any) => Promise.resolve(e));
      checkItemRepo.count.mockResolvedValue(1);
      checkRepo.save.mockImplementation((e: any) => Promise.resolve(e));

      await service.scanItem(mockCheckId, { barcode: mockBarcode, actualQuantity: 3 });

      expect(checkItemRepo.save).toHaveBeenCalledWith(
        expect.objectContaining({ actualQuantity: 3, difference: 2, status: 'EXCESS' }),
      );
    });

    it('should record SHORTAGE result when actual < system', async () => {
      checkRepo.findOne.mockResolvedValue({ ...mockCheck, status: 'COUNTING' });
      materialRepo.findOne.mockResolvedValue(mockMaterial);
      const item = { ...mockCheckItem, systemQuantity: 1 };
      checkItemRepo.findOne.mockResolvedValue(item);
      checkItemRepo.save.mockImplementation((e: any) => Promise.resolve(e));
      checkItemRepo.count.mockResolvedValue(1);
      checkRepo.save.mockImplementation((e: any) => Promise.resolve(e));

      await service.scanItem(mockCheckId, { barcode: mockBarcode, actualQuantity: 0 });

      expect(checkItemRepo.save).toHaveBeenCalledWith(
        expect.objectContaining({ actualQuantity: 0, difference: -1, status: 'SHORTAGE' }),
      );
    });

    it('should reject scan when status is not COUNTING', async () => {
      checkRepo.findOne.mockResolvedValue({ ...mockCheck, status: 'DRAFT' });

      await expect(
        service.scanItem(mockCheckId, { barcode: mockBarcode, actualQuantity: 1 }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw when barcode is not found', async () => {
      checkRepo.findOne.mockResolvedValue({ ...mockCheck, status: 'COUNTING' });
      materialRepo.findOne.mockResolvedValue(null);

      await expect(
        service.scanItem(mockCheckId, { barcode: 'INVALID', actualQuantity: 1 }),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw when material is not in check scope', async () => {
      checkRepo.findOne.mockResolvedValue({ ...mockCheck, status: 'COUNTING' });
      materialRepo.findOne.mockResolvedValue(mockMaterial);
      checkItemRepo.findOne.mockResolvedValue(null);

      await expect(
        service.scanItem(mockCheckId, { barcode: mockBarcode, actualQuantity: 1 }),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('compare', () => {
    it('should transition COUNTING → COMPARING', async () => {
      checkRepo.findOne.mockResolvedValue({ ...mockCheck, status: 'COUNTING' });
      checkRepo.save.mockImplementation((e: any) => Promise.resolve({ ...e, status: 'COMPARING' }));

      const result = await service.compare(mockCheckId);

      expect(result.status).toBe('COMPARING');
    });

    it('should reject non-COUNTING status', async () => {
      checkRepo.findOne.mockResolvedValue({ ...mockCheck, status: 'DRAFT' });

      await expect(service.compare(mockCheckId)).rejects.toThrow(BadRequestException);
    });
  });

  describe('complete', () => {
    it('should transition COMPARING → COMPLETED and generate StockLog for differences', async () => {
      const comparingCheck = { ...mockCheck, status: 'COMPARING' };
      checkRepo.findOne
        .mockResolvedValueOnce(comparingCheck)
        .mockResolvedValueOnce({ ...comparingCheck, status: 'COMPLETED', completedAt: new Date() });

      const items = [
        { ...mockCheckItem, materialId: mockMaterialId, difference: 2, systemQuantity: 1, actualQuantity: 3 },
      ];
      checkItemRepo.find.mockResolvedValue(items);

      const mockMaterialEntity = { ...mockMaterial, quantity: 5 };
      manager.findOne.mockResolvedValue(mockMaterialEntity);
      manager.save.mockImplementation((e: any) => Promise.resolve(e));

      const result = await service.complete(mockCheckId);

      expect(queryRunner.connect).toHaveBeenCalled();
      expect(queryRunner.startTransaction).toHaveBeenCalled();
      expect(manager.findOne).toHaveBeenCalledWith(MaterialEntity, { where: { id: mockMaterialId } });
      expect(manager.save).toHaveBeenCalledWith(
        expect.objectContaining({ quantity: 7 }),
      );
      expect(manager.save).toHaveBeenCalledWith(
        expect.objectContaining({ status: 'COMPLETED' }),
      );
      expect(queryRunner.commitTransaction).toHaveBeenCalled();
      expect(result.status).toBe('COMPLETED');
      expect(result.completedAt).toBeDefined();
    });

    it('should skip items with zero difference', async () => {
      checkRepo.findOne.mockResolvedValue({ ...mockCheck, status: 'COMPARING' });
      checkRepo.findOne.mockResolvedValueOnce({ ...mockCheck, status: 'COMPARING' })
        .mockResolvedValueOnce({ ...mockCheck, status: 'COMPLETED', completedAt: new Date() });

      const items = [
        { ...mockCheckItem, difference: 0 },
      ];
      checkItemRepo.find.mockResolvedValue(items);
      manager.save.mockImplementation((e: any) => Promise.resolve(e));

      await service.complete(mockCheckId);

      expect(manager.findOne).not.toHaveBeenCalled();
      expect(queryRunner.commitTransaction).toHaveBeenCalled();
    });

    it('should rollback transaction on error', async () => {
      checkRepo.findOne.mockResolvedValue({ ...mockCheck, status: 'COMPARING' });
      checkItemRepo.find.mockRejectedValue(new Error('DB error'));

      await expect(service.complete(mockCheckId)).rejects.toThrow('DB error');

      expect(queryRunner.rollbackTransaction).toHaveBeenCalled();
      expect(queryRunner.release).toHaveBeenCalled();
    });

    it('should reject non-COMPARING status', async () => {
      checkRepo.findOne.mockResolvedValue({ ...mockCheck, status: 'DRAFT' });

      await expect(service.complete(mockCheckId)).rejects.toThrow(BadRequestException);
    });
  });

  describe('update', () => {
    it('should update notes for DRAFT check', async () => {
      checkRepo.findOne.mockResolvedValue({ ...mockCheck, status: 'DRAFT' });
      checkRepo.save.mockImplementation((e: any) => Promise.resolve(e));

      const result = await service.update(mockCheckId, { notes: 'updated notes' });

      expect(result.notes).toBe('updated notes');
    });

    it('should reject non-DRAFT status', async () => {
      checkRepo.findOne.mockResolvedValue({ ...mockCheck, status: 'COUNTING' });

      await expect(
        service.update(mockCheckId, { notes: 'test' }),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('remove', () => {
    it('should soft-delete a DRAFT check', async () => {
      checkRepo.findOne.mockResolvedValue({ ...mockCheck, status: 'DRAFT' });
      checkRepo.softRemove.mockResolvedValue({} as any);

      await service.remove(mockCheckId);

      expect(checkRepo.softRemove).toHaveBeenCalledWith(expect.objectContaining({ id: mockCheckId }));
    });

    it('should soft-delete a COMPLETED check', async () => {
      checkRepo.findOne.mockResolvedValue({ ...mockCheck, status: 'COMPLETED' });
      checkRepo.softRemove.mockResolvedValue({} as any);

      await service.remove(mockCheckId);

      expect(checkRepo.softRemove).toHaveBeenCalled();
    });

    it('should reject removal for COUNTING or COMPARING status', async () => {
      checkRepo.findOne.mockResolvedValue({ ...mockCheck, status: 'COUNTING' });

      await expect(service.remove(mockCheckId)).rejects.toThrow(BadRequestException);
    });
  });

  describe('findOne', () => {
    it('should return check with relations', async () => {
      checkRepo.findOne.mockResolvedValue(mockCheck);

      const result = await service.findOne(mockCheckId);

      expect(checkRepo.findOne).toHaveBeenCalledWith({
        where: { id: mockCheckId },
        relations: ['warehouse', 'items', 'items.material'],
      });
      expect(result).toEqual(mockCheck);
    });

    it('should throw NotFoundException when not found', async () => {
      checkRepo.findOne.mockResolvedValue(null);

      await expect(service.findOne('nonexistent')).rejects.toThrow(NotFoundException);
    });
  });

  describe('findAll', () => {
    it('should return paginated results', async () => {
      const mockQb: any = {
        leftJoinAndSelect: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        orderBy: jest.fn().mockReturnThis(),
        skip: jest.fn().mockReturnThis(),
        take: jest.fn().mockReturnThis(),
        getCount: jest.fn().mockResolvedValue(1),
        getMany: jest.fn().mockResolvedValue([mockCheck]),
      };
      checkRepo.createQueryBuilder.mockReturnValue(mockQb);

      const result = await service.findAll({ page: 1, pageSize: 10 } as any);

      expect(result.items).toEqual([mockCheck]);
      expect(result.total).toBe(1);
      expect(result.page).toBe(1);
    });

    it('should apply status and warehouseId filters', async () => {
      const mockQb: any = {
        leftJoinAndSelect: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        orderBy: jest.fn().mockReturnThis(),
        skip: jest.fn().mockReturnThis(),
        take: jest.fn().mockReturnThis(),
        getCount: jest.fn().mockResolvedValue(1),
        getMany: jest.fn().mockResolvedValue([mockCheck]),
      };
      checkRepo.createQueryBuilder.mockReturnValue(mockQb);

      await service.findAll({ status: 'DRAFT', warehouseId: mockWarehouseId } as any);

      expect(mockQb.andWhere).toHaveBeenCalledWith('sc.status = :status', { status: 'DRAFT' });
      expect(mockQb.andWhere).toHaveBeenCalledWith('sc.warehouseId = :warehouseId', { warehouseId: mockWarehouseId });
    });
  });
});
