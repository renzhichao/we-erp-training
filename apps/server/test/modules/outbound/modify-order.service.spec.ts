import { Repository, DataSource, QueryRunner } from 'typeorm';
import { NotFoundException, BadRequestException } from '@nestjs/common';
import { ModifyOrderService } from '@/modules/outbound/modify/modify-order.service';
import { ModifyOrderEntity } from '@/modules/outbound/modify/entities/modify-order.entity';
import { MaterialEntity, StockLogEntity } from '@/modules/inventory/material/entities/material.entity';
import { OrderNoGenerator } from '@/common/services/order-no-generator';

describe('ModifyOrderService', () => {
  let service: ModifyOrderService;
  let modifyRepo: jest.Mocked<Repository<ModifyOrderEntity>>;
  let materialRepo: jest.Mocked<Repository<MaterialEntity>>;
  let stockLogRepo: jest.Mocked<Repository<StockLogEntity>>;
  let dataSource: jest.Mocked<DataSource>;
  let orderNoGenerator: jest.Mocked<OrderNoGenerator>;
  let queryRunner: jest.Mocked<QueryRunner>;

  const mockDate = new Date('2026-05-26');

  const createMockOrder = (overrides: Partial<ModifyOrderEntity> = {}): ModifyOrderEntity => ({
    id: 'modify-1',
    modifyNo: 'GK202605260001',
    originalMaterialId: 'mat-1',
    newMaterialId: undefined,
    status: 'DRAFT',
    cost: undefined,
    notes: undefined,
    createdAt: mockDate,
    updatedAt: mockDate,
    deletedAt: undefined as any,
    ...overrides,
  });

  const createMockMaterial = (overrides: Partial<MaterialEntity> = {}): MaterialEntity => ({
    id: 'mat-1',
    materialCode: 'Z-J-001',
    barcode: undefined,
    name: 'Original Jewelry',
    bigCateId: 'big-cate-1',
    smallCateId: 'small-cate-1',
    styleId: 'style-1',
    warehouseId: 'warehouse-1',
    quantity: 1,
    weight: 10.5,
    goldWeight: 8.2,
    stoneWeight: 1.3,
    costPrice: 5000,
    salePrice: 8000,
    tagPrice: 10000,
    certNo: 'CERT-001',
    material: 'Gold',
    location: 'A-01',
    status: 'in_stock',
    imageUrl: 'https://example.com/img.jpg',
    attributes: { color: 'yellow' },
    supplierId: 'supplier-1',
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
        findOneBy: jest.fn(),
      } as any,
    } as any;

    dataSource = {
      createQueryRunner: jest.fn().mockReturnValue(queryRunner),
    } as any;

    modifyRepo = {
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

    service = new ModifyOrderService(
      modifyRepo as any,
      materialRepo as any,
      stockLogRepo as any,
      dataSource as any,
      orderNoGenerator as any,
    );

    jest.clearAllMocks();
  });

  describe('create', () => {
    it('should create a draft modify order with GK prefix', async () => {
      const dto = { originalMaterialId: 'mat-1', cost: 500, notes: 'Redesign' };

      const material = createMockMaterial();
      materialRepo.findOneBy.mockResolvedValue(material);
      orderNoGenerator.generate.mockResolvedValue('GK202605260001');

      const entity = createMockOrder();
      modifyRepo.create.mockReturnValue(entity);
      modifyRepo.save.mockResolvedValue(entity);

      const result = await service.create(dto as any);

      expect(orderNoGenerator.generate).toHaveBeenCalledWith(
        'GK', 'yyyyMMdd', 4, 'modify_orders', 'modify_no',
      );
      expect(materialRepo.findOneBy).toHaveBeenCalledWith({ id: 'mat-1' });
      expect(modifyRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({
          modifyNo: 'GK202605260001',
          originalMaterialId: 'mat-1',
          cost: 500,
          notes: 'Redesign',
          status: 'DRAFT',
        }),
      );
      expect(modifyRepo.save).toHaveBeenCalledWith(entity);
      expect(result).toEqual(entity);
    });

    it('should throw when original material does not exist', async () => {
      materialRepo.findOneBy.mockResolvedValue(null);

      await expect(service.create({ originalMaterialId: 'nonexistent' } as any)).rejects.toThrow(NotFoundException);
    });

    it('should throw when original material is not in_stock', async () => {
      materialRepo.findOneBy.mockResolvedValue(createMockMaterial({ status: 'sold' }));

      await expect(service.create({ originalMaterialId: 'mat-1' } as any)).rejects.toThrow(BadRequestException);
    });

    it('should generate modify no with GK prefix', async () => {
      materialRepo.findOneBy.mockResolvedValue(createMockMaterial());
      orderNoGenerator.generate.mockResolvedValue('GK202605260001');

      const entity = createMockOrder();
      modifyRepo.create.mockReturnValue(entity);
      modifyRepo.save.mockResolvedValue(entity);

      const result = await service.create({ originalMaterialId: 'mat-1' } as any);

      expect(result.modifyNo).toMatch(/^GK\d{12}$/);
    });
  });

  describe('findAll', () => {
    it('should return paginated results', async () => {
      const entity = createMockOrder();
      modifyRepo.findAndCount.mockResolvedValue([[entity], 1]);

      const result = await service.findAll({ page: 1, pageSize: 10 } as any);

      expect(result).toEqual({ items: [entity], total: 1, page: 1, pageSize: 10 });
    });

    it('should filter by status', async () => {
      modifyRepo.findAndCount.mockResolvedValue([[], 0]);

      await service.findAll({ page: 1, pageSize: 10, status: 'PROCESSING' } as any);

      expect(modifyRepo.findAndCount).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { status: 'PROCESSING' },
        }),
      );
    });

    it('should search by keyword', async () => {
      modifyRepo.findAndCount.mockResolvedValue([[], 0]);

      await service.findAll({ page: 1, pageSize: 10, keyword: 'GK2026' } as any);

      expect(modifyRepo.findAndCount).toHaveBeenCalledWith(
        expect.objectContaining({
          where: [{ status: undefined, modifyNo: expect.any(Object) }],
        }),
      );
    });
  });

  describe('findOne', () => {
    it('should return modify order', async () => {
      const entity = createMockOrder();
      modifyRepo.findOne.mockResolvedValue(entity);

      const result = await service.findOne('modify-1');

      expect(modifyRepo.findOne).toHaveBeenCalledWith({ where: { id: 'modify-1' } });
      expect(result).toEqual(entity);
    });

    it('should throw when not found', async () => {
      modifyRepo.findOne.mockResolvedValue(null);

      await expect(service.findOne('nonexistent')).rejects.toThrow(NotFoundException);
    });
  });

  describe('update', () => {
    it('should update a draft order', async () => {
      const entity = createMockOrder();
      modifyRepo.findOne.mockResolvedValue(entity);
      modifyRepo.save.mockImplementation((e: any) => Promise.resolve(e));

      const result = await service.update('modify-1', { cost: 800 } as any);

      expect(result.cost).toBe(800);
    });

    it('should reject update on non-draft', async () => {
      modifyRepo.findOne.mockResolvedValue(createMockOrder({ status: 'PROCESSING' }));

      await expect(service.update('modify-1', { cost: 800 } as any)).rejects.toThrow(BadRequestException);
    });
  });

  describe('remove', () => {
    it('should soft delete draft', async () => {
      const entity = createMockOrder();
      modifyRepo.findOne.mockResolvedValue(entity);
      modifyRepo.softRemove.mockResolvedValue(entity as any);

      const result = await service.remove('modify-1');

      expect(modifyRepo.softRemove).toHaveBeenCalledWith(entity);
      expect(result).toEqual({ success: true });
    });

    it('should reject delete on non-draft', async () => {
      modifyRepo.findOne.mockResolvedValue(createMockOrder({ status: 'COMPLETED' }));

      await expect(service.remove('modify-1')).rejects.toThrow(BadRequestException);
    });
  });

  describe('startModify', () => {
    it('should set status to PROCESSING and update material to modifying', async () => {
      const entity = createMockOrder({ status: 'DRAFT' });
      const material = createMockMaterial({ status: 'in_stock' });

      modifyRepo.findOne.mockResolvedValue(entity);
      materialRepo.findOneBy.mockResolvedValue(material);
      modifyRepo.save.mockImplementation((e: any) => Promise.resolve(e));

      const result = await service.startModify('modify-1');

      expect(materialRepo.update).toHaveBeenCalledWith('mat-1', { status: 'modifying' });
      expect(modifyRepo.save).toHaveBeenCalledWith(
        expect.objectContaining({ status: 'PROCESSING' }),
      );
      expect(result.status).toBe('PROCESSING');
    });

    it('should throw when order not DRAFT', async () => {
      modifyRepo.findOne.mockResolvedValue(createMockOrder({ status: 'PROCESSING' }));

      await expect(service.startModify('modify-1')).rejects.toThrow(BadRequestException);
      await expect(service.startModify('modify-1')).rejects.toThrow('只有草稿状态的改款单可以开始改款');
    });

    it('should throw when original material not found', async () => {
      const entity = createMockOrder({ status: 'DRAFT' });
      modifyRepo.findOne.mockResolvedValue(entity);
      materialRepo.findOneBy.mockResolvedValue(null);

      await expect(service.startModify('modify-1')).rejects.toThrow(NotFoundException);
    });

    it('should throw when original material not in_stock', async () => {
      const entity = createMockOrder({ status: 'DRAFT' });
      modifyRepo.findOne.mockResolvedValue(entity);
      materialRepo.findOneBy.mockResolvedValue(createMockMaterial({ status: 'sold' }));

      await expect(service.startModify('modify-1')).rejects.toThrow(BadRequestException);
    });
  });

  describe('completeModify', () => {
    it('should create new material and complete the modify', async () => {
      const entity = createMockOrder({ status: 'PROCESSING', originalMaterialId: 'mat-1' });
      const originalMaterial = createMockMaterial();

      modifyRepo.findOne
        .mockResolvedValueOnce(entity)
        .mockResolvedValueOnce({
          ...entity,
          status: 'COMPLETED',
          newMaterialId: 'new-mat-1',
        });

      queryRunner.manager.findOne.mockResolvedValue(originalMaterial);

      const newMaterial = createMockMaterial({ id: 'new-mat-1', name: 'New Design' });
      materialRepo.create.mockReturnValue(newMaterial);
      queryRunner.manager.save.mockResolvedValue(newMaterial);
      stockLogRepo.create.mockReturnValue({} as any);

      const dto = { newName: 'New Design', cost: 600 };
      const result = await service.completeModify('modify-1', dto as any);

      expect(materialRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({
          name: 'New Design',
          bigCateId: 'big-cate-1',
          smallCateId: 'small-cate-1',
          warehouseId: 'warehouse-1',
          status: 'in_stock',
          barcode: 'MOD-GK202605260001',
          material: 'Gold',
          weight: 10.5,
          goldWeight: 8.2,
          stoneWeight: 1.3,
          costPrice: 5000,
          salePrice: 8000,
          tagPrice: 10000,
          certNo: 'CERT-001',
          location: 'A-01',
          imageUrl: 'https://example.com/img.jpg',
          attributes: { color: 'yellow' },
          supplierId: 'supplier-1',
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
      expect(result.newMaterialId).toBe('new-mat-1');
    });

    it('should inherit style from original when newStyleId not provided', async () => {
      const entity = createMockOrder({ status: 'PROCESSING', originalMaterialId: 'mat-1' });
      const originalMaterial = createMockMaterial();

      modifyRepo.findOne
        .mockResolvedValueOnce(entity)
        .mockResolvedValueOnce({
          ...entity,
          status: 'COMPLETED',
          newMaterialId: 'new-mat-1',
        });

      queryRunner.manager.findOne.mockResolvedValue(originalMaterial);

      const newMaterial = createMockMaterial({ id: 'new-mat-1' });
      materialRepo.create.mockReturnValue(newMaterial);
      queryRunner.manager.save.mockResolvedValue(newMaterial);
      stockLogRepo.create.mockReturnValue({} as any);

      await service.completeModify('modify-1', { newName: 'New' } as any);

      expect(materialRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({ styleId: 'style-1' }),
      );
    });

    it('should use new style when provided', async () => {
      const entity = createMockOrder({ status: 'PROCESSING', originalMaterialId: 'mat-1' });
      const originalMaterial = createMockMaterial();

      modifyRepo.findOne
        .mockResolvedValueOnce(entity)
        .mockResolvedValueOnce({
          ...entity,
          status: 'COMPLETED',
          newMaterialId: 'new-mat-1',
        });

      queryRunner.manager.findOne.mockResolvedValue(originalMaterial);

      const newMaterial = createMockMaterial({ id: 'new-mat-1' });
      materialRepo.create.mockReturnValue(newMaterial);
      queryRunner.manager.save.mockResolvedValue(newMaterial);
      stockLogRepo.create.mockReturnValue({} as any);

      await service.completeModify('modify-1', { newStyleId: 'new-style-1', newName: 'New' } as any);

      expect(materialRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({ styleId: 'new-style-1' }),
      );
    });

    it('should throw when order not PROCESSING', async () => {
      modifyRepo.findOne.mockResolvedValue(createMockOrder({ status: 'DRAFT' }));

      await expect(service.completeModify('modify-1', {} as any)).rejects.toThrow(BadRequestException);
      await expect(service.completeModify('modify-1', {} as any)).rejects.toThrow('只有进行中的改款可以完成');
    });

    it('should throw when original material not found in transaction', async () => {
      const entity = createMockOrder({ status: 'PROCESSING', originalMaterialId: 'mat-1' });
      modifyRepo.findOne.mockResolvedValue(entity);
      queryRunner.manager.findOne.mockResolvedValue(null);

      await expect(service.completeModify('modify-1', {} as any)).rejects.toThrow(NotFoundException);
      expect(queryRunner.rollbackTransaction).toHaveBeenCalled();
    });

    it('should rollback transaction on error', async () => {
      const entity = createMockOrder({ status: 'PROCESSING', originalMaterialId: 'mat-1' });
      modifyRepo.findOne.mockResolvedValue(entity);
      queryRunner.manager.findOne.mockRejectedValue(new Error('DB error'));

      await expect(service.completeModify('modify-1', {} as any)).rejects.toThrow('DB error');
      expect(queryRunner.rollbackTransaction).toHaveBeenCalled();
      expect(queryRunner.release).toHaveBeenCalled();
    });
  });
});
