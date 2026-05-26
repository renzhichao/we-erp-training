import { Repository, DataSource } from 'typeorm';
import { NotFoundException, BadRequestException } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { InboundOrderService } from '@/modules/purchase/inbound-order/inbound-order.service';
import { InboundOrderEntity, InboundOrderItemEntity } from '@/modules/purchase/inbound-order/entities/inbound-order.entity';
import { PurchaseOrderEntity } from '@/modules/purchase/purchase-order/entities/purchase-order.entity';
import { PurchaseOrderItemEntity } from '@/modules/purchase/purchase-order/entities/purchase-order-item.entity';
import { OrderNoGenerator } from '@/common/services/order-no-generator';

describe('InboundOrderService', () => {
  let service: InboundOrderService;
  let orderRepo: jest.Mocked<Repository<InboundOrderEntity>>;
  let poRepo: jest.Mocked<Repository<PurchaseOrderEntity>>;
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

    orderRepo = {
      create: jest.fn(),
      save: jest.fn(),
      findOne: jest.fn(),
      createQueryBuilder: jest.fn(),
      softDelete: jest.fn(),
    } as any;

    poRepo = {
      findOne: jest.fn(),
      save: jest.fn(),
    } as any;

    orderNoGenerator = {
      generateForPurchase: jest.fn(),
      generateForInbound: jest.fn(),
    } as any;

    eventEmitter = { emit: jest.fn() } as any;

    const dataSource = { createQueryRunner: jest.fn().mockReturnValue(queryRunner) } as any;

    service = new InboundOrderService(
      orderRepo as any,
      poRepo as any,
      orderNoGenerator as any,
      dataSource as any,
      eventEmitter as any,
    );

    jest.clearAllMocks();
  });

  const mockInboundItem: any = {
    id: 'ib-item-1',
    orderId: 'ib-1',
    purchaseOrderItemId: 'po-item-1',
    styleId: 'style-1',
    bigCateId: 'big-1',
    smallCateId: 'small-1',
    quantity: 10,
    weight: 100,
    costPrice: 100,
    subtotal: 1000,
    certNo: null,
    attributes: null,
    remark: null,
    sortOrder: 0,
    materialId: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  const mockInboundOrder: any = {
    id: 'ib-1',
    orderNo: 'IN202605260001',
    vendorId: 'vendor-1',
    purchaseOrderId: 'po-1',
    warehouseId: 'warehouse-1',
    status: 'draft',
    inboundType: 'purchase',
    totalQuantity: 20,
    totalAmount: 2000,
    currency: 'CNY',
    exchangeRate: 1,
    remark: '',
    items: [
      { ...mockInboundItem, quantity: 10, costPrice: 100, subtotal: 1000 },
      { ...mockInboundItem, id: 'ib-item-2', purchaseOrderItemId: 'po-item-2', quantity: 10, costPrice: 100, subtotal: 1000 },
    ],
    createdAt: new Date(),
    updatedAt: new Date(),
    deletedAt: null,
  };

  const mockPoItem1: any = {
    id: 'po-item-1',
    orderId: 'po-1',
    styleId: 'style-1',
    quantity: 100,
    unitPrice: 100,
    subtotal: 10000,
    inboundQuantity: 0,
    remark: null,
    sortOrder: 0,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  const mockPoItem2: any = {
    ...mockPoItem1,
    id: 'po-item-2',
    quantity: 50,
    unitPrice: 200,
    subtotal: 10000,
  };

  const mockPurchaseOrder: any = {
    id: 'po-1',
    orderNo: 'PO202605260001',
    vendorId: 'vendor-1',
    warehouseId: 'warehouse-1',
    status: 'confirmed',
    totalAmount: 20000,
    currency: 'CNY',
    exchangeRate: 1,
    remark: '',
    items: [mockPoItem1, mockPoItem2],
    createdAt: new Date(),
    updatedAt: new Date(),
    deletedAt: null,
  };

  describe('create', () => {
    it('should create an inbound order', async () => {
      const dto = {
        vendorId: 'vendor-1',
        purchaseOrderId: 'po-1',
        warehouseId: 'warehouse-1',
        items: [{
          purchaseOrderItemId: 'po-item-1',
          styleId: 'style-1',
          bigCateId: 'big-1',
          smallCateId: 'small-1',
          quantity: 10,
          weight: 100,
          costPrice: 100,
        }],
      };

      poRepo.findOne.mockResolvedValue(mockPurchaseOrder);
      orderNoGenerator.generateForInbound.mockResolvedValue('IN202605260001');
      orderRepo.create.mockReturnValue(mockInboundOrder);
      orderRepo.save.mockResolvedValue(mockInboundOrder);

      const result = await service.create(dto as any);

      expect(poRepo.findOne).toHaveBeenCalledWith({ where: { id: 'po-1' }, relations: ['items'] });
      expect(orderNoGenerator.generateForInbound).toHaveBeenCalled();
      expect(result).toEqual(mockInboundOrder);
    });

    it('should reject when items array is empty', async () => {
      await expect(service.create({ vendorId: 'v1', warehouseId: 'w1', items: [] } as any)).rejects.toThrow(BadRequestException);
    });

    it('should reject when purchase order is not in confirmable status', async () => {
      poRepo.findOne.mockResolvedValue({ ...mockPurchaseOrder, status: 'draft' });

      await expect(service.create({
        vendorId: 'v1', purchaseOrderId: 'po-1', warehouseId: 'w1',
        items: [{ purchaseOrderItemId: 'pi1', styleId: 's1', bigCateId: 'b1', smallCateId: 's1', quantity: 10, costPrice: 100 }],
      } as any)).rejects.toThrow(BadRequestException);
    });

    it('should throw NotFoundException when purchase order not found', async () => {
      poRepo.findOne.mockResolvedValue(null);

      await expect(service.create({
        vendorId: 'v1', purchaseOrderId: 'nonexistent', warehouseId: 'w1',
        items: [{ purchaseOrderItemId: 'pi1', styleId: 's1', bigCateId: 'b1', smallCateId: 's1', quantity: 10, costPrice: 100 }],
      } as any)).rejects.toThrow(NotFoundException);
    });
  });

  describe('findAll', () => {
    it('should return paginated inbound orders', async () => {
      const qb: any = {
        leftJoinAndSelect: jest.fn().mockReturnThis(),
        orderBy: jest.fn().mockReturnThis(),
        skip: jest.fn().mockReturnThis(),
        take: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        getManyAndCount: jest.fn().mockResolvedValue([[mockInboundOrder], 1]),
      };
      orderRepo.createQueryBuilder.mockReturnValue(qb);

      const result = await service.findAll({ page: 1, pageSize: 20 } as any);

      expect(qb.getManyAndCount).toHaveBeenCalled();
      expect(result.data).toEqual([mockInboundOrder]);
      expect(result.total).toBe(1);
    });

    it('should apply filters', async () => {
      const qb: any = {
        leftJoinAndSelect: jest.fn().mockReturnThis(),
        orderBy: jest.fn().mockReturnThis(),
        skip: jest.fn().mockReturnThis(),
        take: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        getManyAndCount: jest.fn().mockResolvedValue([[mockInboundOrder], 1]),
      };
      orderRepo.createQueryBuilder.mockReturnValue(qb);

      await service.findAll({
        orderNo: 'IN2026', vendorId: 'v1', warehouseId: 'w1',
        purchaseOrderId: 'po-1', status: 'draft', inboundType: 'purchase',
      } as any);

      expect(qb.andWhere).toHaveBeenCalledTimes(6);
    });
  });

  describe('findOne', () => {
    it('should return inbound order with relations', async () => {
      orderRepo.findOne.mockResolvedValue(mockInboundOrder);

      const result = await service.findOne('ib-1');

      expect(orderRepo.findOne).toHaveBeenCalledWith({
        where: { id: 'ib-1' },
        relations: ['vendor', 'warehouse', 'purchaseOrder', 'items'],
      });
      expect(result).toEqual(mockInboundOrder);
    });

    it('should throw NotFoundException when not found', async () => {
      orderRepo.findOne.mockResolvedValue(null);

      await expect(service.findOne('nonexistent')).rejects.toThrow(NotFoundException);
    });
  });

  describe('update', () => {
    it('should update a draft inbound order', async () => {
      orderRepo.findOne.mockResolvedValue(mockInboundOrder);
      orderRepo.save.mockImplementation((e) => Promise.resolve(e as any));

      const result = await service.update('ib-1', { remark: 'updated' } as any);

      expect(result.remark).toBe('updated');
    });

    it('should update draft order items', async () => {
      orderRepo.findOne.mockResolvedValue(mockInboundOrder);
      orderRepo.save.mockImplementation((e) => Promise.resolve({ ...e, id: 'ib-1' } as any));

      const result = await service.update('ib-1', {
        vendorId: 'new-vendor',
        items: [{
          purchaseOrderItemId: 'po-item-1',
          styleId: 'style-1',
          bigCateId: 'big-1',
          smallCateId: 'small-1',
          quantity: 5,
          costPrice: 200,
        }],
      } as any);

      expect(result.vendorId).toBe('new-vendor');
      expect(result.items).toHaveLength(1);
      expect(result.items[0].subtotal).toBe(1000);
      expect(result.totalQuantity).toBe(5);
    });

    it('should reject update on non-draft order', async () => {
      orderRepo.findOne.mockResolvedValue({ ...mockInboundOrder, status: 'confirmed' });

      await expect(service.update('ib-1', { remark: 'updated' } as any)).rejects.toThrow(BadRequestException);
    });
  });

  describe('remove', () => {
    it('should soft delete a draft inbound order', async () => {
      orderRepo.findOne.mockResolvedValue(mockInboundOrder);
      orderRepo.softDelete.mockResolvedValue({ affected: 1, raw: {} } as any);

      await service.remove('ib-1');

      expect(orderRepo.softDelete).toHaveBeenCalledWith('ib-1');
    });

    it('should reject delete on non-draft order', async () => {
      orderRepo.findOne.mockResolvedValue({ ...mockInboundOrder, status: 'confirmed' });

      await expect(service.remove('ib-1')).rejects.toThrow(BadRequestException);
    });
  });

  describe('confirm', () => {
    it('should throw NotFoundException when order not found', async () => {
      manager.findOne.mockResolvedValue(null);

      await expect(service.confirm('nonexistent')).rejects.toThrow(NotFoundException);
    });

    it('should throw BadRequestException when order status is not draft', async () => {
      manager.findOne.mockResolvedValue({ ...mockInboundOrder, status: 'confirmed' });

      await expect(service.confirm('ib-1')).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException when PO item not found in tolerance check', async () => {
      manager.findOne.mockResolvedValue({
        ...mockInboundOrder,
        items: [{ ...mockInboundItem, purchaseOrderItemId: 'unknown-item', quantity: 10, costPrice: 100, subtotal: 1000 }],
        purchaseOrder: { ...mockPurchaseOrder, items: [mockPoItem1, mockPoItem2] },
      });

      await expect(service.confirm('ib-1')).rejects.toThrow(BadRequestException);
    });

    function setupConfirmMocks(items: any[], poItems: any[]) {
      manager.findOne.mockResolvedValue({
        ...mockInboundOrder,
        items,
        purchaseOrder: { ...mockPurchaseOrder, items: poItems },
      });
      manager.save.mockImplementation((e: any) => Promise.resolve(e));
    }

    describe('quantity tolerance', () => {
      it('should pass when quantity is within 10% tolerance (9.9%)', async () => {
        setupConfirmMocks(
          [
            { ...mockInboundItem, purchaseOrderItemId: 'po-item-1', quantity: 109, costPrice: 96, subtotal: 10464 },
            { ...mockInboundItem, id: 'ib-item-2', purchaseOrderItemId: 'po-item-2', quantity: 50, costPrice: 200, subtotal: 10000 },
          ],
          [
            { ...mockPoItem1, inboundQuantity: 0, quantity: 100, unitPrice: 100 },
            { ...mockPoItem2, inboundQuantity: 0, quantity: 50, unitPrice: 200 },
          ],
        );
        manager.find.mockResolvedValue([]);

        const result = await service.confirm('ib-1');

        expect(result.status).toBe('confirmed');
      });

      it('should reject when quantity exceeds 10% tolerance (10.1%)', async () => {
        setupConfirmMocks(
          [
            { ...mockInboundItem, purchaseOrderItemId: 'po-item-1', quantity: 111, costPrice: 100, subtotal: 11100 },
            { ...mockInboundItem, id: 'ib-item-2', purchaseOrderItemId: 'po-item-2', quantity: 50, costPrice: 200, subtotal: 10000 },
          ],
          [
            { ...mockPoItem1, inboundQuantity: 0, quantity: 100, unitPrice: 100 },
            { ...mockPoItem2, inboundQuantity: 0, quantity: 50, unitPrice: 200 },
          ],
        );

        await expect(service.confirm('ib-1')).rejects.toThrow(BadRequestException);
      });
    });

    describe('amount tolerance', () => {
      it('should pass when amount is within 5% tolerance (4.9%)', async () => {
        const inboundQty = 100;
        const costPrice = 104.9;
        setupConfirmMocks(
          [
            { ...mockInboundItem, purchaseOrderItemId: 'po-item-1', quantity: inboundQty, costPrice, subtotal: 10490 },
            { ...mockInboundItem, id: 'ib-item-2', purchaseOrderItemId: 'po-item-2', quantity: 50, costPrice: 200, subtotal: 10000 },
          ],
          [
            { ...mockPoItem1, inboundQuantity: 0, quantity: 100, unitPrice: 100 },
            { ...mockPoItem2, inboundQuantity: 0, quantity: 50, unitPrice: 200 },
          ],
        );
        manager.find.mockResolvedValue([]);

        const result = await service.confirm('ib-1');

        expect(result.status).toBe('confirmed');
      });

      it('should reject when amount exceeds 5% tolerance (5.1%)', async () => {
        const inboundQty = 100;
        const costPrice = 105.1;
        setupConfirmMocks(
          [
            { ...mockInboundItem, purchaseOrderItemId: 'po-item-1', quantity: inboundQty, costPrice, subtotal: 10510 },
            { ...mockInboundItem, id: 'ib-item-2', purchaseOrderItemId: 'po-item-2', quantity: 50, costPrice: 200, subtotal: 10000 },
          ],
          [
            { ...mockPoItem1, inboundQuantity: 0, quantity: 100, unitPrice: 100 },
            { ...mockPoItem2, inboundQuantity: 0, quantity: 50, unitPrice: 200 },
          ],
        );

        await expect(service.confirm('ib-1')).rejects.toThrow(BadRequestException);
      });
    });

    describe('PO status updates', () => {
      it('should set PO status to inbound when partially inbound', async () => {
        setupConfirmMocks(
          [
            { ...mockInboundItem, purchaseOrderItemId: 'po-item-1', quantity: 50, costPrice: 100, subtotal: 5000 },
          ],
          [
            { ...mockPoItem1, inboundQuantity: 50, quantity: 100, unitPrice: 100 },
            { ...mockPoItem2, inboundQuantity: 0, quantity: 50, unitPrice: 200 },
          ],
        );

        let poFinalStatus = '';
        manager.save.mockImplementation((entity: any) => {
          if (entity && entity.orderNo && entity.orderNo.startsWith('PO')) {
            poFinalStatus = entity.status;
          }
          return Promise.resolve(entity);
        });
        manager.find.mockResolvedValue([
          { ...mockPoItem1, inboundQuantity: 100, quantity: 100 },
          { ...mockPoItem2, inboundQuantity: 0, quantity: 50 },
        ]);

        await service.confirm('ib-1');

        expect(poFinalStatus).toBe('inbound');
      });

      it('should set PO status to closed when all items fully inbound', async () => {
        setupConfirmMocks(
          [
            { ...mockInboundItem, purchaseOrderItemId: 'po-item-1', quantity: 0, costPrice: 100, subtotal: 0 },
          ],
          [
            { ...mockPoItem1, inboundQuantity: 100, quantity: 100, unitPrice: 100 },
            { ...mockPoItem2, inboundQuantity: 50, quantity: 50, unitPrice: 200 },
          ],
        );

        let poFinalStatus = '';
        manager.save.mockImplementation((entity: any) => {
          if (entity && entity.orderNo && entity.orderNo.startsWith('PO')) {
            poFinalStatus = entity.status;
          }
          return Promise.resolve(entity);
        });
        manager.find.mockResolvedValue([
          { ...mockPoItem1, inboundQuantity: 100, quantity: 100 },
          { ...mockPoItem2, inboundQuantity: 50, quantity: 50 },
        ]);

        await service.confirm('ib-1');

        expect(poFinalStatus).toBe('closed');
      });
    });
  });
});
