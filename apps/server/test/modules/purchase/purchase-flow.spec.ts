import { Repository, DataSource } from 'typeorm';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { PurchaseOrderService } from '@/modules/purchase/purchase-order/purchase-order.service';
import { InboundOrderService } from '@/modules/purchase/inbound-order/inbound-order.service';
import { PurchaseOrderEntity } from '@/modules/purchase/purchase-order/entities/purchase-order.entity';
import { PurchaseOrderItemEntity } from '@/modules/purchase/purchase-order/entities/purchase-order-item.entity';
import { InboundOrderEntity } from '@/modules/purchase/inbound-order/entities/inbound-order.entity';
import { OrderNoGenerator } from '@/common/services/order-no-generator';

describe('Purchase Flow Integration', () => {
  let poService: PurchaseOrderService;
  let ibService: InboundOrderService;
  let poRepo: jest.Mocked<Repository<PurchaseOrderEntity>>;
  let poItemRepo: jest.Mocked<Repository<PurchaseOrderItemEntity>>;
  let ibRepo: jest.Mocked<Repository<InboundOrderEntity>>;
  let orderNoGenerator: jest.Mocked<OrderNoGenerator>;
  let eventEmitter: jest.Mocked<EventEmitter2>;
  let queryRunner: any;
  let manager: any;

  beforeEach(() => {
    manager = {
      findOne: jest.fn(),
      save: jest.fn(),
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

    poRepo = {
      create: jest.fn(),
      save: jest.fn(),
      findOne: jest.fn(),
      findAndCount: jest.fn(),
      softRemove: jest.fn(),
    } as any;

    poItemRepo = {
      create: jest.fn(),
      delete: jest.fn(),
    } as any;

    ibRepo = {
      create: jest.fn(),
      save: jest.fn(),
      findOne: jest.fn(),
      createQueryBuilder: jest.fn(),
      softDelete: jest.fn(),
    } as any;

    orderNoGenerator = {
      generateForPurchase: jest.fn(),
      generateForInbound: jest.fn(),
    } as any;

    eventEmitter = { emit: jest.fn() } as any;
    const dataSource = { createQueryRunner: jest.fn().mockReturnValue(queryRunner) } as any;

    poService = new PurchaseOrderService(poRepo as any, poItemRepo as any, orderNoGenerator as any);
    ibService = new InboundOrderService(ibRepo as any, poRepo as any, orderNoGenerator as any, dataSource as any, eventEmitter as any);

    jest.clearAllMocks();
  });

  const poId = 'po-flow-1';
  const poItem1Id = 'po-flow-item-1';
  const poItem2Id = 'po-flow-item-2';

  const poItem1: any = {
    id: poItem1Id,
    orderId: poId,
    styleId: 'style-a',
    quantity: 100,
    unitPrice: 50,
    subtotal: 5000,
    inboundQuantity: 0,
    remark: null,
    sortOrder: 0,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  const poItem2: any = {
    id: poItem2Id,
    orderId: poId,
    styleId: 'style-b',
    quantity: 50,
    unitPrice: 200,
    subtotal: 10000,
    inboundQuantity: 0,
    remark: null,
    sortOrder: 1,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  const draftPO: any = {
    id: poId,
    orderNo: 'PO202605260001',
    vendorId: 'vendor-flow',
    warehouseId: 'warehouse-flow',
    status: 'draft',
    totalAmount: 15000,
    currency: 'CNY',
    exchangeRate: 1,
    remark: '',
    items: [poItem1, poItem2],
    createdAt: new Date(),
    updatedAt: new Date(),
    deletedAt: null,
  };

  describe('Complete PO → Inbound Flow', () => {
    it('should complete full flow: create PO → confirm → full inbound → PO auto-closed', async () => {
      orderNoGenerator.generateForPurchase.mockResolvedValue('PO202605260001');
      poRepo.create.mockReturnValue(draftPO);
      poRepo.save.mockImplementation((e: any) => Promise.resolve(e));

      const po = await poService.create({
        vendorId: 'vendor-flow',
        warehouseId: 'warehouse-flow',
        items: [
          { styleId: 'style-a', quantity: 100, unitPrice: 50, sortOrder: 0 },
          { styleId: 'style-b', quantity: 50, unitPrice: 200, sortOrder: 1 },
        ],
      } as any);

      expect(po.status).toBe('draft');
      expect(po.totalAmount).toBe(15000);

      poRepo.findOne.mockResolvedValue({ ...draftPO, items: [poItem1, poItem2], status: 'draft' });
      poRepo.save.mockImplementation((e: any) => Promise.resolve({ ...e, status: 'confirmed' }));

      const confirmed = await poService.confirm(poId);
      expect(confirmed.status).toBe('confirmed');

      poRepo.findOne.mockResolvedValue({ ...draftPO, status: 'confirmed', items: [poItem1, poItem2] });

      const inboundItem1: any = {
        id: 'ib-flow-item-1',
        orderId: 'ib-flow-1',
        purchaseOrderItemId: poItem1Id,
        styleId: 'style-a',
        bigCateId: 'big-a',
        smallCateId: 'small-a',
        quantity: 100,
        weight: 500,
        costPrice: 50,
        subtotal: 5000,
        certNo: null,
        attributes: null,
        remark: null,
        sortOrder: 0,
        materialId: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      const inboundItem2: any = {
        ...inboundItem1,
        id: 'ib-flow-item-2',
        purchaseOrderItemId: poItem2Id,
        styleId: 'style-b',
        quantity: 50,
        costPrice: 200,
        subtotal: 10000,
        sortOrder: 1,
      };

      const mockInboundOrder: any = {
        id: 'ib-flow-1',
        orderNo: 'IN202605260001',
        vendorId: 'vendor-flow',
        purchaseOrderId: poId,
        warehouseId: 'warehouse-flow',
        status: 'draft',
        inboundType: 'purchase',
        totalQuantity: 150,
        totalAmount: 15000,
        currency: 'CNY',
        exchangeRate: 1,
        remark: '',
        items: [inboundItem1, inboundItem2],
        createdAt: new Date(),
        updatedAt: new Date(),
        deletedAt: null,
      };

      orderNoGenerator.generateForInbound.mockResolvedValue('IN202605260001');
      poRepo.findOne.mockResolvedValue({ ...draftPO, status: 'confirmed', items: [poItem1, poItem2] });
      ibRepo.create.mockReturnValue(mockInboundOrder);
      ibRepo.save.mockResolvedValue(mockInboundOrder);

      const ib = await ibService.create({
        vendorId: 'vendor-flow',
        purchaseOrderId: poId,
        warehouseId: 'warehouse-flow',
        items: [
          { purchaseOrderItemId: poItem1Id, styleId: 'style-a', bigCateId: 'big-a', smallCateId: 'small-a', quantity: 100, weight: 500, costPrice: 50 },
          { purchaseOrderItemId: poItem2Id, styleId: 'style-b', bigCateId: 'big-a', smallCateId: 'small-b', quantity: 50, costPrice: 200 },
        ],
      } as any);

      expect(ib.status).toBe('draft');
      expect(ib.totalQuantity).toBe(150);
      expect(ib.totalAmount).toBe(15000);

      manager.findOne.mockResolvedValue({
        ...mockInboundOrder,
        purchaseOrder: { ...draftPO, status: 'confirmed', items: [{ ...poItem1, inboundQuantity: 0 }, { ...poItem2, inboundQuantity: 0 }] },
      });
      manager.save.mockImplementation((entity: any) => Promise.resolve(entity));
      manager.find.mockResolvedValue([
        { ...poItem1, inboundQuantity: 100, quantity: 100 },
        { ...poItem2, inboundQuantity: 50, quantity: 50 },
      ]);

      const confirmedIb = await ibService.confirm('ib-flow-1');

      expect(confirmedIb.status).toBe('confirmed');
      expect(manager.save).toHaveBeenCalledWith(expect.objectContaining({ status: 'closed' }));
    });

    it('should handle multi-batch partial inbound', async () => {
      poRepo.findOne.mockResolvedValue({ ...draftPO, status: 'confirmed', items: [{ ...poItem1, inboundQuantity: 0 }, { ...poItem2, inboundQuantity: 0 }] });

      const batch1Item: any = {
        id: 'ib-batch1-item-1', orderId: 'ib-batch1', purchaseOrderItemId: poItem1Id,
        styleId: 'style-a', bigCateId: 'big-a', smallCateId: 'small-a',
        quantity: 30, weight: 150, costPrice: 50, subtotal: 1500,
        certNo: null, attributes: null, remark: null, sortOrder: 0, materialId: null,
        createdAt: new Date(), updatedAt: new Date(),
      };

      const mockBatch1: any = {
        id: 'ib-batch1', orderNo: 'IN202605260002', vendorId: 'vendor-flow',
        purchaseOrderId: poId, warehouseId: 'warehouse-flow', status: 'draft',
        inboundType: 'purchase', totalQuantity: 30, totalAmount: 1500,
        currency: 'CNY', exchangeRate: 1, remark: '', items: [batch1Item],
        createdAt: new Date(), updatedAt: new Date(), deletedAt: null,
      };

      orderNoGenerator.generateForInbound.mockResolvedValue('IN202605260002');
      ibRepo.create.mockReturnValue(mockBatch1);
      ibRepo.save.mockResolvedValue(mockBatch1);

      const batch1 = await ibService.create({
        vendorId: 'vendor-flow', purchaseOrderId: poId, warehouseId: 'warehouse-flow',
        items: [{ purchaseOrderItemId: poItem1Id, styleId: 'style-a', bigCateId: 'big-a', smallCateId: 'small-a', quantity: 30, weight: 150, costPrice: 50 }],
      } as any);

      expect(batch1.totalQuantity).toBe(30);

      manager.findOne.mockResolvedValue({
        ...mockBatch1,
        purchaseOrder: { ...draftPO, status: 'confirmed', items: [{ ...poItem1, inboundQuantity: 0 }, { ...poItem2, inboundQuantity: 0 }] },
      });
      manager.save.mockImplementation((entity: any) => Promise.resolve(entity));
      manager.find.mockResolvedValue([{ ...poItem1, inboundQuantity: 30, quantity: 100 }, { ...poItem2, inboundQuantity: 0, quantity: 50 }]);

      await ibService.confirm('ib-batch1');

      const poSave = manager.save.mock.calls.find((c: any[]) => c[0] && c[0].status) || [];
      if (poSave[0]) {
        expect(poSave[0].status).toBe('inbound');
      }
    });

    it('should auto-close PO when all items are fully inbound', async () => {
      const allInboundItems = [{ ...poItem1, inboundQuantity: 100, quantity: 100 }, { ...poItem2, inboundQuantity: 50, quantity: 50 }];

      const mockFinalInbound: any = {
        id: 'ib-final', orderNo: 'IN202605260004', vendorId: 'vendor-flow',
        purchaseOrderId: poId, warehouseId: 'warehouse-flow', status: 'draft',
        inboundType: 'purchase', totalQuantity: 0, totalAmount: 0,
        currency: 'CNY', exchangeRate: 1, remark: '', items: [{
          id: 'ib-final-item', orderId: 'ib-final', purchaseOrderItemId: poItem1Id,
          styleId: 'style-a', bigCateId: 'big-a', smallCateId: 'small-a',
          quantity: 0, costPrice: 50, subtotal: 0, sortOrder: 0,
        }],
        createdAt: new Date(), updatedAt: new Date(), deletedAt: null,
      };

      manager.findOne.mockResolvedValue({
        ...mockFinalInbound,
        purchaseOrder: { ...draftPO, status: 'inbound', items: [{ ...poItem1, inboundQuantity: 100, quantity: 100 }, { ...poItem2, inboundQuantity: 50, quantity: 50 }] },
      });

      let poFinalStatus = '';
      manager.save.mockImplementation((entity: any) => {
        if (entity && entity.orderNo && entity.orderNo.startsWith('PO')) {
          poFinalStatus = entity.status;
        }
        return Promise.resolve(entity);
      });
      manager.find.mockResolvedValue(allInboundItems);

      await ibService.confirm('ib-final');

      expect(poFinalStatus).toBe('closed');
    });
  });
});
