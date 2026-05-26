import { BadRequestException } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { Repository, DataSource } from 'typeorm';
import { SaleService } from '@/modules/sale/sale.service';
import { SaleEntity } from '@/modules/sale/entities/sale.entity';
import { SalePaymentEntity } from '@/modules/sale/entities/sale-payment.entity';
import { MaterialEntity, StockLogEntity } from '@/modules/inventory/material/entities/material.entity';
import { PointEventEntity } from '@/modules/sale/entities/point-event.entity';

function makeDraftSale(overrides: Record<string, any> = {}) {
  return {
    id: 'sale-concur-001',
    saleNo: 'SL202605260001',
    customerId: 'cust-concur-001',
    warehouseId: 'wh-concur-001',
    status: 'draft',
    paymentStatus: 'unpaid',
    totalAmount: 10000,
    discount: 0,
    actualAmount: 10000,
    currency: 'CNY',
    exchangeRate: 1,
    remark: '',
    items: [
      {
        id: 'item-concur-001',
        saleId: 'sale-concur-001',
        materialId: 'mat-concur-001',
        salePrice: 10000,
        discount: 100,
        actualPrice: 10000,
        remark: null,
      },
    ],
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
}

describe('SaleService Concurrency Control', () => {
  let saleService: SaleService;
  let saleRepo: jest.Mocked<Repository<SaleEntity>>;
  let paymentRepo: jest.Mocked<Repository<SalePaymentEntity>>;
  let materialRepo: jest.Mocked<Repository<MaterialEntity>>;
  let stockLogRepo: jest.Mocked<Repository<StockLogEntity>>;
  let pointEventRepo: jest.Mocked<Repository<PointEventEntity>>;
  let dataSource: jest.Mocked<DataSource>;
  let eventEmitter: jest.Mocked<EventEmitter2>;
  let queryRunner: any;
  let manager: any;
  let mockQb: any;

  const materialId = 'mat-concur-001';
  const materialState = { id: materialId, materialCode: 'JEWEL001', status: 'in_stock', warehouseId: 'wh-concur-001' };
  const customer = { id: 'cust-concur-001', name: 'Test Customer', pointsBalance: 0, pointsTotal: 0 };

  beforeEach(() => {
    materialState.status = 'in_stock';

    mockQb = {
      whereInIds: jest.fn().mockReturnThis(),
      setLock: jest.fn().mockReturnThis(),
      getMany: jest.fn(),
    };

    manager = {
      findOne: jest.fn(),
      save: jest.fn().mockImplementation((entity: any) => Promise.resolve(entity)),
      update: jest.fn(),
      createQueryBuilder: jest.fn().mockReturnValue(mockQb),
    };

    queryRunner = {
      connect: jest.fn(),
      startTransaction: jest.fn(),
      commitTransaction: jest.fn(),
      rollbackTransaction: jest.fn(),
      release: jest.fn(),
      manager,
    };

    saleRepo = { findOne: jest.fn(), create: jest.fn(), save: jest.fn() } as any;
    paymentRepo = {} as any;
    materialRepo = {} as any;
    stockLogRepo = { create: jest.fn() } as any;
    pointEventRepo = { create: jest.fn() } as any;
    eventEmitter = { emit: jest.fn() } as any;
    dataSource = { createQueryRunner: jest.fn().mockReturnValue(queryRunner) } as any;

    saleService = new SaleService(
      saleRepo as any,
      paymentRepo as any,
      materialRepo as any,
      stockLogRepo as any,
      pointEventRepo as any,
      dataSource as any,
      eventEmitter as any,
    );
  });

  describe('concurrent confirm requests for the same material', () => {
    it('first request succeeds and transitions material to sold', async () => {
      (saleRepo.findOne as jest.Mock).mockResolvedValue(makeDraftSale());
      mockQb.getMany.mockResolvedValue([{ ...materialState }]);
      (manager.findOne as jest.Mock).mockResolvedValue(customer);
      (manager.update as jest.Mock).mockImplementation(
        (_entity: any, _id: string, data: any) => {
          if (data.status) materialState.status = data.status;
          return Promise.resolve({ affected: 1 });
        },
      );

      const result = await saleService.confirm('sale-concur-001');

      expect(result.status).toBe('confirmed');
      expect(materialState.status).toBe('sold');
      expect(manager.update).toHaveBeenCalledWith(MaterialEntity, materialId, { status: 'sold' });
      expect(queryRunner.commitTransaction).toHaveBeenCalled();
      expect(queryRunner.rollbackTransaction).not.toHaveBeenCalled();
    });

    it('second concurrent request fails with BadRequestException when material already sold', async () => {
      (saleRepo.findOne as jest.Mock).mockResolvedValue(makeDraftSale());
      materialState.status = 'sold';
      mockQb.getMany.mockResolvedValue([{ ...materialState }]);

      await expect(saleService.confirm('sale-concur-001')).rejects.toThrow(BadRequestException);

      expect(queryRunner.rollbackTransaction).toHaveBeenCalled();
      expect(queryRunner.commitTransaction).not.toHaveBeenCalled();
      expect(manager.update).not.toHaveBeenCalledWith(MaterialEntity, materialId, { status: 'sold' });
    });

    it('simulates true race condition with interleaved requests', async () => {
      (saleRepo.findOne as jest.Mock).mockResolvedValue(makeDraftSale());
      (manager.findOne as jest.Mock).mockResolvedValue(customer);

      let callCount = 0;
      mockQb.getMany.mockImplementation(() => {
        callCount++;
        return callCount === 1
          ? Promise.resolve([{ ...materialState, status: 'in_stock' }])
          : Promise.resolve([{ ...materialState, status: 'sold' }]);
      });

      (manager.update as jest.Mock).mockImplementation(
        (_entity: any, _id: string, data: any) => {
          if (data.status) materialState.status = data.status;
          return Promise.resolve({ affected: 1 });
        },
      );

      const first = await saleService.confirm('sale-concur-001');
      expect(first.status).toBe('confirmed');
      expect(materialState.status).toBe('sold');

      await expect(saleService.confirm('sale-concur-001')).rejects.toThrow(BadRequestException);
    });
  });
});
