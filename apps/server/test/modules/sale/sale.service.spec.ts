import { BadRequestException, NotFoundException } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { Repository, DataSource } from 'typeorm';
import { SaleService } from '@/modules/sale/sale.service';
import { SaleEntity } from '@/modules/sale/entities/sale.entity';
import { SalePaymentEntity } from '@/modules/sale/entities/sale-payment.entity';
import { MaterialEntity, StockLogEntity } from '@/modules/inventory/material/entities/material.entity';
import { PointEventEntity } from '@/modules/sale/entities/point-event.entity';
import { SALE_CONFIRMED, SALE_CANCELLED } from '@/common/events/event.constants';

describe('SaleService', () => {
  let service: SaleService;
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

  const mockMaterial: any = {
    id: 'mat-1',
    materialCode: 'JEWEL001',
    name: '黄金戒指',
    status: 'in_stock',
    warehouseId: 'wh-1',
    costPrice: 5000,
  };

  const mockSaleItem: any = {
    materialId: 'mat-1',
    salePrice: 10000,
    discount: 100,
    actualPrice: 10000,
  };

  const mockSale: any = {
    id: 'sale-1',
    saleNo: 'SL202605260001',
    customerId: 'cust-1',
    warehouseId: 'wh-1',
    status: 'draft',
    paymentStatus: 'unpaid',
    totalAmount: 10000,
    discount: 0,
    actualAmount: 10000,
    currency: 'CNY',
    exchangeRate: 1,
    remark: '',
    items: [{ ...mockSaleItem, id: 'item-1', saleId: 'sale-1' }],
    payments: [],
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  beforeEach(() => {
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
      findOne: jest.fn(),
      create: jest.fn(),
      save: jest.fn(),
      findAndCount: jest.fn(),
      update: jest.fn(),
      createQueryBuilder: jest.fn(),
    } as any;

    paymentRepo = {
      create: jest.fn(),
      save: jest.fn(),
      find: jest.fn(),
    } as any;

    materialRepo = {
      findBy: jest.fn(),
    } as any;

    stockLogRepo = {
      create: jest.fn(),
    } as any;

    pointEventRepo = {
      create: jest.fn(),
    } as any;

    dataSource = {
      createQueryRunner: jest.fn().mockReturnValue(queryRunner),
      query: jest.fn(),
    } as any;

    eventEmitter = { emit: jest.fn() } as any;

    service = new SaleService(
      saleRepo as any,
      paymentRepo as any,
      materialRepo as any,
      stockLogRepo as any,
      pointEventRepo as any,
      dataSource as any,
      eventEmitter as any,
    );

    jest.clearAllMocks();
  });

  describe('create', () => {
    it('should create a draft sale with generated saleNo', async () => {
      materialRepo.findBy.mockResolvedValue([mockMaterial]);
      dataSource.query.mockResolvedValue([]);
      saleRepo.create.mockReturnValue(mockSale);
      saleRepo.save.mockResolvedValue(mockSale);

      const result = await service.create({
        customerId: 'cust-1',
        warehouseId: 'wh-1',
        items: [{ materialId: 'mat-1', salePrice: 10000, discount: 100 }],
      } as any);

      expect(materialRepo.findBy).toHaveBeenCalledWith(
        expect.objectContaining({ id: expect.anything() }),
      );
      expect(dataSource.query).toHaveBeenCalledWith(
        expect.stringContaining('SELECT sale_no FROM sales'),
        ['SL20260526%'],
      );
      expect(saleRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({
          saleNo: expect.stringMatching(/^SL\d{8}\d{4}$/),
          status: 'draft',
          paymentStatus: 'unpaid',
          totalAmount: 10000,
          actualAmount: 10000,
        }),
      );
      expect(saleRepo.save).toHaveBeenCalledWith(mockSale);
      expect(result).toEqual(mockSale);
    });

    it('should calculate actualPrice as salePrice * discount / 100', async () => {
      materialRepo.findBy.mockResolvedValue([mockMaterial, { ...mockMaterial, id: 'mat-2' }]);
      dataSource.query.mockResolvedValue([]);
      saleRepo.create.mockReturnValue(mockSale);
      saleRepo.save.mockImplementation((e: any) => Promise.resolve(e));

      await service.create({
        customerId: 'cust-1',
        warehouseId: 'wh-1',
        items: [
          { materialId: 'mat-1', salePrice: 200, discount: 80 },
          { materialId: 'mat-2', salePrice: 100, discount: 50 },
        ],
      } as any);

      const createCall = saleRepo.create.mock.calls[0][0] as any;
      expect(createCall.items[0].actualPrice).toBe(160);
      expect(createCall.items[1].actualPrice).toBe(50);
      expect(createCall.actualAmount).toBe(210);
      expect(createCall.discount).toBe(90);
    });

    it('should reject when materials not found', async () => {
      materialRepo.findBy.mockResolvedValue([mockMaterial]);

      await expect(service.create({
        customerId: 'cust-1',
        warehouseId: 'wh-1',
        items: [{ materialId: 'mat-1', salePrice: 100, discount: 100 }, { materialId: 'nonexistent', salePrice: 100, discount: 100 }],
      } as any)).rejects.toThrow(BadRequestException);
    });

    it('should reject when material status is not in_stock', async () => {
      materialRepo.findBy.mockResolvedValue([{ ...mockMaterial, status: 'sold' }]);

      await expect(service.create({
        customerId: 'cust-1',
        warehouseId: 'wh-1',
        items: [{ materialId: 'mat-1', salePrice: 100, discount: 100 }],
      } as any)).rejects.toThrow(BadRequestException);
    });
  });

  describe('findAll', () => {
    it('should return paginated results', async () => {
      saleRepo.findAndCount.mockResolvedValue([[mockSale], 1]);

      const result = await service.findAll({ page: 1, pageSize: 10 } as any);

      expect(saleRepo.findAndCount).toHaveBeenCalledWith(
        expect.objectContaining({ skip: 0, take: 10, relations: ['customer', 'warehouse'] }),
      );
      expect(result).toEqual({ items: [mockSale], total: 1, page: 1, pageSize: 10 });
    });

    it('should filter by status and paymentStatus', async () => {
      saleRepo.findAndCount.mockResolvedValue([[mockSale], 1]);

      await service.findAll({ status: 'confirmed', paymentStatus: 'paid' } as any);

      expect(saleRepo.findAndCount).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { status: 'confirmed', paymentStatus: 'paid' },
        }),
      );
    });

    it('should search by keyword using queryBuilder', async () => {
      const saleQb = {
        leftJoinAndSelect: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        skip: jest.fn().mockReturnThis(),
        take: jest.fn().mockReturnThis(),
        orderBy: jest.fn().mockReturnThis(),
        getManyAndCount: jest.fn().mockResolvedValue([[mockSale], 1]),
      };
      saleRepo.createQueryBuilder = jest.fn().mockReturnValue(saleQb);

      const result = await service.findAll({ keyword: 'SL2026' } as any);

      expect(saleRepo.createQueryBuilder).toHaveBeenCalledWith('sale');
      expect(saleQb.leftJoinAndSelect).toHaveBeenCalledTimes(2);
      expect(result).toEqual({ items: [mockSale], total: 1, page: 1, pageSize: 10 });
    });
  });

  describe('findOne', () => {
    it('should return sale with relations', async () => {
      saleRepo.findOne.mockResolvedValue({ ...mockSale, customer: { id: 'cust-1' }, warehouse: { id: 'wh-1' }, items: [], payments: [] });

      const result = await service.findOne('sale-1');

      expect(saleRepo.findOne).toHaveBeenCalledWith({
        where: { id: 'sale-1' },
        relations: ['customer', 'warehouse', 'items', 'items.material', 'payments'],
      });
      expect(result).toBeDefined();
    });

    it('should throw NotFoundException', async () => {
      saleRepo.findOne.mockResolvedValue(null);

      await expect(service.findOne('nonexistent')).rejects.toThrow(NotFoundException);
    });
  });

  describe('confirm', () => {
    it('should confirm sale: update materials, create stock logs, award points, emit event', async () => {
      saleRepo.findOne.mockResolvedValue({ ...mockSale, status: 'draft', items: [{ ...mockSaleItem, id: 'item-1' }] });
      mockQb.getMany.mockResolvedValue([{ ...mockMaterial, status: 'in_stock' }]);
      manager.findOne.mockResolvedValue({ id: 'cust-1', pointsBalance: 0, pointsTotal: 0 });
      stockLogRepo.create.mockImplementation((e: any) => ({ id: 'log-new', ...e }));
      pointEventRepo.create.mockImplementation((e: any) => ({ id: 'point-new', ...e }));

      const result = await service.confirm('sale-1');

      expect(queryRunner.connect).toHaveBeenCalled();
      expect(queryRunner.startTransaction).toHaveBeenCalled();
      expect(manager.update).toHaveBeenCalledWith(MaterialEntity, 'mat-1', { status: 'sold' });
      expect(stockLogRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({
          materialId: 'mat-1',
          action: 'sale_out',
          quantity: -1,
          beforeStatus: 'in_stock',
          afterStatus: 'sold',
        }),
      );
      expect(manager.save).toHaveBeenCalledWith(StockLogEntity, expect.anything());
      expect(pointEventRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({
          vendorId: 'cust-1',
          type: 'earned',
          points: 10000,
          sourceType: 'sale',
          sourceId: 'sale-1',
        }),
      );
      expect(manager.save).toHaveBeenCalledWith(PointEventEntity, expect.anything());
      expect(manager.save).toHaveBeenCalledWith(SaleEntity, expect.objectContaining({ status: 'confirmed' }));
      expect(queryRunner.commitTransaction).toHaveBeenCalled();
      expect(eventEmitter.emit).toHaveBeenCalledWith(SALE_CONFIRMED, expect.objectContaining({
        orderId: 'sale-1',
        orderNo: 'SL202605260001',
        amount: 10000,
        customerId: 'cust-1',
      }));
      expect(result.status).toBe('confirmed');
    });

    it('should reject confirm on non-draft order', async () => {
      saleRepo.findOne.mockResolvedValue({ ...mockSale, status: 'confirmed' });

      await expect(service.confirm('sale-1')).rejects.toThrow(BadRequestException);
    });

    it('should reject confirm with no items', async () => {
      saleRepo.findOne.mockResolvedValue({ ...mockSale, status: 'draft', items: [] });

      await expect(service.confirm('sale-1')).rejects.toThrow(BadRequestException);
    });

    it('should reject confirm when material already sold', async () => {
      saleRepo.findOne.mockResolvedValue({ ...mockSale, status: 'draft', items: [{ ...mockSaleItem, id: 'item-1' }] });
      mockQb.getMany.mockResolvedValue([{ ...mockMaterial, status: 'sold' }]);

      await expect(service.confirm('sale-1')).rejects.toThrow(BadRequestException);
      expect(queryRunner.rollbackTransaction).toHaveBeenCalled();
    });
  });

  describe('cancel', () => {
    it('should cancel sale: restore stock, reverse stock logs, reverse points, emit event', async () => {
      saleRepo.findOne.mockResolvedValue({ ...mockSale, status: 'confirmed', items: [{ ...mockSaleItem, id: 'item-1' }] });
      mockQb.getMany.mockResolvedValue([{ ...mockMaterial, status: 'sold' }]);
      manager.findOne.mockResolvedValue({ id: 'cust-1', pointsBalance: 10000, pointsTotal: 10000 });
      stockLogRepo.create.mockImplementation((e: any) => ({ id: 'log-new', ...e }));
      pointEventRepo.create.mockImplementation((e: any) => ({ id: 'point-new', ...e }));

      const result = await service.cancel('sale-1');

      expect(manager.update).toHaveBeenCalledWith(MaterialEntity, 'mat-1', { status: 'in_stock' });
      expect(stockLogRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({
          materialId: 'mat-1',
          action: 'sale_cancel',
          quantity: 1,
          beforeStatus: 'sold',
          afterStatus: 'in_stock',
        }),
      );
      expect(pointEventRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({
          vendorId: 'cust-1',
          type: 'reverse',
          points: -10000,
          sourceType: 'sale',
          sourceId: 'sale-1',
        }),
      );
      expect(manager.save).toHaveBeenCalledWith(SaleEntity, expect.objectContaining({ status: 'cancelled' }));
      expect(queryRunner.commitTransaction).toHaveBeenCalled();
      expect(eventEmitter.emit).toHaveBeenCalledWith(SALE_CANCELLED, expect.objectContaining({
        orderId: 'sale-1',
        orderNo: 'SL202605260001',
      }));
      expect(result.status).toBe('cancelled');
    });

    it('should reject cancel on non-confirmed order', async () => {
      saleRepo.findOne.mockResolvedValue({ ...mockSale, status: 'draft' });

      await expect(service.cancel('sale-1')).rejects.toThrow(BadRequestException);
    });

    it('should reject cancel when material not sold', async () => {
      saleRepo.findOne.mockResolvedValue({ ...mockSale, status: 'confirmed', items: [{ ...mockSaleItem, id: 'item-1' }] });
      mockQb.getMany.mockResolvedValue([{ ...mockMaterial, status: 'in_stock' }]);

      await expect(service.cancel('sale-1')).rejects.toThrow(BadRequestException);
      expect(queryRunner.rollbackTransaction).toHaveBeenCalled();
    });
  });

  describe('addPayment', () => {
    it('should add payment and set paymentStatus to partial', async () => {
      saleRepo.findOne
        .mockResolvedValueOnce({ ...mockSale, status: 'confirmed' })
        .mockResolvedValueOnce({ ...mockSale, status: 'confirmed' });
      paymentRepo.create.mockReturnValue({ id: 'pay-1', saleId: 'sale-1', amount: 5000, paymentMethod: 'cash' });
      paymentRepo.save.mockResolvedValue({ id: 'pay-1', saleId: 'sale-1', amount: 5000 });
      paymentRepo.find.mockResolvedValue([{ id: 'pay-1', amount: 5000 }]);

      const result = await service.addPayment('sale-1', { amount: 5000, paymentMethod: 'cash' } as any);

      expect(paymentRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({ saleId: 'sale-1', amount: 5000, paymentMethod: 'cash' }),
      );
      expect(paymentRepo.save).toHaveBeenCalled();
      expect(saleRepo.update).toHaveBeenCalledWith('sale-1', { paymentStatus: 'partial' });
      expect(result).toBeDefined();
    });

    it('should set paymentStatus to paid when total matches actualAmount', async () => {
      saleRepo.findOne
        .mockResolvedValueOnce({ ...mockSale, status: 'confirmed' })
        .mockResolvedValueOnce({ ...mockSale, status: 'confirmed' });
      paymentRepo.create.mockReturnValue({ id: 'pay-2', saleId: 'sale-1', amount: 10000 });
      paymentRepo.save.mockResolvedValue({ id: 'pay-2', amount: 10000 });
      paymentRepo.find.mockResolvedValue([{ id: 'pay-2', amount: 10000 }]);

      await service.addPayment('sale-1', { amount: 10000, paymentMethod: 'wechat' } as any);

      expect(saleRepo.update).toHaveBeenCalledWith('sale-1', { paymentStatus: 'paid' });
    });

    it('should set paymentStatus to paid when cumulative payments exceed actualAmount', async () => {
      saleRepo.findOne
        .mockResolvedValueOnce({ ...mockSale, status: 'confirmed' })
        .mockResolvedValueOnce({ ...mockSale, status: 'confirmed' });
      paymentRepo.create.mockReturnValue({ id: 'pay-3', saleId: 'sale-1', amount: 15000 });
      paymentRepo.save.mockResolvedValue({ id: 'pay-3', amount: 15000 });
      paymentRepo.find.mockResolvedValue([{ id: 'pay-3', amount: 15000 }]);

      await service.addPayment('sale-1', { amount: 15000, paymentMethod: 'card' } as any);

      expect(saleRepo.update).toHaveBeenCalledWith('sale-1', { paymentStatus: 'paid' });
    });

    it('should reject payment on non-confirmed sale', async () => {
      saleRepo.findOne.mockResolvedValue({ ...mockSale, status: 'draft' });

      await expect(service.addPayment('sale-1', { amount: 1000, paymentMethod: 'cash' } as any)).rejects.toThrow(BadRequestException);
    });

    it('should throw NotFoundException when sale does not exist', async () => {
      saleRepo.findOne.mockResolvedValue(null);

      await expect(service.addPayment('nonexistent', { amount: 100, paymentMethod: 'cash' } as any)).rejects.toThrow(NotFoundException);
    });

    it('should transition from unpaid to partial to paid across multiple payments', async () => {
      saleRepo.findOne
        .mockResolvedValueOnce({ ...mockSale, status: 'confirmed' })
        .mockResolvedValueOnce({ ...mockSale, status: 'confirmed', paymentStatus: 'partial' });
      paymentRepo.create.mockReturnValue({ id: 'pay-first', saleId: 'sale-1', amount: 6000 });
      paymentRepo.save.mockResolvedValue({ id: 'pay-first', amount: 6000 });
      paymentRepo.find.mockResolvedValue([{ id: 'pay-first', amount: 6000 }]);

      await service.addPayment('sale-1', { amount: 6000, paymentMethod: 'cash' } as any);
      expect(saleRepo.update).toHaveBeenCalledWith('sale-1', { paymentStatus: 'partial' });

      saleRepo.findOne
        .mockResolvedValueOnce({ ...mockSale, status: 'confirmed', paymentStatus: 'partial' })
        .mockResolvedValueOnce({ ...mockSale, status: 'confirmed', paymentStatus: 'partial' });
      paymentRepo.create.mockReturnValue({ id: 'pay-second', saleId: 'sale-1', amount: 4000 });
      paymentRepo.save.mockResolvedValue({ id: 'pay-second', amount: 4000 });
      paymentRepo.find.mockResolvedValue([{ id: 'pay-first', amount: 6000 }, { id: 'pay-second', amount: 4000 }]);

      await service.addPayment('sale-1', { amount: 4000, paymentMethod: 'card' } as any);
      expect(saleRepo.update).toHaveBeenLastCalledWith('sale-1', { paymentStatus: 'paid' });
    });
  });
});
