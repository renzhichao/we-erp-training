import { Repository } from 'typeorm';
import { NotFoundException, BadRequestException } from '@nestjs/common';
import { PurchaseOrderService } from '@/modules/purchase/purchase-order/purchase-order.service';
import { PurchaseOrderEntity } from '@/modules/purchase/purchase-order/entities/purchase-order.entity';
import { PurchaseOrderItemEntity } from '@/modules/purchase/purchase-order/entities/purchase-order-item.entity';
import { OrderNoGenerator } from '@/common/services/order-no-generator';

describe('PurchaseOrderService', () => {
  let service: PurchaseOrderService;
  let orderRepo: jest.Mocked<Repository<PurchaseOrderEntity>>;
  let itemRepo: jest.Mocked<Repository<PurchaseOrderItemEntity>>;
  let orderNoGenerator: jest.Mocked<OrderNoGenerator>;

  beforeEach(() => {
    orderRepo = {
      create: jest.fn(),
      save: jest.fn(),
      findOne: jest.fn(),
      findAndCount: jest.fn(),
      softRemove: jest.fn(),
    } as any;

    itemRepo = {
      create: jest.fn(),
      delete: jest.fn(),
    } as any;

    orderNoGenerator = {
      generateForPurchase: jest.fn(),
      generateForInbound: jest.fn(),
    } as any;

    service = new PurchaseOrderService(
      orderRepo as any,
      itemRepo as any,
      orderNoGenerator as any,
    );

    jest.clearAllMocks();
  });

  const mockItem = {
    styleId: 'style-1',
    quantity: 10,
    unitPrice: 100,
    subtotal: 1000,
    remark: undefined,
    sortOrder: 0,
  };

  const mockEntity: any = {
    id: 'po-1',
    orderNo: 'PO202605260001',
    vendorId: 'vendor-1',
    warehouseId: 'warehouse-1',
    currency: 'CNY',
    exchangeRate: 1,
    remark: 'test',
    status: 'draft',
    totalAmount: 2000,
    items: [
      { id: 'item-1', ...mockItem, inboundQuantity: 0, orderId: 'po-1' },
      { id: 'item-2', styleId: 'style-2', quantity: 10, unitPrice: 100, subtotal: 1000, inboundQuantity: 0, orderId: 'po-1', remark: undefined, sortOrder: 1 },
    ],
    createdAt: new Date(),
    updatedAt: new Date(),
    deletedAt: null,
  };

  describe('create', () => {
    it('should create a purchase order with generated order number', async () => {
      const dto = {
        vendorId: 'vendor-1',
        warehouseId: 'warehouse-1',
        currency: 'CNY',
        exchangeRate: 1,
        remark: 'test',
        items: [mockItem, { ...mockItem, styleId: 'style-2' }],
      };

      orderNoGenerator.generateForPurchase.mockResolvedValue('PO202605260001');
      orderRepo.create.mockReturnValue(mockEntity);
      orderRepo.save.mockResolvedValue(mockEntity);

      const result = await service.create(dto as any);

      expect(orderNoGenerator.generateForPurchase).toHaveBeenCalled();
      expect(orderRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({
          orderNo: 'PO202605260001',
          vendorId: 'vendor-1',
          warehouseId: 'warehouse-1',
          status: 'draft',
          totalAmount: 2000,
          items: expect.arrayContaining([
            expect.objectContaining({ styleId: 'style-1', quantity: 10, unitPrice: 100, subtotal: 1000 }),
          ]),
        }),
      );
      expect(orderRepo.save).toHaveBeenCalledWith(mockEntity);
      expect(result).toEqual(mockEntity);
    });

    it('should calculate total amount from items', async () => {
      const dto = {
        vendorId: 'vendor-1',
        warehouseId: 'warehouse-1',
        items: [
          { styleId: 's1', quantity: 3, unitPrice: 10.50 },
          { styleId: 's2', quantity: 2, unitPrice: 20.25 },
        ],
      };

      orderNoGenerator.generateForPurchase.mockResolvedValue('PO202605260002');
      orderRepo.create.mockReturnValue({ ...mockEntity, id: 'po-2', items: [] });
      orderRepo.save.mockImplementation((e) => Promise.resolve(e as any));

      await service.create(dto as any);

      const createCall = orderRepo.create.mock.calls[0][0] as any;
      expect(createCall.totalAmount).toBe(72);
      expect(createCall.items[0].subtotal).toBe(31.5);
      expect(createCall.items[1].subtotal).toBe(40.5);
    });
  });

  describe('findAll', () => {
    it('should return paginated results', async () => {
      const query = { page: 1, pageSize: 10 };
      orderRepo.findAndCount.mockResolvedValue([[mockEntity], 1]);

      const result = await service.findAll(query as any);

      expect(orderRepo.findAndCount).toHaveBeenCalledWith(
        expect.objectContaining({ skip: 0, take: 10, relations: ['vendor', 'warehouse'] }),
      );
      expect(result).toEqual({ items: [mockEntity], total: 1, page: 1, pageSize: 10 });
    });

    it('should filter by status and vendorId', async () => {
      const query = { page: 2, pageSize: 5, status: 'confirmed', vendorId: 'v1' };
      orderRepo.findAndCount.mockResolvedValue([[mockEntity], 1]);

      await service.findAll(query as any);

      expect(orderRepo.findAndCount).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { status: 'confirmed', vendorId: 'v1' },
          skip: 5,
          take: 5,
        }),
      );
    });

    it('should search by keyword with LIKE pattern', async () => {
      const query = { keyword: 'PO2026' };
      orderRepo.findAndCount.mockResolvedValue([[mockEntity], 1]);

      await service.findAll(query as any);

      expect(orderRepo.findAndCount).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.arrayContaining([
            expect.objectContaining({ orderNo: expect.anything() }),
            expect.objectContaining({ vendor: { name: expect.anything() } }),
          ]),
        }),
      );
    });
  });

  describe('findOne', () => {
    it('should return order with relations', async () => {
      orderRepo.findOne.mockResolvedValue(mockEntity);

      const result = await service.findOne('po-1');

      expect(orderRepo.findOne).toHaveBeenCalledWith({
        where: { id: 'po-1' },
        relations: ['vendor', 'warehouse', 'items', 'items.style'],
      });
      expect(result).toEqual(mockEntity);
    });

    it('should throw NotFoundException when not found', async () => {
      orderRepo.findOne.mockResolvedValue(null);

      await expect(service.findOne('nonexistent')).rejects.toThrow(NotFoundException);
    });
  });

  describe('update', () => {
    it('should update draft order items', async () => {
      const existingOrder = { ...mockEntity, status: 'draft' };
      orderRepo.findOne.mockResolvedValue(existingOrder);
      itemRepo.delete.mockResolvedValue({ affected: 1, raw: {} } as any);
      itemRepo.create.mockImplementation((e: any) => ({ id: 'new-item-1', ...e }));
      orderRepo.save.mockImplementation((e) => Promise.resolve({ ...e, id: 'po-1' }));

      const dto = {
        remark: 'updated',
        items: [{ styleId: 'style-3', quantity: 5, unitPrice: 200, sortOrder: 0 }],
      };

      const result = await service.update('po-1', dto as any);

      expect(itemRepo.delete).toHaveBeenCalledWith({ orderId: 'po-1' });
      expect(result.totalAmount).toBe(1000);
      expect(result.remark).toBe('updated');
    });

    it('should reject update on non-draft order', async () => {
      orderRepo.findOne.mockResolvedValue({ ...mockEntity, status: 'confirmed' });

      await expect(service.update('po-1', { remark: 'new' } as any)).rejects.toThrow(BadRequestException);
    });
  });

  describe('remove', () => {
    it('should soft delete a draft order', async () => {
      orderRepo.findOne.mockResolvedValue(mockEntity);
      orderRepo.softRemove.mockResolvedValue(mockEntity as any);

      const result = await service.remove('po-1');

      expect(orderRepo.softRemove).toHaveBeenCalledWith(mockEntity);
      expect(result).toEqual({ success: true });
    });

    it('should reject delete on non-draft order', async () => {
      orderRepo.findOne.mockResolvedValue({ ...mockEntity, status: 'confirmed' });

      await expect(service.remove('po-1')).rejects.toThrow(BadRequestException);
    });
  });

  describe('confirm', () => {
    it('should change status from draft to confirmed', async () => {
      const draftOrder = { ...mockEntity, status: 'draft', items: [{ id: 'i1' }, { id: 'i2' }] };
      orderRepo.findOne.mockResolvedValue(draftOrder);
      orderRepo.save.mockImplementation((e) => Promise.resolve({ ...e, status: 'confirmed' }));

      const result = await service.confirm('po-1');

      expect(result.status).toBe('confirmed');
    });

    it('should reject confirm when no items exist', async () => {
      orderRepo.findOne.mockResolvedValue({ ...mockEntity, items: [] });

      await expect(service.confirm('po-1')).rejects.toThrow(BadRequestException);
    });

    it('should reject confirm on non-draft order', async () => {
      orderRepo.findOne.mockResolvedValue({ ...mockEntity, status: 'confirmed', items: [{ id: 'i1' }] });

      await expect(service.confirm('po-1')).rejects.toThrow(BadRequestException);
    });

    it('should throw NotFoundException when confirming nonexistent order', async () => {
      orderRepo.findOne.mockResolvedValue(null);

      await expect(service.confirm('nope')).rejects.toThrow(NotFoundException);
    });
  });

  describe('close', () => {
    it('should close a confirmed order', async () => {
      orderRepo.findOne.mockResolvedValue({ ...mockEntity, status: 'confirmed' });
      orderRepo.save.mockImplementation((e) => Promise.resolve({ ...e, status: 'closed' }));

      const result = await service.close('po-1');

      expect(result.status).toBe('closed');
    });

    it('should close an inbound order', async () => {
      orderRepo.findOne.mockResolvedValue({ ...mockEntity, status: 'inbound' });
      orderRepo.save.mockImplementation((e) => Promise.resolve({ ...e, status: 'closed' }));

      const result = await service.close('po-1');

      expect(result.status).toBe('closed');
    });

    it('should reject close on draft order', async () => {
      orderRepo.findOne.mockResolvedValue({ ...mockEntity, status: 'draft' });

      await expect(service.close('po-1')).rejects.toThrow(BadRequestException);
    });

    it('should reject close on already closed order', async () => {
      orderRepo.findOne.mockResolvedValue({ ...mockEntity, status: 'closed' });

      await expect(service.close('po-1')).rejects.toThrow(BadRequestException);
    });
  });

  describe('getInboundSummary', () => {
    it('should return inbound summary with pending quantities', async () => {
      const orderWithItems = {
        ...mockEntity,
        items: [
          { id: 'item-1', styleId: 'style-1', style: { name: 'Gold Ring' }, quantity: 10, unitPrice: 100, subtotal: 1000, inboundQuantity: 4 },
          { id: 'item-2', styleId: 'style-2', style: { name: 'Silver Necklace' }, quantity: 5, unitPrice: 200, subtotal: 1000, inboundQuantity: 0 },
        ],
      };

      orderRepo.findOne.mockResolvedValue(orderWithItems);

      const result = await service.getInboundSummary('po-1');

      expect(result.summary).toEqual({ totalQuantity: 15, totalInbound: 4, totalPending: 11 });
      expect(result.items[0].pendingQuantity).toBe(6);
      expect(result.items[1].pendingQuantity).toBe(5);
    });
  });
});
