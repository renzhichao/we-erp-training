import { Repository } from 'typeorm';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { ReceivableService } from '@/modules/finance/receivable/receivable.service';
import { PayableService } from '@/modules/finance/payable/payable.service';
import { TransactionService } from '@/modules/finance/transaction/transaction.service';
import { ReceivableEntity } from '@/modules/finance/receivable/entities/receivable.entity';
import { PayableEntity } from '@/modules/finance/payable/entities/payable.entity';
import { TransactionEntity } from '@/modules/finance/transaction/entities/transaction.entity';
import { OrderNoGenerator } from '@/common/services/order-no-generator';

describe('Finance Flow Integration', () => {
  let receivableService: ReceivableService;
  let payableService: PayableService;
  let transactionService: TransactionService;
  let receivableRepo: jest.Mocked<Repository<ReceivableEntity>>;
  let payableRepo: jest.Mocked<Repository<PayableEntity>>;
  let transactionRepo: jest.Mocked<Repository<TransactionEntity>>;
  let orderNoGenerator: jest.Mocked<OrderNoGenerator>;

  beforeEach(() => {
    receivableRepo = {
      create: jest.fn(),
      save: jest.fn(),
      findOne: jest.fn(),
      createQueryBuilder: jest.fn(() => ({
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
      })),
      softRemove: jest.fn(),
    } as any;

    payableRepo = {
      create: jest.fn(),
      save: jest.fn(),
      findOne: jest.fn(),
      createQueryBuilder: jest.fn(() => ({
        leftJoinAndSelect: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        orderBy: jest.fn().mockReturnThis(),
        skip: jest.fn().mockReturnThis(),
        take: jest.fn().mockReturnThis(),
        getMany: jest.fn().mockResolvedValue([]),
        getCount: jest.fn().mockResolvedValue(0),
      })),
      softRemove: jest.fn(),
    } as any;

    transactionRepo = {
      create: jest.fn(),
      save: jest.fn(),
      findOne: jest.fn(),
      createQueryBuilder: jest.fn(() => ({
        leftJoinAndSelect: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        orderBy: jest.fn().mockReturnThis(),
        skip: jest.fn().mockReturnThis(),
        take: jest.fn().mockReturnThis(),
        getMany: jest.fn().mockResolvedValue([]),
        getCount: jest.fn().mockResolvedValue(0),
      })),
    } as any;

    orderNoGenerator = {
      generate: jest.fn(),
      generateForPurchase: jest.fn(),
      generateForInbound: jest.fn(),
    } as any;

    transactionService = new TransactionService(
      transactionRepo as any,
      orderNoGenerator as any,
    );

    receivableService = new ReceivableService(
      receivableRepo as any,
      orderNoGenerator as any,
      transactionService as any,
    );

    payableService = new PayableService(
      payableRepo as any,
      orderNoGenerator as any,
      transactionService as any,
    );

    jest.clearAllMocks();
  });

  const saleId = 'sale-flow-1';
  const inboundId = 'inbound-flow-1';
  const vendorId = 'vendor-flow-1';
  const customerId = 'customer-flow-1';

  describe('Sale → Receivable → Payment → Transaction', () => {
    it('should complete full flow: sale confirmed → receivable → payment → transaction recorded', async () => {
      // Step 1: Create receivable from sale confirmation
      orderNoGenerator.generate.mockResolvedValue('YS202605260001');
      const mockReceivable: any = {
        id: 'rec-flow-1',
        receivableNo: 'YS202605260001',
        saleOrderId: saleId,
        vendorId: customerId,
        totalAmount: 15000,
        receivedAmount: 0,
        status: 'PENDING',
        dueDate: new Date(Date.now() + 30 * 86400000),
        overdueDays: 0,
        createdAt: new Date(),
        updatedAt: new Date(),
        deletedAt: null,
      };
      receivableRepo.create.mockReturnValue(mockReceivable);
      receivableRepo.save.mockResolvedValue(mockReceivable);

      const receivable = await receivableService.createFromSale({
        orderId: saleId,
        orderNo: 'SO202605260001',
        amount: 15000,
        customerId,
      });

      expect(receivable.status).toBe('PENDING');
      expect(receivable.totalAmount).toBe(15000);
      expect(receivable.receivableNo).toBe('YS202605260001');

      // Step 2: Receive payment (partial)
      orderNoGenerator.generate.mockResolvedValue('LS202605260001');
      receivableRepo.findOne.mockResolvedValue({ ...mockReceivable, status: 'PENDING', receivedAmount: 0 });
      const partialSave: any = { ...mockReceivable, receivedAmount: 5000, status: 'PARTIAL' };
      receivableRepo.save.mockResolvedValue(partialSave);
      transactionRepo.create.mockReturnValue({ id: 'tx-1' } as any);
      transactionRepo.save.mockResolvedValue({ id: 'tx-1' } as any);

      const partialResult = await receivableService.receivePayment('rec-flow-1', {
        amount: 5000,
        description: 'First installment',
      });

      expect(partialResult.status).toBe('PARTIAL');
      expect(partialResult.receivedAmount).toBe(5000);

      // Step 3: Verify transaction was created
      expect(transactionRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'INCOME',
          amount: 5000,
          direction: 'IN',
          vendorId: customerId,
          relatedType: 'receivable',
          relatedId: 'rec-flow-1',
        }),
      );

      // Step 4: Receive remaining payment (full)
      orderNoGenerator.generate.mockResolvedValue('LS202605260002');
      receivableRepo.findOne.mockResolvedValue({ ...mockReceivable, status: 'PARTIAL', receivedAmount: 5000 });
      const fullSave: any = { ...mockReceivable, receivedAmount: 15000, status: 'PAID' };
      receivableRepo.save.mockResolvedValue(fullSave);
      transactionRepo.create.mockReturnValue({ id: 'tx-2' } as any);
      transactionRepo.save.mockResolvedValue({ id: 'tx-2' } as any);

      const fullResult = await receivableService.receivePayment('rec-flow-1', {
        amount: 10000,
      });

      expect(fullResult.status).toBe('PAID');
      expect(fullResult.receivedAmount).toBe(15000);

      // Step 5: Verify total transactions = 2
      expect(transactionRepo.save).toHaveBeenCalledTimes(2);
    });
  });

  describe('Inbound → Payable → Payment → Transaction', () => {
    it('should complete full flow: inbound confirmed → payable → payment → transaction recorded', async () => {
      // Step 1: Create payable from inbound
      orderNoGenerator.generate.mockResolvedValue('YF202605260001');
      const mockPayable: any = {
        id: 'pay-flow-1',
        payableNo: 'YF202605260001',
        inboundOrderId: inboundId,
        vendorId,
        totalAmount: 30000,
        paidAmount: 0,
        status: 'PENDING',
        dueDate: new Date(Date.now() + 30 * 86400000),
        createdAt: new Date(),
        updatedAt: new Date(),
        deletedAt: null,
      };
      payableRepo.create.mockReturnValue(mockPayable);
      payableRepo.save.mockResolvedValue(mockPayable);

      const payable = await payableService.createFromInbound({
        orderId: inboundId,
        orderNo: 'IN202605260001',
        amount: 30000,
        vendorId,
      });

      expect(payable.status).toBe('PENDING');
      expect(payable.totalAmount).toBe(30000);
      expect(payable.payableNo).toBe('YF202605260001');

      // Step 2: Make full payment
      orderNoGenerator.generate.mockResolvedValue('LS202605260003');
      payableRepo.findOne.mockResolvedValue({ ...mockPayable, status: 'PENDING', paidAmount: 0 });
      const paidSave: any = { ...mockPayable, paidAmount: 30000, status: 'PAID' };
      payableRepo.save.mockResolvedValue(paidSave);
      transactionRepo.create.mockReturnValue({ id: 'tx-3' } as any);
      transactionRepo.save.mockResolvedValue({ id: 'tx-3' } as any);

      const result = await payableService.makePayment('pay-flow-1', {
        amount: 30000,
        description: 'Full payment for inbound',
      });

      expect(result.status).toBe('PAID');
      expect(result.paidAmount).toBe(30000);

      // Step 3: Verify transaction created
      expect(transactionRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'EXPENSE',
          amount: 30000,
          direction: 'OUT',
          vendorId,
          relatedType: 'payable',
          relatedId: 'pay-flow-1',
        }),
      );
    });
  });

  describe('Data consistency', () => {
    it('should not allow payment exceeding receivable total', async () => {
      const mockReceivable: any = {
        id: 'rec-consistency-1',
        receivableNo: 'YS202605260002',
        saleOrderId: saleId,
        vendorId: customerId,
        totalAmount: 5000,
        receivedAmount: 0,
        status: 'PENDING',
        dueDate: new Date(),
        overdueDays: 0,
        createdAt: new Date(),
        updatedAt: new Date(),
        deletedAt: null,
      };

      receivableRepo.findOne.mockResolvedValue(mockReceivable);

      await expect(
        receivableService.receivePayment('rec-consistency-1', { amount: 6000 }),
      ).rejects.toThrow('收款金额不能超过应收总额');
    });

    it('should not allow payment exceeding payable total', async () => {
      const mockPayable: any = {
        id: 'pay-consistency-1',
        payableNo: 'YF202605260002',
        inboundOrderId: inboundId,
        vendorId,
        totalAmount: 8000,
        paidAmount: 0,
        status: 'PENDING',
        dueDate: new Date(),
        createdAt: new Date(),
        updatedAt: new Date(),
        deletedAt: null,
      };

      payableRepo.findOne.mockResolvedValue(mockPayable);

      await expect(
        payableService.makePayment('pay-consistency-1', { amount: 10000 }),
      ).rejects.toThrow('付款金额不能超过应付总额');
    });

    it('should not double-pay an already paid receivable', async () => {
      receivableRepo.findOne.mockResolvedValue({
        id: 'rec-paid-1',
        totalAmount: 5000,
        receivedAmount: 5000,
        status: 'PAID',
        vendorId: customerId,
        receivableNo: 'YS202605260003',
      } as any);

      await expect(
        receivableService.receivePayment('rec-paid-1', { amount: 1000 }),
      ).rejects.toThrow('该应收记录已结清');
    });

    it('should not double-pay an already paid payable', async () => {
      payableRepo.findOne.mockResolvedValue({
        id: 'pay-paid-1',
        totalAmount: 5000,
        paidAmount: 5000,
        status: 'PAID',
        vendorId,
        payableNo: 'YF202605260003',
      } as any);

      await expect(
        payableService.makePayment('pay-paid-1', { amount: 1000 }),
      ).rejects.toThrow('该应付记录已结清');
    });
  });
});
