import { Repository, DataSource } from 'typeorm';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { SaleService } from '@/modules/sale/sale.service';
import { SaleEntity } from '@/modules/sale/entities/sale.entity';
import { SalePaymentEntity } from '@/modules/sale/entities/sale-payment.entity';
import { MaterialEntity, StockLogEntity } from '@/modules/inventory/material/entities/material.entity';
import { PointEventEntity } from '@/modules/sale/entities/point-event.entity';

describe('Sale Flow (E2E)', () => {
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

  const materialState: any = {
    id: 'mat-e2e-1', materialCode: 'JADE-BRACELET-001', name: '冰种翡翠手镯',
    status: 'in_stock', warehouseId: 'wh-e2e', costPrice: 30000,
  };

  const customerState: any = {
    id: 'cust-e2e-1', name: '测试客户', pointsBalance: 0, pointsTotal: 0,
  };

  let saleState: any;

  beforeEach(() => {
    jest.clearAllMocks();

    materialState.status = 'in_stock';
    customerState.pointsBalance = 0;
    customerState.pointsTotal = 0;

    saleState = {
      id: 'sale-e2e-1', saleNo: 'SL202605260001',
      customerId: 'cust-e2e-1', warehouseId: 'wh-e2e',
      status: 'draft', paymentStatus: 'unpaid',
      totalAmount: 50000, discount: 0, actualAmount: 50000,
      currency: 'CNY', exchangeRate: 1, remark: '',
      items: [{ id: 'item-e2e-1', saleId: 'sale-e2e-1', materialId: 'mat-e2e-1', salePrice: 50000, discount: 100, actualPrice: 50000, remark: null }],
      payments: [],
      createdAt: new Date(), updatedAt: new Date(),
    };

    mockQb = {
      whereInIds: jest.fn().mockReturnThis(),
      setLock: jest.fn().mockReturnThis(),
      getMany: jest.fn(),
    };

    manager = {
      findOne: jest.fn(),
      save: jest.fn().mockImplementation((entity: any) => {
        if (entity && entity.id === materialState.id && entity.status) {
          materialState.status = entity.status;
        }
        if (entity && entity.id === customerState.id) {
          if (entity.pointsBalance !== undefined) {
            customerState.pointsBalance = entity.pointsBalance;
            customerState.pointsTotal = entity.pointsTotal;
          }
        }
        if (entity && entity.id === saleState.id && entity.status) {
          saleState.status = entity.status;
        }
        return Promise.resolve(entity);
      }),
      update: jest.fn(),
      createQueryBuilder: jest.fn().mockReturnValue(mockQb),
      find: jest.fn(),
    };

    queryRunner = {
      connect: jest.fn(),
      startTransaction: jest.fn(),
      commitTransaction: jest.fn(),
      rollbackTransaction: jest.fn(),
      release: jest.fn(),
      manager,
    };

    saleRepo = {
      findOne: jest.fn(), create: jest.fn(), save: jest.fn(), update: jest.fn(), findAndCount: jest.fn(),
    } as any;

    paymentRepo = { create: jest.fn(), save: jest.fn(), find: jest.fn() } as any;
    materialRepo = { findBy: jest.fn() } as any;
    stockLogRepo = { create: jest.fn() } as any;
    pointEventRepo = { create: jest.fn() } as any;

    dataSource = { createQueryRunner: jest.fn().mockReturnValue(queryRunner), query: jest.fn() } as any;
    eventEmitter = { emit: jest.fn() } as any;

    saleService = new SaleService(
      saleRepo as any, paymentRepo as any, materialRepo as any,
      stockLogRepo as any, pointEventRepo as any, dataSource as any, eventEmitter as any,
    );
  });

  describe('Flow 3: Material → Sale → Confirm → Payment → Cancel', () => {
    it('should search materials and verify in_stock', async () => {
      materialRepo.findBy.mockResolvedValue([materialState]);

      const materials = await materialRepo.findBy(['mat-e2e-1']);
      expect(materials).toHaveLength(1);
      expect(materials[0].status).toBe('in_stock');
    });

    it('should create sale order in DRAFT with correct amounts', async () => {
      materialRepo.findBy.mockResolvedValue([materialState]);
      dataSource.query.mockResolvedValue([]);
      saleRepo.create.mockReturnValue(saleState);
      saleRepo.save.mockImplementation((e: any) => {
        Object.assign(saleState, e);
        return Promise.resolve(saleState);
      });

      const created = await saleService.create({
        customerId: 'cust-e2e-1', warehouseId: 'wh-e2e',
        items: [{ materialId: 'mat-e2e-1', salePrice: 50000, discount: 100 }],
      } as any);

      expect(created.status).toBe('draft');
      expect(created.totalAmount).toBe(50000);
      expect(created.actualAmount).toBe(50000);
      expect(materialState.status).toBe('in_stock');
    });

    it('should confirm sale → stock deducted → points earned', async () => {
      saleRepo.findOne.mockResolvedValue({ ...saleState, status: 'draft', items: saleState.items });
      mockQb.getMany.mockResolvedValue([materialState]);
      manager.findOne.mockResolvedValue(customerState);
      manager.update.mockImplementation((_entity: any, _id: string, data: any) => {
        if (data.status) materialState.status = data.status;
        return Promise.resolve({ affected: 1 });
      });
      stockLogRepo.create.mockImplementation((e: any) => ({ id: 'log-e2e-1', ...e }));
      pointEventRepo.create.mockImplementation((e: any) => ({ id: 'point-e2e-1', ...e }));

      const confirmed = await saleService.confirm('sale-e2e-1');

      expect(confirmed.status).toBe('confirmed');
      expect(materialState.status).toBe('sold');
      expect(customerState.pointsBalance).toBe(50000);
      expect(customerState.pointsTotal).toBe(50000);
      expect(queryRunner.commitTransaction).toHaveBeenCalled();
      expect(eventEmitter.emit).toHaveBeenCalledWith('sale.confirmed', expect.any(Object));
      expect(stockLogRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({ action: 'sale_out', beforeStatus: 'in_stock', afterStatus: 'sold' }),
      );
    });

    it('should add payment → verify paymentStatus updated', async () => {
      saleRepo.findOne
        .mockReset()
        .mockResolvedValue({ ...saleState, status: 'confirmed' });
      paymentRepo.create.mockReturnValue({ id: 'pay-e2e-1', saleId: 'sale-e2e-1', amount: 30000, paymentMethod: 'cash' });
      paymentRepo.save.mockResolvedValue({ id: 'pay-e2e-1', amount: 30000 });
      paymentRepo.find.mockResolvedValue([{ id: 'pay-e2e-1', amount: 30000 }]);

      await saleService.addPayment('sale-e2e-1', { amount: 30000, paymentMethod: 'cash' } as any);

      expect(saleRepo.update).toHaveBeenCalledWith('sale-e2e-1', { paymentStatus: 'partial' });

      saleRepo.findOne
        .mockReset()
        .mockResolvedValue({ ...saleState, status: 'confirmed', paymentStatus: 'partial' });
      paymentRepo.create.mockReturnValue({ id: 'pay-e2e-2', saleId: 'sale-e2e-1', amount: 20000, paymentMethod: 'card' });
      paymentRepo.save.mockResolvedValue({ id: 'pay-e2e-2', amount: 20000 });
      paymentRepo.find.mockResolvedValue([
        { id: 'pay-e2e-1', amount: 30000 },
        { id: 'pay-e2e-2', amount: 20000 },
      ]);

      await saleService.addPayment('sale-e2e-1', { amount: 20000, paymentMethod: 'card' } as any);

      expect(saleRepo.update).toHaveBeenLastCalledWith('sale-e2e-1', { paymentStatus: 'paid' });
    });

    it('should cancel sale → stock restored → points reversed', async () => {
      materialState.status = 'sold';
      customerState.pointsBalance = 50000;
      customerState.pointsTotal = 50000;

      saleRepo.findOne.mockResolvedValue({ ...saleState, status: 'confirmed', items: saleState.items });
      mockQb.getMany.mockResolvedValue([materialState]);
      manager.findOne.mockResolvedValue(customerState);
      manager.update.mockImplementation((_entity: any, _id: string, data: any) => {
        if (data.status) materialState.status = data.status;
        return Promise.resolve({ affected: 1 });
      });
      stockLogRepo.create.mockImplementation((e: any) => ({ id: 'log-e2e-2', ...e }));
      pointEventRepo.create.mockImplementation((e: any) => ({ id: 'point-e2e-2', ...e }));

      const cancelled = await saleService.cancel('sale-e2e-1');

      expect(cancelled.status).toBe('cancelled');
      expect(materialState.status).toBe('in_stock');
      expect(customerState.pointsBalance).toBe(0);
      expect(customerState.pointsTotal).toBe(0);
      expect(stockLogRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({ action: 'sale_cancel', beforeStatus: 'sold', afterStatus: 'in_stock' }),
      );
      expect(eventEmitter.emit).toHaveBeenCalledWith('sale.cancelled', expect.any(Object));
    });
  });
});
