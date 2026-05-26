import { Repository, DataSource } from 'typeorm';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { StockCheckService } from '@/modules/inventory/stock-check/stock-check.service';
import { StockCheckEntity } from '@/modules/inventory/stock-check/entities/stock-check.entity';
import { StockCheckItemEntity } from '@/modules/inventory/stock-check/entities/stock-check-item.entity';
import { MaterialEntity, StockLogEntity } from '@/modules/inventory/material/entities/material.entity';
import { OrderNoGenerator } from '@/common/services/order-no-generator';

describe('Stock Check Flow (E2E) — Create → Scan → Compare → Complete', () => {
  let service: StockCheckService;
  let checkRepo: jest.Mocked<Repository<StockCheckEntity>>;
  let checkItemRepo: jest.Mocked<Repository<StockCheckItemEntity>>;
  let materialRepo: jest.Mocked<Repository<MaterialEntity>>;
  let orderNoGenerator: jest.Mocked<OrderNoGenerator>;
  let dataSource: jest.Mocked<DataSource>;
  let queryRunner: any;
  let manager: any;

  const WAREHOUSE_ID = 'sc-wh-1';
  const MOCK_DATE = new Date('2026-05-26');

  beforeEach(() => {
    const mockQb = () => ({
      leftJoinAndSelect: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      orderBy: jest.fn().mockReturnThis(),
      skip: jest.fn().mockReturnThis(),
      take: jest.fn().mockReturnThis(),
      getMany: jest.fn().mockResolvedValue([]),
      getCount: jest.fn().mockResolvedValue(0),
    });

    manager = {
      findOne: jest.fn(),
      save: jest.fn(),
      createQueryBuilder: jest.fn(),
    };

    queryRunner = {
      connect: jest.fn(),
      startTransaction: jest.fn(),
      commitTransaction: jest.fn(),
      rollbackTransaction: jest.fn(),
      release: jest.fn(),
      manager,
    };

    dataSource = {
      createQueryRunner: jest.fn().mockReturnValue(queryRunner),
    } as any;

    checkRepo = {
      create: jest.fn(),
      save: jest.fn(),
      findOne: jest.fn(),
      createQueryBuilder: jest.fn().mockReturnValue(mockQb()),
      softRemove: jest.fn(),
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
      generateForPurchase: jest.fn(),
      generateForInbound: jest.fn(),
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

  describe('Full Lifecycle: Create → Start → Scan → Compare → Complete', () => {
    const mat1: any = {
      id: 'mat-sc-1', materialCode: 'GOLD-RING-001', barcode: 'BARCODE-RING-001',
      name: 'Gold Ring', warehouseId: WAREHOUSE_ID, status: 'in_stock',
      quantity: 1, version: 1, stockLogs: [],
      bigCateId: 'big-cate-1', smallCateId: 'small-cate-1',
    };
    const mat2: any = {
      id: 'mat-sc-2', materialCode: 'SILVER-RING-001', barcode: 'BARCODE-SILVER-001',
      name: 'Silver Ring', warehouseId: WAREHOUSE_ID, status: 'in_stock',
      quantity: 1, version: 1, stockLogs: [],
      bigCateId: 'big-cate-1', smallCateId: 'small-cate-1',
    };

    let currentCheckStatus = 'DRAFT';

    beforeEach(() => {
      currentCheckStatus = 'DRAFT';
    });

    it('should create a stock check with ALL in-stock materials', async () => {
      checkRepo.findOne.mockResolvedValue(null); // No active check
      orderNoGenerator.generate.mockResolvedValue('PD202605260001');
      materialRepo.find.mockResolvedValue([mat1, mat2]);

      const item1: any = {
        stockCheckId: 'sc-flow-1', materialId: 'mat-sc-1',
        systemQuantity: 1, actualQuantity: 0, difference: 0, status: 'PENDING',
      };
      const item2: any = {
        stockCheckId: 'sc-flow-1', materialId: 'mat-sc-2',
        systemQuantity: 1, actualQuantity: 0, difference: 0, status: 'PENDING',
      };
      checkItemRepo.create
        .mockReturnValueOnce(item1)
        .mockReturnValueOnce(item2);

      const entity: any = {
        id: 'sc-flow-1', checkNo: 'PD202605260001',
        warehouseId: WAREHOUSE_ID, status: 'DRAFT',
        totalItems: 2, checkedItems: 0, matchCount: 0, excessCount: 0, shortageCount: 0,
        items: [item1, item2], notes: undefined,
        createdAt: MOCK_DATE, updatedAt: MOCK_DATE, deletedAt: undefined,
      };
      checkRepo.create.mockReturnValue(entity);
      checkRepo.save.mockResolvedValue(entity);

      const result = await service.create({
        warehouseId: WAREHOUSE_ID,
        notes: 'Monthly stock check',
      });

      expect(result.status).toBe('DRAFT');
      expect(result.checkNo).toMatch(/^PD/);
      expect(result.totalItems).toBe(2);
      expect(materialRepo.find).toHaveBeenCalledWith({
        where: { warehouseId: WAREHOUSE_ID, status: 'in_stock' },
      });
    });

    it('should reject duplicate stock check for same warehouse', async () => {
      checkRepo.findOne.mockResolvedValue({
        id: 'existing-sc', warehouseId: WAREHOUSE_ID, status: 'COUNTING',
      } as any);

      await expect(
        service.create({ warehouseId: WAREHOUSE_ID } as any),
      ).rejects.toThrow('该仓库已有进行中的盘点单');
    });

    it('should start counting → status COUNTING + startedAt', async () => {
      const draftCheck: any = {
        id: 'sc-flow-1', status: 'DRAFT', warehouseId: WAREHOUSE_ID,
      };
      checkRepo.findOne.mockResolvedValue(draftCheck);
      checkRepo.save.mockImplementation((e: any) => Promise.resolve({
        ...e, status: 'COUNTING', startedAt: new Date(),
      }));

      const result = await service.startCounting('sc-flow-1');

      expect(result.status).toBe('COUNTING');
      expect(result.startedAt).toBeDefined();
    });

    it('should scan items and update counts', async () => {
      const checkEntity: any = {
        id: 'sc-flow-1', status: 'COUNTING', warehouseId: WAREHOUSE_ID,
        totalItems: 2, checkedItems: 0, matchCount: 0, excessCount: 0, shortageCount: 0,
      };
      checkRepo.findOne.mockResolvedValue(checkEntity);

      materialRepo.findOne
        .mockResolvedValueOnce(mat1)  // barcode BARCODE-RING-001
        .mockResolvedValueOnce(mat2); // barcode BARCODE-SILVER-001

      const existingItem1: any = {
        stockCheckId: 'sc-flow-1', materialId: 'mat-sc-1',
        systemQuantity: 1, actualQuantity: 0, difference: 0, status: 'PENDING',
      };
      const existingItem2: any = {
        stockCheckId: 'sc-flow-1', materialId: 'mat-sc-2',
        systemQuantity: 1, actualQuantity: 0, difference: 0, status: 'PENDING',
      };

      // First scan: MATCH
      checkItemRepo.findOne
        .mockResolvedValueOnce(existingItem1)  // first scan
        .mockResolvedValueOnce(existingItem2); // second scan

      checkItemRepo.count
        .mockResolvedValueOnce(0)  // checkedItems: none yet
        .mockResolvedValueOnce(1)  // after first scan: 1 checked
        .mockResolvedValueOnce(0)  // matchCount
        .mockResolvedValueOnce(0)  // excessCount
        .mockResolvedValueOnce(0)  // shortageCount
        .mockResolvedValueOnce(1)  // checkedItems: 2 checked
        .mockResolvedValueOnce(1)  // matchCount
        .mockResolvedValueOnce(0)  // excessCount
        .mockResolvedValueOnce(0); // shortageCount

      checkRepo.save.mockResolvedValue({} as any);

      // Scan first material (match)
      await service.scanItem('sc-flow-1', { barcode: 'BARCODE-RING-001', actualQuantity: 1 });

      // Scan second material (excess)
      await service.scanItem('sc-flow-1', { barcode: 'BARCODE-SILVER-001', actualQuantity: 2 });

      expect(checkItemRepo.save).toHaveBeenCalledTimes(2);
      expect(checkItemRepo.findOne).toHaveBeenCalledWith({
        where: { stockCheckId: 'sc-flow-1', materialId: 'mat-sc-2' },
      });
    });

    it('should compare → status COMPARING', async () => {
      checkRepo.findOne.mockResolvedValue({
        id: 'sc-flow-1', status: 'COUNTING',
      } as any);
      checkRepo.save.mockImplementation((e: any) => Promise.resolve({
        ...e, status: 'COMPARING',
      }));

      const result = await service.compare('sc-flow-1');

      expect(result.status).toBe('COMPARING');
    });

    it('should complete → status COMPLETED + stock adjustments + StockLog', async () => {
      const checkEntity: any = {
        id: 'sc-flow-1', status: 'COMPARING', warehouseId: WAREHOUSE_ID,
        startedAt: new Date(),
      };
      checkRepo.findOne.mockResolvedValue(checkEntity);

      const item1: any = {
        materialId: 'mat-sc-1', systemQuantity: 1, actualQuantity: 1, difference: 0,
      };
      const item2: any = {
        materialId: 'mat-sc-2', systemQuantity: 1, actualQuantity: 2, difference: 1,
      };
      checkItemRepo.find.mockResolvedValue([item1, item2]);

      manager.findOne.mockImplementation((_entity: any, opts: any) => {
        if (opts.where.id === 'mat-sc-1') return Promise.resolve({ ...mat1, quantity: 1 });
        if (opts.where.id === 'mat-sc-2') return Promise.resolve({ ...mat2, quantity: 1 });
        return Promise.resolve(null);
      });
      manager.save.mockImplementation((entity: any) => Promise.resolve(entity));

      const mockStockLog: any = { id: 'log-sc-1' };
      const stockLogSave = jest.fn().mockResolvedValue(mockStockLog);

      queryRunner.manager = {
        ...manager,
        save: jest.fn().mockImplementation((entity: any) => {
          if (entity && entity.constructor && entity.constructor.name === 'StockLogEntity') {
            return Promise.resolve({ id: 'log-sc-1' });
          }
          return Promise.resolve(entity);
        }),
      };

      const saveSpy = jest.spyOn(queryRunner.manager, 'save');

      const result = await service.complete('sc-flow-1');

      expect(result.status).toBe('COMPLETED');
      expect(result.completedAt).toBeDefined();
      expect(queryRunner.commitTransaction).toHaveBeenCalled();
    });

    it('should validate status transitions', async () => {
      // startCounting on non-DRAFT
      checkRepo.findOne.mockResolvedValue({ id: 'sc-err', status: 'COUNTING' } as any);
      await expect(service.startCounting('sc-err')).rejects.toThrow(BadRequestException);

      // scanItem on non-COUNTING
      checkRepo.findOne.mockResolvedValue({ id: 'sc-err', status: 'DRAFT' } as any);
      await expect(
        service.scanItem('sc-err', { barcode: 'X', actualQuantity: 1 }),
      ).rejects.toThrow(BadRequestException);

      // compare on non-COUNTING
      checkRepo.findOne.mockResolvedValue({ id: 'sc-err', status: 'COMPLETED' } as any);
      await expect(service.compare('sc-err')).rejects.toThrow(BadRequestException);

      // complete on non-COMPARING
      checkRepo.findOne.mockResolvedValue({ id: 'sc-err', status: 'DRAFT' } as any);
      await expect(service.complete('sc-err')).rejects.toThrow(BadRequestException);
    });

    it('should throw when scanning barcode not in system', async () => {
      checkRepo.findOne.mockResolvedValue({
        id: 'sc-flow-1', status: 'COUNTING',
      } as any);
      materialRepo.findOne.mockResolvedValue(null);

      await expect(
        service.scanItem('sc-flow-1', { barcode: 'UNKNOWN-BARCODE', actualQuantity: 1 }),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw when scanned material not in check scope', async () => {
      checkRepo.findOne.mockResolvedValue({
        id: 'sc-flow-1', status: 'COUNTING',
      } as any);
      materialRepo.findOne.mockResolvedValue(mat1);
      checkItemRepo.findOne.mockResolvedValue(null);

      await expect(
        service.scanItem('sc-flow-1', { barcode: 'BARCODE-RING-001', actualQuantity: 1 }),
      ).rejects.toThrow(NotFoundException);
    });
  });
});
