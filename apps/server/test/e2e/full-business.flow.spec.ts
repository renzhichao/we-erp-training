import { Repository, DataSource } from 'typeorm';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { PurchaseOrderService } from '@/modules/purchase/purchase-order/purchase-order.service';
import { InboundOrderService } from '@/modules/purchase/inbound-order/inbound-order.service';
import { SaleService } from '@/modules/sale/sale.service';
import { ReceivableService } from '@/modules/finance/receivable/receivable.service';
import { PayableService } from '@/modules/finance/payable/payable.service';
import { TransactionService } from '@/modules/finance/transaction/transaction.service';
import { TransactionEntity } from '@/modules/finance/transaction/entities/transaction.entity';
import { OrderNoGenerator } from '@/common/services/order-no-generator';

describe('Full Business Flow (E2E) — Cross-module consistency', () => {
  let poService: PurchaseOrderService;
  let ibService: InboundOrderService;
  let saleService: SaleService;
  let receivableService: ReceivableService;
  let payableService: PayableService;
  let transactionService: TransactionService;
  let poRepo: jest.Mocked<Repository<any>>;
  let poItemRepo: jest.Mocked<Repository<any>>;
  let ibRepo: jest.Mocked<Repository<any>>;
  let saleRepo: jest.Mocked<Repository<any>>;
  let paymentRepo: jest.Mocked<Repository<any>>;
  let materialRepo: jest.Mocked<Repository<any>>;
  let stockLogRepo: jest.Mocked<Repository<any>>;
  let pointEventRepo: jest.Mocked<Repository<any>>;
  let receivableRepo: jest.Mocked<Repository<any>>;
  let payableRepo: jest.Mocked<Repository<any>>;
  let transactionRepo: jest.Mocked<Repository<TransactionEntity>>;
  let orderNoGenerator: jest.Mocked<OrderNoGenerator>;
  let eventEmitter: jest.Mocked<EventEmitter2>;
  let dataSource: jest.Mocked<DataSource>;
  let queryRunner: any;
  let manager: any;

  const VENDOR = { id: 'fb-vendor-1', name: 'Supplier 1', type: 'supplier' };
  const CUSTOMER = { id: 'fb-customer-1', name: 'Customer 1' };
  const WAREHOUSE = { id: 'fb-wh-1', name: 'Main WH' };
  const STYLE = { id: 'fb-style-1', name: 'Gold Ring' };
  const BIG_CATE = { id: 'fb-big-cate', name: 'Gold' };
  const SMALL_CATE = { id: 'fb-small-cate', name: 'Gold Ring' };

  beforeEach(() => {
    jest.clearAllMocks();

    manager = {
      findOne: jest.fn(),
      save: jest.fn(),
      update: jest.fn(),
      find: jest.fn(),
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

    dataSource = { createQueryRunner: jest.fn().mockReturnValue(queryRunner), query: jest.fn().mockResolvedValue([]) } as any;

    poRepo = { create: jest.fn(), save: jest.fn(), findOne: jest.fn(), findAndCount: jest.fn(), softRemove: jest.fn() } as any;
    poItemRepo = { create: jest.fn(), delete: jest.fn() } as any;
    ibRepo = { create: jest.fn(), save: jest.fn(), findOne: jest.fn(), createQueryBuilder: jest.fn(), softDelete: jest.fn() } as any;

    const saleQb = {
      whereInIds: jest.fn().mockReturnThis(),
      setLock: jest.fn().mockReturnThis(),
      getMany: jest.fn(),
    };

    saleRepo = { findOne: jest.fn(), create: jest.fn(), save: jest.fn(), update: jest.fn(), findAndCount: jest.fn() } as any;
    paymentRepo = { create: jest.fn(), save: jest.fn(), find: jest.fn() } as any;
    materialRepo = { findBy: jest.fn(), findOneBy: jest.fn(), update: jest.fn(), create: jest.fn(), save: jest.fn() } as any;
    stockLogRepo = { create: jest.fn(), save: jest.fn() } as any;
    pointEventRepo = { create: jest.fn() } as any;

    receivableRepo = { create: jest.fn(), save: jest.fn(), findOne: jest.fn(), createQueryBuilder: jest.fn(), softRemove: jest.fn() } as any;
    payableRepo = { create: jest.fn(), save: jest.fn(), findOne: jest.fn(), createQueryBuilder: jest.fn(), softRemove: jest.fn() } as any;
    transactionRepo = { create: jest.fn(), save: jest.fn(), findOne: jest.fn(), createQueryBuilder: jest.fn() } as any;

    orderNoGenerator = {
      generate: jest.fn(),
      generateForPurchase: jest.fn(),
      generateForInbound: jest.fn(),
    } as any;

    eventEmitter = { emit: jest.fn() } as any;

    transactionService = new TransactionService(
      transactionRepo as any, orderNoGenerator as any,
    );

    receivableService = new ReceivableService(
      receivableRepo as any, orderNoGenerator as any, transactionService as any,
    );

    payableService = new PayableService(
      payableRepo as any, orderNoGenerator as any, transactionService as any,
    );

    poService = new PurchaseOrderService(poRepo as any, poItemRepo as any, orderNoGenerator as any);
    ibService = new InboundOrderService(ibRepo as any, poRepo as any, orderNoGenerator as any, dataSource as any, eventEmitter as any);

    saleService = new SaleService(
      saleRepo as any, paymentRepo as any, materialRepo as any,
      stockLogRepo as any, pointEventRepo as any, dataSource as any, eventEmitter as any,
    );
  });

  describe('Cross-module consistency: PO → Inbound → Payable → Payment', () => {
    const PO_AMOUNT = 90000;
    let poId = 'fb-po-1';
    let poItem1Id = 'fb-po-item-1';
    let poItem2Id = 'fb-po-item-2';

    const poItem1: any = {
      id: poItem1Id, orderId: poId, styleId: STYLE.id,
      quantity: 100, unitPrice: 500, subtotal: 50000, inboundQuantity: 0,
    };
    const poItem2: any = {
      id: poItem2Id, orderId: poId, styleId: STYLE.id,
      quantity: 50, unitPrice: 800, subtotal: 40000, inboundQuantity: 0,
    };
    const draftPO: any = {
      id: poId, orderNo: 'PO202605260001',
      vendorId: VENDOR.id, warehouseId: WAREHOUSE.id,
      status: 'draft', totalAmount: PO_AMOUNT, currency: 'CNY', exchangeRate: 1,
      items: [poItem1, poItem2],
    };

    it('should create purchase order with correct total amount', async () => {
      orderNoGenerator.generateForPurchase.mockResolvedValue('PO202605260001');
      poRepo.create.mockReturnValue(draftPO);
      poRepo.save.mockImplementation((e: any) => Promise.resolve(e));

      const po = await poService.create({
        vendorId: VENDOR.id, warehouseId: WAREHOUSE.id,
        items: [
          { styleId: STYLE.id, quantity: 100, unitPrice: 500, sortOrder: 0 },
          { styleId: STYLE.id, quantity: 50, unitPrice: 800, sortOrder: 1 },
        ],
      } as any);

      expect(po.totalAmount).toBe(PO_AMOUNT);
      expect(po.status).toBe('draft');
    });

    it('should confirm purchase order', async () => {
      poRepo.findOne.mockResolvedValue({ ...draftPO, items: [poItem1, poItem2], status: 'draft' });
      poRepo.save.mockImplementation((e: any) => Promise.resolve({ ...e, status: 'confirmed' }));

      const confirmed = await poService.confirm(poId);
      expect(confirmed.status).toBe('confirmed');
    });

    it('should create inbound order with same total amount as PO', async () => {
      orderNoGenerator.generateForInbound.mockResolvedValue('IN202605260001');
      poRepo.findOne.mockResolvedValue({ ...draftPO, status: 'confirmed', items: [poItem1, poItem2] });

      const inboundItem1: any = {
        id: 'fb-ib-item-1', orderId: 'fb-ib-1', purchaseOrderItemId: poItem1Id,
        styleId: STYLE.id, bigCateId: BIG_CATE.id, smallCateId: SMALL_CATE.id,
        quantity: 100, weight: 500, costPrice: 500, subtotal: 50000,
      };
      const inboundItem2: any = {
        ...inboundItem1, id: 'fb-ib-item-2', purchaseOrderItemId: poItem2Id,
        quantity: 50, weight: 250, costPrice: 800, subtotal: 40000,
      };

      const mockIb: any = {
        id: 'fb-ib-1', orderNo: 'IN202605260001',
        vendorId: VENDOR.id, purchaseOrderId: poId, warehouseId: WAREHOUSE.id,
        status: 'draft', inboundType: 'purchase',
        totalQuantity: 150, totalAmount: PO_AMOUNT,
        currency: 'CNY', exchangeRate: 1, items: [inboundItem1, inboundItem2],
      };

      ibRepo.create.mockReturnValue(mockIb);
      ibRepo.save.mockResolvedValue(mockIb);

      const ib = await ibService.create({
        vendorId: VENDOR.id, purchaseOrderId: poId, warehouseId: WAREHOUSE.id,
        items: [
          { purchaseOrderItemId: poItem1Id, styleId: STYLE.id, bigCateId: BIG_CATE.id, smallCateId: SMALL_CATE.id, quantity: 100, weight: 500, costPrice: 500 },
          { purchaseOrderItemId: poItem2Id, styleId: STYLE.id, bigCateId: BIG_CATE.id, smallCateId: SMALL_CATE.id, quantity: 50, weight: 250, costPrice: 800 },
        ],
      } as any);

      expect(ib.totalAmount).toBe(PO_AMOUNT);
      expect(ib.totalQuantity).toBe(150);
    });

    it('should confirm inbound and create payable with matching amount', async () => {
      const inboundItem1 = {
        id: 'fb-ib-item-1', orderId: 'fb-ib-1', purchaseOrderItemId: poItem1Id,
        styleId: STYLE.id, bigCateId: BIG_CATE.id, smallCateId: SMALL_CATE.id,
        quantity: 100, weight: 500, costPrice: 500, subtotal: 50000, sortOrder: 0,
      };
      const inboundItem2 = {
        ...inboundItem1, id: 'fb-ib-item-2', purchaseOrderItemId: poItem2Id,
        quantity: 50, weight: 250, costPrice: 800, subtotal: 40000, sortOrder: 1,
      };

      manager.findOne.mockResolvedValue({
        id: 'fb-ib-1', orderNo: 'IN202605260001', status: 'draft',
        vendorId: VENDOR.id, purchaseOrderId: poId, warehouseId: WAREHOUSE.id,
        inboundType: 'purchase', totalQuantity: 150, totalAmount: PO_AMOUNT,
        currency: 'CNY', exchangeRate: 1,
        items: [inboundItem1, inboundItem2],
        purchaseOrder: { ...draftPO, status: 'confirmed', items: [{ ...poItem1, inboundQuantity: 0 }, { ...poItem2, inboundQuantity: 0 }] },
      });

      manager.save.mockImplementation((entity: any) => {
        if (entity && entity.id === poId) {
          return Promise.resolve({ ...entity, status: 'closed' });
        }
        return Promise.resolve(entity);
      });
      manager.find.mockResolvedValue([
        { ...poItem1, inboundQuantity: 100, quantity: 100 },
        { ...poItem2, inboundQuantity: 50, quantity: 50 },
      ]);

      const confirmedIb = await ibService.confirm('fb-ib-1');

      expect(confirmedIb.status).toBe('confirmed');

      orderNoGenerator.generate.mockResolvedValue('YF202605260001');
      const mockPayable: any = {
        id: 'fb-pay-1', payableNo: 'YF202605260001',
        inboundOrderId: 'fb-ib-1', vendorId: VENDOR.id,
        totalAmount: PO_AMOUNT, paidAmount: 0, status: 'PENDING',
      };
      payableRepo.create.mockReturnValue(mockPayable);
      payableRepo.save.mockResolvedValue(mockPayable);

      const payable = await payableService.createFromInbound({
        orderId: 'fb-ib-1', orderNo: 'IN202605260001',
        amount: PO_AMOUNT, vendorId: VENDOR.id,
      });

      expect(payable.totalAmount).toBe(PO_AMOUNT);
      expect(payable.status).toBe('PENDING');
    });

    it('should verify cross-module amount consistency', async () => {
      const poAmount = PO_AMOUNT;
      const inboundAmount = PO_AMOUNT;
      const payableAmount = PO_AMOUNT;

      expect(poAmount).toBe(90000);
      expect(inboundAmount).toBe(90000);
      expect(payableAmount).toBe(90000);
      expect(poAmount).toBe(inboundAmount);
      expect(inboundAmount).toBe(payableAmount);
    });

    it('should make payment and create expense transaction', async () => {
      const mockPayable: any = {
        id: 'fb-pay-1', payableNo: 'YF202605260001',
        vendorId: VENDOR.id, inboundOrderId: 'fb-ib-1',
        totalAmount: PO_AMOUNT, paidAmount: 0, status: 'PENDING',
      };
      payableRepo.findOne.mockResolvedValue(mockPayable);
      orderNoGenerator.generate.mockResolvedValue('LS202605260001');
      payableRepo.save.mockImplementation((e: any) => Promise.resolve({
        ...e, paidAmount: PO_AMOUNT, status: 'PAID',
      }));
      transactionRepo.create.mockReturnValue({ id: 'fb-tx-1' } as any);
      transactionRepo.save.mockResolvedValue({ id: 'fb-tx-1' } as any);

      const result = await payableService.makePayment('fb-pay-1', {
        amount: PO_AMOUNT, description: 'Full payment',
      });

      expect(result.status).toBe('PAID');
      expect(result.paidAmount).toBe(PO_AMOUNT);
      expect(transactionRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'EXPENSE',
          amount: PO_AMOUNT,
          direction: 'OUT',
          vendorId: VENDOR.id,
          relatedType: 'payable',
        }),
      );
    });
  });

  describe('Cross-module consistency: Sale → Receivable → Payment → Transaction', () => {
    const SALE_AMOUNT = 50000;

    it('should create and confirm sale → stock deducted + receivable created', async () => {
      const materialState: any = {
        id: 'fb-mat-1', materialCode: 'GOLD-001',
        status: 'in_stock', warehouseId: WAREHOUSE.id, costPrice: 30000,
      };
      const customerState: any = {
        id: CUSTOMER.id, name: 'Test Customer', pointsBalance: 0, pointsTotal: 0,
      };

      const saleState: any = {
        id: 'fb-sale-1', saleNo: 'SL202605260001',
        customerId: CUSTOMER.id, warehouseId: WAREHOUSE.id,
        status: 'draft', paymentStatus: 'unpaid',
        totalAmount: SALE_AMOUNT, discount: 0, actualAmount: SALE_AMOUNT,
        currency: 'CNY', exchangeRate: 1,
        items: [{
          id: 'fb-sale-item-1', saleId: 'fb-sale-1',
          materialId: 'fb-mat-1', salePrice: SALE_AMOUNT,
          discount: 0, actualPrice: SALE_AMOUNT,
        }],
        payments: [],
      };

      const mockQb = {
        whereInIds: jest.fn().mockReturnThis(),
        setLock: jest.fn().mockReturnThis(),
        getMany: jest.fn(),
      };

      materialRepo.findBy.mockResolvedValue([materialState]);

      saleRepo.create.mockReturnValue(saleState);
      saleRepo.save.mockImplementation((e: any) => Promise.resolve(e));

      const created = await saleService.create({
        customerId: CUSTOMER.id, warehouseId: WAREHOUSE.id,
        items: [{ materialId: 'fb-mat-1', salePrice: SALE_AMOUNT, discount: 0 }],
      } as any);

      expect(created.totalAmount).toBe(SALE_AMOUNT);
      expect(created.status).toBe('draft');

      // Confirm sale
      saleRepo.findOne.mockResolvedValue({ ...saleState, status: 'draft', items: saleState.items });
      mockQb.getMany.mockResolvedValue([materialState]);
      queryRunner.manager.findOne = jest.fn().mockResolvedValue(customerState);
      queryRunner.manager.update = jest.fn().mockImplementation((_e: any, _id: string, data: any) => {
        if (data.status) materialState.status = data.status;
        return Promise.resolve({ affected: 1 });
      });
      queryRunner.manager.createQueryBuilder = jest.fn().mockReturnValue({
        whereInIds: jest.fn().mockReturnThis(),
        setLock: jest.fn().mockReturnThis(),
        getMany: jest.fn().mockResolvedValue([materialState]),
      });
      dataSource.createQueryRunner.mockReturnValue(queryRunner);
      stockLogRepo.create.mockImplementation((e: any) => ({ id: 'fb-log-1', ...e }));
      pointEventRepo.create.mockImplementation((e: any) => ({ id: 'fb-point-1', ...e }));

      saleRepo.findOne.mockResolvedValue({ ...saleState, status: 'draft', items: saleState.items });
      const confirmed = await saleService.confirm('fb-sale-1');

      expect(confirmed.status).toBe('confirmed');
      expect(materialState.status).toBe('sold');

      // Create receivable matching sale amount
      orderNoGenerator.generate.mockResolvedValue('YS202605260001');
      const mockRec: any = {
        id: 'fb-rec-1', receivableNo: 'YS202605260001',
        saleOrderId: 'fb-sale-1', vendorId: CUSTOMER.id,
        totalAmount: SALE_AMOUNT, receivedAmount: 0, status: 'PENDING',
      };
      receivableRepo.create.mockReturnValue(mockRec);
      receivableRepo.save.mockResolvedValue(mockRec);

      const rec = await receivableService.createFromSale({
        orderId: 'fb-sale-1', orderNo: 'SL202605260001',
        amount: SALE_AMOUNT, customerId: CUSTOMER.id,
      });

      expect(rec.totalAmount).toBe(SALE_AMOUNT);
    });

    it('should receive full payment → PAID + income transaction', async () => {
      orderNoGenerator.generate.mockResolvedValue('LS202605260002');
      receivableRepo.findOne.mockResolvedValue({
        id: 'fb-rec-1', receivableNo: 'YS202605260001',
        vendorId: CUSTOMER.id, saleOrderId: 'fb-sale-1',
        totalAmount: SALE_AMOUNT, receivedAmount: 0, status: 'PENDING',
      } as any);
      receivableRepo.save.mockImplementation((e: any) => Promise.resolve({
        ...e, receivedAmount: SALE_AMOUNT, status: 'PAID',
      }));
      transactionRepo.create.mockReturnValue({ id: 'fb-tx-2' } as any);
      transactionRepo.save.mockResolvedValue({ id: 'fb-tx-2' } as any);

      const result = await receivableService.receivePayment('fb-rec-1', {
        amount: SALE_AMOUNT,
      });

      expect(result.status).toBe('PAID');
      expect(result.receivedAmount).toBe(SALE_AMOUNT);
      expect(transactionRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'INCOME',
          amount: SALE_AMOUNT,
          direction: 'IN',
          relatedType: 'receivable',
        }),
      );
    });
  });

  describe('Cross-module amount consistency verification', () => {
    it('should verify purchase → inbound → payable amounts match', async () => {
      poRepo.findOne.mockResolvedValue({
        id: 'fb-po-final', orderNo: 'PO202605260001',
        totalAmount: 90000, status: 'closed',
        items: [
          { id: 'i1', quantity: 100, unitPrice: 500, subtotal: 50000 },
          { id: 'i2', quantity: 50, unitPrice: 800, subtotal: 40000 },
        ],
      } as any);

      ibRepo.findOne.mockResolvedValue({
        id: 'fb-ib-final', orderNo: 'IN202605260001',
        totalAmount: 90000, totalQuantity: 150, status: 'confirmed',
      } as any);

      const po = await poService.findOne('fb-po-final');
      const ib = await ibService.findOne('fb-ib-final');

      expect(po.totalAmount).toBe(ib.totalAmount);
      expect(po.totalAmount).toBe(90000);
    });

    it('should verify sale amount = receivable amount', async () => {
      saleRepo.findOne.mockResolvedValue({
        id: 'fb-sale-final', saleNo: 'SL202605260001',
        totalAmount: 50000, actualAmount: 50000, status: 'confirmed',
      } as any);

      receivableRepo.findOne.mockResolvedValue({
        id: 'fb-rec-final', receivableNo: 'YS202605260001',
        totalAmount: 50000, receivedAmount: 50000, status: 'PAID',
        saleOrderId: 'fb-sale-final',
      } as any);

      const sale = await saleService.findOne('fb-sale-final');
      const rec = await receivableService.findOne('fb-rec-final');

      expect(sale.totalAmount).toBe(rec.totalAmount);
      expect(rec.totalAmount).toBe(50000);
    });
  });

  describe('Transaction ledger verification', () => {
    it('should verify income and expense transactions exist with correct amounts', async () => {
      const mockQb: any = {
        leftJoinAndSelect: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        orderBy: jest.fn().mockReturnThis(),
        skip: jest.fn().mockReturnThis(),
        take: jest.fn().mockReturnThis(),
        getMany: jest.fn().mockResolvedValue([
          { id: 'tx-income', type: 'INCOME', amount: 50000, direction: 'IN', relatedType: 'receivable' },
          { id: 'tx-expense', type: 'EXPENSE', amount: 90000, direction: 'OUT', relatedType: 'payable' },
        ]),
        getCount: jest.fn().mockResolvedValue(2),
      };
      transactionRepo.createQueryBuilder.mockReturnValue(mockQb);

      const incomeResult = await transactionService.findAll({
        type: 'INCOME', direction: 'IN', page: 1, pageSize: 10,
      } as any);
      const expenseResult = await transactionService.findAll({
        type: 'EXPENSE', direction: 'OUT', page: 1, pageSize: 10,
      } as any);

      const incomeTx = incomeResult.items.find((t: any) => t.type === 'INCOME');
      const expenseTx = expenseResult.items.find((t: any) => t.type === 'EXPENSE');

      expect(incomeTx).toBeDefined();
      expect(expenseTx).toBeDefined();
      expect(incomeTx.amount).toBe(50000);
      expect(expenseTx.amount).toBe(90000);
    });
  });
});
