import { Repository } from 'typeorm';
import { NotFoundException, BadRequestException } from '@nestjs/common';
import { ReceivableService } from '@/modules/finance/receivable/receivable.service';
import { ReceivableEntity } from '@/modules/finance/receivable/entities/receivable.entity';
import { OrderNoGenerator } from '@/common/services/order-no-generator';
import { TransactionService } from '@/modules/finance/transaction/transaction.service';

describe('ReceivableService', () => {
  let service: ReceivableService;
  let receivableRepo: jest.Mocked<Repository<ReceivableEntity>>;
  let orderNoGenerator: jest.Mocked<OrderNoGenerator>;
  let transactionService: jest.Mocked<TransactionService>;
  let mockQueryBuilder: any;

  const createMockEntity = (overrides: Record<string, any> = {}) => ({
    id: 'receivable-1',
    receivableNo: 'YS202605260001',
    saleOrderId: 'sale-1',
    vendorId: 'customer-1',
    totalAmount: 10000,
    receivedAmount: 0,
    status: 'PENDING',
    dueDate: new Date(Date.now() + 30 * 86400000),
    overdueDays: 0,
    createdAt: new Date(),
    updatedAt: new Date(),
    deletedAt: null,
    ...overrides,
  });

  beforeEach(() => {
    mockQueryBuilder = {
      leftJoinAndSelect: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      orderBy: jest.fn().mockReturnThis(),
      skip: jest.fn().mockReturnThis(),
      take: jest.fn().mockReturnThis(),
      getMany: jest.fn().mockResolvedValue([]),
      getCount: jest.fn().mockResolvedValue(0),
      update: jest.fn().mockReturnThis(),
      set: jest.fn().mockReturnThis(),
      execute: jest.fn().mockResolvedValue({ affected: 0 }),
    };

    receivableRepo = {
      create: jest.fn(),
      save: jest.fn(),
      findOne: jest.fn(),
      createQueryBuilder: jest.fn().mockReturnValue(mockQueryBuilder),
      softRemove: jest.fn(),
    } as any;

    orderNoGenerator = {
      generate: jest.fn(),
      generateForPurchase: jest.fn(),
      generateForInbound: jest.fn(),
    } as any;

    transactionService = {
      create: jest.fn(),
      findAll: jest.fn(),
      findOne: jest.fn(),
    } as any;

    service = new ReceivableService(
      receivableRepo as any,
      orderNoGenerator as any,
      transactionService as any,
    );

    jest.clearAllMocks();
  });

  describe('createFromSale', () => {
    it('should create a receivable from sale', async () => {
      const payload = {
        orderId: 'sale-1',
        orderNo: 'SO202605260001',
        amount: 10000,
        customerId: 'customer-1',
      };

      orderNoGenerator.generate.mockResolvedValue('YS202605260001');
      const entity = createMockEntity();
      receivableRepo.create.mockReturnValue(entity);
      receivableRepo.save.mockResolvedValue(entity);

      const result = await service.createFromSale(payload);

      expect(orderNoGenerator.generate).toHaveBeenCalledWith(
        'YS', 'yyyyMMdd', 4, 'receivables', 'receivable_no',
      );
      expect(receivableRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({
          receivableNo: 'YS202605260001',
          saleOrderId: 'sale-1',
          vendorId: 'customer-1',
          totalAmount: 10000,
          receivedAmount: 0,
          status: 'PENDING',
        }),
      );
      expect(receivableRepo.save).toHaveBeenCalled();
      expect(result).toEqual(entity);
    });

    it('should set dueDate 30 days in the future', async () => {
      const payload = {
        orderId: 'sale-1',
        orderNo: 'SO202605260001',
        amount: 5000,
        customerId: 'customer-1',
      };

      orderNoGenerator.generate.mockResolvedValue('YS202605260001');
      const entity = createMockEntity();
      receivableRepo.create.mockReturnValue(entity);
      receivableRepo.save.mockResolvedValue(entity);

      const before = new Date();
      await service.createFromSale(payload);
      const after = new Date();

      const createCall = receivableRepo.create.mock.calls[0][0] as any;
      expect(createCall.dueDate.getTime()).toBeGreaterThanOrEqual(before.getTime() + 29 * 86400000);
      expect(createCall.dueDate.getTime()).toBeLessThanOrEqual(after.getTime() + 31 * 86400000);
    });
  });

  describe('cancelBySale', () => {
    it('should cancel a pending receivable', async () => {
      const entity = createMockEntity();
      receivableRepo.findOne.mockResolvedValue(entity);
      receivableRepo.save.mockImplementation((e: any) => Promise.resolve(e));

      await service.cancelBySale('sale-1');

      expect(receivableRepo.save).toHaveBeenCalledWith(
        expect.objectContaining({ status: 'CANCELLED' }),
      );
    });

    it('should not cancel an already paid receivable', async () => {
      receivableRepo.findOne.mockResolvedValue(createMockEntity({ status: 'PAID' }));

      await service.cancelBySale('sale-1');
      expect(receivableRepo.save).not.toHaveBeenCalled();
    });

    it('should do nothing when no receivable found', async () => {
      receivableRepo.findOne.mockResolvedValue(null);

      await service.cancelBySale('nonexistent');

      expect(receivableRepo.save).not.toHaveBeenCalled();
    });
  });

  describe('findOne', () => {
    it('should return receivable with relations', async () => {
      const entity = createMockEntity();
      receivableRepo.findOne.mockResolvedValue(entity);

      const result = await service.findOne('receivable-1');

      expect(receivableRepo.findOne).toHaveBeenCalledWith({
        where: { id: 'receivable-1' },
        relations: ['vendor', 'saleOrder'],
      });
      expect(result).toEqual(entity);
    });

    it('should throw NotFoundException when not found', async () => {
      receivableRepo.findOne.mockResolvedValue(null);

      await expect(service.findOne('nonexistent')).rejects.toThrow(NotFoundException);
    });

    it('should throw NotFoundException when soft deleted', async () => {
      receivableRepo.findOne.mockResolvedValue(createMockEntity({ deletedAt: new Date() }));

      await expect(service.findOne('deleted')).rejects.toThrow(NotFoundException);
    });
  });

  describe('receivePayment', () => {
    it('should update to PARTIAL on partial payment', async () => {
      const entity = createMockEntity();
      receivableRepo.findOne.mockResolvedValue(entity);
      receivableRepo.save.mockImplementation((e: any) => Promise.resolve(e));
      transactionService.create.mockResolvedValue({} as any);

      const result = await service.receivePayment('receivable-1', { amount: 3000, description: 'Partial payment' });

      expect(result.status).toBe('PARTIAL');
      expect(result.receivedAmount).toBe(3000);
    });

    it('should update to PAID on full payment', async () => {
      const entity = createMockEntity();
      receivableRepo.findOne.mockResolvedValue(entity);
      receivableRepo.save.mockImplementation((e: any) => Promise.resolve(e));
      transactionService.create.mockResolvedValue({} as any);

      const result = await service.receivePayment('receivable-1', { amount: 10000 });

      expect(result.status).toBe('PAID');
      expect(result.receivedAmount).toBe(10000);
    });

    it('should throw on over-payment', async () => {
      receivableRepo.findOne.mockResolvedValue(createMockEntity());

      await expect(
        service.receivePayment('receivable-1', { amount: 15000 }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw when already paid', async () => {
      receivableRepo.findOne.mockResolvedValue(createMockEntity({ status: 'PAID', receivedAmount: 10000 }));

      await expect(
        service.receivePayment('receivable-1', { amount: 1000 }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should create a transaction record on payment', async () => {
      const entity = createMockEntity();
      receivableRepo.findOne.mockResolvedValue(entity);
      receivableRepo.save.mockImplementation((e: any) => Promise.resolve(e));
      transactionService.create.mockResolvedValue({ id: 'tx-1' } as any);

      await service.receivePayment('receivable-1', { amount: 5000, description: 'First installment' });

      expect(transactionService.create).toHaveBeenCalledWith({
        type: 'INCOME',
        amount: 5000,
        direction: 'IN',
        vendorId: 'customer-1',
        relatedType: 'receivable',
        relatedId: 'receivable-1',
        description: 'First installment',
      });
    });
  });

  describe('markOverdue', () => {
    it('should mark overdue receivables', async () => {
      mockQueryBuilder.execute.mockResolvedValue({ affected: 3 });

      const count = await service.markOverdue();

      expect(mockQueryBuilder.update).toHaveBeenCalled();
      expect(mockQueryBuilder.set).toHaveBeenCalledWith({
        status: 'OVERDUE',
        overdueDays: expect.any(Function),
      });
      expect(mockQueryBuilder.where).toHaveBeenCalledWith('status IN (:...statuses)', { statuses: ['PENDING', 'PARTIAL'] });
      expect(mockQueryBuilder.andWhere).toHaveBeenCalledWith('due_date < NOW()');
      expect(count).toBe(3);
    });

    it('should return 0 when no overdue records', async () => {
      mockQueryBuilder.execute.mockResolvedValue({ affected: 0 });

      const count = await service.markOverdue();
      expect(count).toBe(0);
    });
  });

  describe('findAll', () => {
    it('should return paginated results with filters', async () => {
      const query = { page: 1, pageSize: 10, vendorId: 'customer-1', status: 'PENDING', startDate: new Date('2026-01-01'), endDate: new Date('2026-12-31') };
      const entity = createMockEntity();
      mockQueryBuilder.getMany.mockResolvedValue([entity]);
      mockQueryBuilder.getCount.mockResolvedValue(1);

      const result = await service.findAll(query as any);

      expect(mockQueryBuilder.leftJoinAndSelect).toHaveBeenCalledWith('r.vendor', 'vendor');
      expect(mockQueryBuilder.leftJoinAndSelect).toHaveBeenCalledWith('r.saleOrder', 'saleOrder');
      expect(mockQueryBuilder.andWhere).toHaveBeenCalledWith('r.vendorId = :vendorId', { vendorId: 'customer-1' });
      expect(mockQueryBuilder.andWhere).toHaveBeenCalledWith('r.status = :status', { status: 'PENDING' });
      expect(result).toEqual({ items: [entity], total: 1, page: 1, pageSize: 10 });
    });
  });

  describe('remove', () => {
    it('should soft remove a non-PAID receivable', async () => {
      const entity = createMockEntity();
      receivableRepo.findOne.mockResolvedValue(entity);
      receivableRepo.softRemove.mockResolvedValue(entity as any);

      const result = await service.remove('receivable-1');

      expect(receivableRepo.softRemove).toHaveBeenCalledWith(entity);
      expect(result).toEqual({ success: true });
    });

    it('should reject removal of PAID receivable', async () => {
      receivableRepo.findOne.mockResolvedValue(createMockEntity({ status: 'PAID' }));

      await expect(service.remove('receivable-1')).rejects.toThrow(BadRequestException);
    });
  });
});
