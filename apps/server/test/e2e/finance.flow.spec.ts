import { Repository } from 'typeorm';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { BadRequestException } from '@nestjs/common';
import { ChargeService } from '@/modules/finance/charge/charge.service';
import { ReceivableService } from '@/modules/finance/receivable/receivable.service';
import { PayableService } from '@/modules/finance/payable/payable.service';
import { TransactionService } from '@/modules/finance/transaction/transaction.service';
import { ChargeEntity } from '@/modules/finance/charge/entities/charge.entity';
import { ReceivableEntity } from '@/modules/finance/receivable/entities/receivable.entity';
import { PayableEntity } from '@/modules/finance/payable/entities/payable.entity';
import { TransactionEntity } from '@/modules/finance/transaction/entities/transaction.entity';
import { OrderNoGenerator } from '@/common/services/order-no-generator';
import { CHARGE_APPROVED } from '@/common/events/event.constants';

describe('Finance Flow (E2E) — Charge → Receivable → Payable → Transaction', () => {
  let chargeService: ChargeService;
  let receivableService: ReceivableService;
  let payableService: PayableService;
  let transactionService: TransactionService;
  let chargeRepo: jest.Mocked<Repository<ChargeEntity>>;
  let receivableRepo: jest.Mocked<Repository<ReceivableEntity>>;
  let payableRepo: jest.Mocked<Repository<PayableEntity>>;
  let transactionRepo: jest.Mocked<Repository<TransactionEntity>>;
  let orderNoGenerator: jest.Mocked<OrderNoGenerator>;
  let eventEmitter: jest.Mocked<EventEmitter2>;

  const VENDOR_ID = 'fin-e2e-vendor-1';
  const USER_REQUESTER = 'fin-e2e-user-req';
  const USER_APPROVER = 'fin-e2e-user-app';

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
      update: jest.fn().mockReturnThis(),
      set: jest.fn().mockReturnThis(),
      execute: jest.fn().mockResolvedValue({ affected: 0 }),
    });

    chargeRepo = {
      create: jest.fn(),
      save: jest.fn(),
      findOne: jest.fn(),
      createQueryBuilder: jest.fn().mockReturnValue(mockQb()),
      softRemove: jest.fn(),
    } as any;

    receivableRepo = {
      create: jest.fn(),
      save: jest.fn(),
      findOne: jest.fn(),
      createQueryBuilder: jest.fn().mockReturnValue(mockQb()),
      softRemove: jest.fn(),
    } as any;

    payableRepo = {
      create: jest.fn(),
      save: jest.fn(),
      findOne: jest.fn(),
      createQueryBuilder: jest.fn().mockReturnValue(mockQb()),
      softRemove: jest.fn(),
    } as any;

    transactionRepo = {
      create: jest.fn(),
      save: jest.fn(),
      findOne: jest.fn(),
      createQueryBuilder: jest.fn().mockReturnValue(mockQb()),
    } as any;

    orderNoGenerator = {
      generate: jest.fn(),
      generateForPurchase: jest.fn(),
      generateForInbound: jest.fn(),
    } as any;

    eventEmitter = { emit: jest.fn() } as any;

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

    chargeService = new ChargeService(
      chargeRepo as any,
      orderNoGenerator as any,
      eventEmitter as any,
    );

    jest.clearAllMocks();
  });

  describe('Charge Management: Create → Approve/Reject', () => {
    it('should create a draft charge with FY prefix', async () => {
      orderNoGenerator.generate.mockResolvedValue('FY202605260001');
      const mockCharge: any = {
        id: 'charge-flow-1',
        chargeNo: 'FY202605260001',
        vendorId: VENDOR_ID,
        type: '租金',
        amount: 5000,
        description: 'Office rent',
        status: 'DRAFT',
        createdBy: USER_REQUESTER,
        approvedBy: null,
        approvedAt: null,
        rejectReason: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      chargeRepo.create.mockReturnValue(mockCharge);
      chargeRepo.save.mockResolvedValue(mockCharge);

      const result = await chargeService.create({
        vendorId: VENDOR_ID,
        type: '租金',
        amount: 5000,
        description: 'Office rent',
      }, USER_REQUESTER);

      expect(result.status).toBe('DRAFT');
      expect(result.chargeNo).toMatch(/^FY/);
      expect(result.createdBy).toBe(USER_REQUESTER);
    });

    it('should approve charge when approver is not creator', async () => {
      const draftCharge: any = {
        id: 'charge-flow-1',
        chargeNo: 'FY202605260001',
        vendorId: VENDOR_ID,
        type: '租金',
        amount: 5000,
        status: 'DRAFT',
        createdBy: USER_REQUESTER,
        approvedBy: null,
        approvedAt: null,
      };
      chargeRepo.findOne.mockResolvedValue(draftCharge);
      chargeRepo.save.mockImplementation((e: any) => Promise.resolve({
        ...e, status: 'APPROVED', approvedBy: USER_APPROVER, approvedAt: new Date(),
      }));

      const result = await chargeService.approve('charge-flow-1', USER_APPROVER);

      expect(result.status).toBe('APPROVED');
      expect(result.approvedBy).toBe(USER_APPROVER);
      expect(eventEmitter.emit).toHaveBeenCalledWith(CHARGE_APPROVED, {
        chargeId: 'charge-flow-1',
        chargeNo: 'FY202605260001',
        amount: 5000,
        vendorId: VENDOR_ID,
        description: undefined,
      });
    });

    it('should reject when approver is the applicant', async () => {
      chargeRepo.findOne.mockResolvedValue({
        id: 'charge-flow-1', status: 'DRAFT', createdBy: 'same-user',
      } as any);

      await expect(
        chargeService.approve('charge-flow-1', 'same-user'),
      ).rejects.toThrow('审批人不能是申请人本人');
    });

    it('should reject charge with reason', async () => {
      const draftCharge: any = {
        id: 'charge-flow-2',
        chargeNo: 'FY202605260002',
        status: 'DRAFT',
        createdBy: USER_REQUESTER,
      };
      chargeRepo.findOne.mockResolvedValue(draftCharge);
      chargeRepo.save.mockImplementation((e: any) => Promise.resolve({
        ...e, status: 'REJECTED', rejectReason: '金额不合理',
      }));

      const result = await chargeService.reject('charge-flow-2', '金额不合理', USER_APPROVER);

      expect(result.status).toBe('REJECTED');
      expect(result.rejectReason).toBe('金额不合理');
    });

    it('should require reason when rejecting', async () => {
      chargeRepo.findOne.mockResolvedValue({ id: 'c', status: 'DRAFT' } as any);

      await expect(
        chargeService.reject('c', '', USER_APPROVER),
      ).rejects.toThrow('驳回操作必须填写驳回原因');
    });
  });

  describe('Receivable Flow: Sale → Receivable → Payment → Transaction', () => {
    const saleOrderId = 'sale-e2e-rec';
    const customerId = 'cust-e2e-rec';

    it('should create receivable from sale confirmation', async () => {
      orderNoGenerator.generate.mockResolvedValue('YS202605260001');
      const mockRec: any = {
        id: 'rec-flow-1',
        receivableNo: 'YS202605260001',
        saleOrderId,
        vendorId: customerId,
        totalAmount: 15000,
        receivedAmount: 0,
        status: 'PENDING',
        dueDate: new Date(Date.now() + 30 * 86400000),
        overdueDays: 0,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      receivableRepo.create.mockReturnValue(mockRec);
      receivableRepo.save.mockResolvedValue(mockRec);

      const rec = await receivableService.createFromSale({
        orderId: saleOrderId,
        orderNo: 'SO202605260001',
        amount: 15000,
        customerId,
      });

      expect(rec.status).toBe('PENDING');
      expect(rec.totalAmount).toBe(15000);
      expect(rec.receivableNo).toMatch(/^YS/);
    });

    it('should process partial payment → PARTIAL status + transaction', async () => {
      const mockRec: any = {
        id: 'rec-flow-1',
        receivableNo: 'YS202605260001',
        vendorId: customerId,
        totalAmount: 15000,
        receivedAmount: 0,
        status: 'PENDING',
      };
      receivableRepo.findOne.mockResolvedValue(mockRec);
      orderNoGenerator.generate.mockResolvedValue('LS202605260001');
      receivableRepo.save.mockImplementation((e: any) => Promise.resolve({
        ...e, receivedAmount: 5000, status: 'PARTIAL',
      }));
      transactionRepo.create.mockReturnValue({ id: 'tx-1' } as any);
      transactionRepo.save.mockResolvedValue({ id: 'tx-1' } as any);

      const result = await receivableService.receivePayment('rec-flow-1', {
        amount: 5000,
        description: 'First installment',
      });

      expect(result.status).toBe('PARTIAL');
      expect(result.receivedAmount).toBe(5000);
      expect(transactionRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'INCOME', amount: 5000, direction: 'IN', relatedType: 'receivable',
        }),
      );
    });

    it('should process full payment → PAID status + second transaction', async () => {
      const mockRec: any = {
        id: 'rec-flow-1',
        receivableNo: 'YS202605260001',
        vendorId: customerId,
        totalAmount: 15000,
        receivedAmount: 5000,
        status: 'PARTIAL',
      };
      receivableRepo.findOne.mockResolvedValue(mockRec);
      orderNoGenerator.generate.mockResolvedValue('LS202605260002');
      receivableRepo.save.mockImplementation((e: any) => Promise.resolve({
        ...e, receivedAmount: 15000, status: 'PAID',
      }));
      transactionRepo.create.mockReturnValue({ id: 'tx-2' } as any);
      transactionRepo.save.mockResolvedValue({ id: 'tx-2' } as any);

      const result = await receivableService.receivePayment('rec-flow-1', {
        amount: 10000,
      });

      expect(result.status).toBe('PAID');
      expect(result.receivedAmount).toBe(15000);
    });

    it('should prevent over-payment', async () => {
      receivableRepo.findOne.mockResolvedValue({
        id: 'rec-over', totalAmount: 5000, receivedAmount: 0, status: 'PENDING', vendorId: customerId,
      } as any);

      await expect(
        receivableService.receivePayment('rec-over', { amount: 6000 }),
      ).rejects.toThrow('收款金额不能超过应收总额');
    });

    it('should mark overdue receivables', async () => {
      const mockQb = {
        update: jest.fn().mockReturnThis(),
        set: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        execute: jest.fn().mockResolvedValue({ affected: 2 }),
      };
      receivableRepo.createQueryBuilder.mockReturnValue(mockQb as any);

      const count = await receivableService.markOverdue();

      expect(mockQb.where).toHaveBeenCalledWith('status IN (:...statuses)', {
        statuses: ['PENDING', 'PARTIAL'],
      });
      expect(count).toBe(2);
    });
  });

  describe('Payable Flow: Inbound → Payable → Payment → Transaction', () => {
    const inboundOrderId = 'inbound-e2e-pay';

    it('should create payable from inbound confirmation', async () => {
      orderNoGenerator.generate.mockResolvedValue('YF202605260001');
      const mockPay: any = {
        id: 'pay-flow-1',
        payableNo: 'YF202605260001',
        inboundOrderId,
        vendorId: VENDOR_ID,
        totalAmount: 30000,
        paidAmount: 0,
        status: 'PENDING',
        dueDate: new Date(Date.now() + 30 * 86400000),
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      payableRepo.create.mockReturnValue(mockPay);
      payableRepo.save.mockResolvedValue(mockPay);

      const pay = await payableService.createFromInbound({
        orderId: inboundOrderId,
        orderNo: 'IN202605260001',
        amount: 30000,
        vendorId: VENDOR_ID,
      });

      expect(pay.status).toBe('PENDING');
      expect(pay.totalAmount).toBe(30000);
      expect(pay.payableNo).toMatch(/^YF/);
    });

    it('should make full payment → PAID status + expense transaction', async () => {
      const mockPay: any = {
        id: 'pay-flow-1',
        payableNo: 'YF202605260001',
        vendorId: VENDOR_ID,
        totalAmount: 30000,
        paidAmount: 0,
        status: 'PENDING',
      };
      payableRepo.findOne.mockResolvedValue(mockPay);
      orderNoGenerator.generate.mockResolvedValue('LS202605260003');
      payableRepo.save.mockImplementation((e: any) => Promise.resolve({
        ...e, paidAmount: 30000, status: 'PAID',
      }));
      transactionRepo.create.mockReturnValue({ id: 'tx-3' } as any);
      transactionRepo.save.mockResolvedValue({ id: 'tx-3' } as any);

      const result = await payableService.makePayment('pay-flow-1', {
        amount: 30000,
        description: 'Full payment',
      });

      expect(result.status).toBe('PAID');
      expect(result.paidAmount).toBe(30000);
      expect(transactionRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'EXPENSE', amount: 30000, direction: 'OUT', relatedType: 'payable',
        }),
      );
    });

    it('should prevent over-payment on payable', async () => {
      payableRepo.findOne.mockResolvedValue({
        id: 'pay-over', totalAmount: 8000, paidAmount: 0, status: 'PENDING', vendorId: VENDOR_ID,
      } as any);

      await expect(
        payableService.makePayment('pay-over', { amount: 10000 }),
      ).rejects.toThrow('付款金额不能超过应付总额');
    });

    it('should create transaction on every payment', async () => {
      const mockPay: any = {
        id: 'pay-flow-2',
        payableNo: 'YF202605260002',
        vendorId: VENDOR_ID,
        totalAmount: 5000,
        paidAmount: 0,
        status: 'PENDING',
      };
      payableRepo.findOne.mockResolvedValue(mockPay);
      orderNoGenerator.generate.mockResolvedValue('LS202605260004');
      payableRepo.save.mockImplementation((e: any) => Promise.resolve({
        ...e, paidAmount: 5000, status: 'PAID',
      }));
      transactionRepo.create.mockReturnValue({ id: 'tx-4' } as any);
      transactionRepo.save.mockResolvedValue({ id: 'tx-4' } as any);

      await payableService.makePayment('pay-flow-2', { amount: 5000 });

      expect(transactionRepo.create).toHaveBeenCalledTimes(1);
      expect(transactionRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({ amount: 5000 }),
      );
    });
  });

  describe('Transaction Flow: Verify auto-created ledgers', () => {
    it('should query transactions by type and direction', async () => {
      const mockQb: any = {
        leftJoinAndSelect: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        orderBy: jest.fn().mockReturnThis(),
        skip: jest.fn().mockReturnThis(),
        take: jest.fn().mockReturnThis(),
        getMany: jest.fn().mockResolvedValue([
          { id: 'tx-1', type: 'INCOME', amount: 5000, direction: 'IN' },
          { id: 'tx-2', type: 'INCOME', amount: 10000, direction: 'IN' },
          { id: 'tx-3', type: 'EXPENSE', amount: 30000, direction: 'OUT' },
        ]),
        getCount: jest.fn().mockResolvedValue(3),
      };
      transactionRepo.createQueryBuilder.mockReturnValue(mockQb);

      const result = await transactionService.findAll({
        type: 'INCOME',
        direction: 'IN',
        page: 1,
        pageSize: 10,
      } as any);

      expect(result.total).toBe(3);
      expect(result.items).toHaveLength(3);
      expect(mockQb.andWhere).toHaveBeenCalledWith('t.type = :type', { type: 'INCOME' });
      expect(mockQb.andWhere).toHaveBeenCalledWith('t.direction = :direction', { direction: 'IN' });
    });
  });
});
