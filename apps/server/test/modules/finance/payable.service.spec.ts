import { Repository } from 'typeorm';
import { NotFoundException, BadRequestException } from '@nestjs/common';
import { PayableService } from '@/modules/finance/payable/payable.service';
import { PayableEntity } from '@/modules/finance/payable/entities/payable.entity';
import { OrderNoGenerator } from '@/common/services/order-no-generator';
import { TransactionService } from '@/modules/finance/transaction/transaction.service';

describe('PayableService', () => {
  let service: PayableService;
  let payableRepo: jest.Mocked<Repository<PayableEntity>>;
  let orderNoGenerator: jest.Mocked<OrderNoGenerator>;
  let transactionService: jest.Mocked<TransactionService>;
  let mockQueryBuilder: any;

  const createMockEntity = (overrides: Record<string, any> = {}) => ({
    id: 'payable-1',
    payableNo: 'YF202605260001',
    inboundOrderId: 'inbound-1',
    vendorId: 'vendor-1',
    totalAmount: 20000,
    paidAmount: 0,
    status: 'PENDING',
    dueDate: new Date(Date.now() + 30 * 86400000),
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
    };

    payableRepo = {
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

    service = new PayableService(
      payableRepo as any,
      orderNoGenerator as any,
      transactionService as any,
    );

    jest.clearAllMocks();
  });

  describe('createFromInbound', () => {
    it('should create a payable from inbound', async () => {
      const payload = {
        orderId: 'inbound-1',
        orderNo: 'IN202605260001',
        amount: 20000,
        vendorId: 'vendor-1',
      };

      orderNoGenerator.generate.mockResolvedValue('YF202605260001');
      const entity = createMockEntity();
      payableRepo.create.mockReturnValue(entity);
      payableRepo.save.mockResolvedValue(entity);

      const result = await service.createFromInbound(payload);

      expect(orderNoGenerator.generate).toHaveBeenCalledWith(
        'YF', 'yyyyMMdd', 4, 'payables', 'payable_no',
      );
      expect(payableRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({
          payableNo: 'YF202605260001',
          inboundOrderId: 'inbound-1',
          vendorId: 'vendor-1',
          totalAmount: 20000,
          paidAmount: 0,
          status: 'PENDING',
        }),
      );
      expect(payableRepo.save).toHaveBeenCalled();
      expect(result).toEqual(entity);
    });

    it('should set dueDate 30 days in the future', async () => {
      const payload = {
        orderId: 'inbound-1',
        orderNo: 'IN202605260001',
        amount: 15000,
        vendorId: 'vendor-1',
      };

      orderNoGenerator.generate.mockResolvedValue('YF202605260001');
      const entity = createMockEntity();
      payableRepo.create.mockReturnValue(entity);
      payableRepo.save.mockResolvedValue(entity);

      await service.createFromInbound(payload);

      const createCall = payableRepo.create.mock.calls[0][0] as any;
      const diffMs = createCall.dueDate.getTime() - Date.now();
      expect(diffMs).toBeGreaterThan(29 * 86400000);
      expect(diffMs).toBeLessThan(31 * 86400000);
    });
  });

  describe('findOne', () => {
    it('should return payable with relations', async () => {
      const entity = createMockEntity();
      payableRepo.findOne.mockResolvedValue(entity);

      const result = await service.findOne('payable-1');

      expect(payableRepo.findOne).toHaveBeenCalledWith({
        where: { id: 'payable-1' },
        relations: ['vendor', 'inboundOrder'],
      });
      expect(result).toEqual(entity);
    });

    it('should throw NotFoundException when not found', async () => {
      payableRepo.findOne.mockResolvedValue(null);

      await expect(service.findOne('nonexistent')).rejects.toThrow(NotFoundException);
    });

    it('should throw NotFoundException when soft deleted', async () => {
      payableRepo.findOne.mockResolvedValue(createMockEntity({ deletedAt: new Date() }));

      await expect(service.findOne('deleted')).rejects.toThrow(NotFoundException);
    });
  });

  describe('makePayment', () => {
    it('should update to PARTIAL on partial payment', async () => {
      const entity = createMockEntity();
      payableRepo.findOne.mockResolvedValue(entity);
      payableRepo.save.mockImplementation((e: any) => Promise.resolve(e));
      transactionService.create.mockResolvedValue({} as any);

      const result = await service.makePayment('payable-1', { amount: 8000, description: 'First installment' });

      expect(result.status).toBe('PARTIAL');
      expect(result.paidAmount).toBe(8000);
    });

    it('should update to PAID on full payment', async () => {
      const entity = createMockEntity();
      payableRepo.findOne.mockResolvedValue(entity);
      payableRepo.save.mockImplementation((e: any) => Promise.resolve(e));
      transactionService.create.mockResolvedValue({} as any);

      const result = await service.makePayment('payable-1', { amount: 20000 });

      expect(result.status).toBe('PAID');
      expect(result.paidAmount).toBe(20000);
    });

    it('should throw on over-payment', async () => {
      payableRepo.findOne.mockResolvedValue(createMockEntity());

      await expect(
        service.makePayment('payable-1', { amount: 25000 }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw when already paid', async () => {
      payableRepo.findOne.mockResolvedValue(createMockEntity({ status: 'PAID', paidAmount: 20000 }));

      await expect(
        service.makePayment('payable-1', { amount: 1000 }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should create a transaction record on payment', async () => {
      const entity = createMockEntity();
      payableRepo.findOne.mockResolvedValue(entity);
      payableRepo.save.mockImplementation((e: any) => Promise.resolve(e));
      transactionService.create.mockResolvedValue({ id: 'tx-1' } as any);

      await service.makePayment('payable-1', { amount: 20000, description: 'Full payment' });

      expect(transactionService.create).toHaveBeenCalledWith({
        type: 'EXPENSE',
        amount: 20000,
        direction: 'OUT',
        vendorId: 'vendor-1',
        relatedType: 'payable',
        relatedId: 'payable-1',
        description: 'Full payment',
      });
    });
  });

  describe('findAll', () => {
    it('should return paginated results with filters', async () => {
      const query = { page: 2, pageSize: 5, vendorId: 'vendor-1', status: 'PENDING', startDate: new Date('2026-01-01'), endDate: new Date('2026-12-31') };
      const entity = createMockEntity();
      mockQueryBuilder.getMany.mockResolvedValue([entity]);
      mockQueryBuilder.getCount.mockResolvedValue(1);

      const result = await service.findAll(query as any);

      expect(mockQueryBuilder.leftJoinAndSelect).toHaveBeenCalledWith('p.vendor', 'vendor');
      expect(mockQueryBuilder.leftJoinAndSelect).toHaveBeenCalledWith('p.inboundOrder', 'inboundOrder');
      expect(mockQueryBuilder.andWhere).toHaveBeenCalledWith('p.vendorId = :vendorId', { vendorId: 'vendor-1' });
      expect(mockQueryBuilder.skip).toHaveBeenCalledWith(5);
      expect(result).toEqual({ items: [entity], total: 1, page: 2, pageSize: 5 });
    });
  });

  describe('remove', () => {
    it('should soft remove a non-PAID payable', async () => {
      const entity = createMockEntity();
      payableRepo.findOne.mockResolvedValue(entity);
      payableRepo.softRemove.mockResolvedValue(entity as any);

      const result = await service.remove('payable-1');

      expect(payableRepo.softRemove).toHaveBeenCalledWith(entity);
      expect(result).toEqual({ success: true });
    });

    it('should reject removal of PAID payable', async () => {
      payableRepo.findOne.mockResolvedValue(createMockEntity({ status: 'PAID' }));

      await expect(service.remove('payable-1')).rejects.toThrow(BadRequestException);
    });
  });
});
