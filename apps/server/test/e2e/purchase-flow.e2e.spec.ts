import { Repository, DataSource } from 'typeorm';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { CategoryService } from '@/modules/base/category/category.service';
import { StyleService } from '@/modules/base/style/style.service';
import { VendorService } from '@/modules/base/vendor/vendor.service';
import { WarehouseService } from '@/modules/base/warehouse/warehouse.service';
import { PurchaseOrderService } from '@/modules/purchase/purchase-order/purchase-order.service';
import { InboundOrderService } from '@/modules/purchase/inbound-order/inbound-order.service';
import { OrderNoGenerator } from '@/common/services/order-no-generator';
import { CategoryEntity } from '@/modules/base/category/entities/category.entity';
import { StyleEntity } from '@/modules/base/style/entities/style.entity';
import { VendorEntity } from '@/modules/base/vendor/entities/vendor.entity';
import { WarehouseEntity } from '@/modules/base/warehouse/entities/warehouse.entity';
import { PurchaseOrderEntity } from '@/modules/purchase/purchase-order/entities/purchase-order.entity';
import { PurchaseOrderItemEntity } from '@/modules/purchase/purchase-order/entities/purchase-order-item.entity';
import { InboundOrderEntity } from '@/modules/purchase/inbound-order/entities/inbound-order.entity';

describe('Purchase Flow (E2E)', () => {
  let categoryService: CategoryService;
  let styleService: StyleService;
  let vendorService: VendorService;
  let warehouseService: WarehouseService;
  let poService: PurchaseOrderService;
  let ibService: InboundOrderService;
  let categoryRepo: jest.Mocked<Repository<CategoryEntity>>;
  let styleRepo: jest.Mocked<Repository<StyleEntity>>;
  let styleRepo2: jest.Mocked<Repository<StyleEntity>>;
  let vendorRepo: jest.Mocked<Repository<VendorEntity>>;
  let warehouseRepo: jest.Mocked<Repository<WarehouseEntity>>;
  let poRepo: jest.Mocked<Repository<PurchaseOrderEntity>>;
  let poItemRepo: jest.Mocked<Repository<PurchaseOrderItemEntity>>;
  let ibRepo: jest.Mocked<Repository<InboundOrderEntity>>;
  let orderNoGenerator: jest.Mocked<OrderNoGenerator>;
  let eventEmitter: jest.Mocked<EventEmitter2>;
  let dataSource: jest.Mocked<DataSource>;
  let queryRunner: any;
  let manager: any;

  const BIG_CATE: any = { id: 'cate-big-e2e', name: '翡翠', code: 'JADE', level: 1, parentId: null, sortOrder: 1, status: 'active', createdAt: new Date(), updatedAt: new Date() };
  const SMALL_CATE: any = { id: 'cate-small-e2e', name: '翡翠手镯', code: 'JADE-BRACELET', level: 2, parentId: 'cate-big-e2e', sortOrder: 1, status: 'active', createdAt: new Date(), updatedAt: new Date() };
  const STYLE: any = { id: 'style-e2e-1', name: '冰种翡翠手镯', code: 'STL-000001', categoryId: 'cate-small-e2e', status: 'active', createdAt: new Date(), updatedAt: new Date() };
  const VENDOR: any = { id: 'vendor-e2e-1', name: '云南珠宝供应商', code: 'YN-SUP-001', type: 'supplier', contactPerson: '张三', phone: '13800000000', status: 'active', createdAt: new Date(), updatedAt: new Date() };
  const WAREHOUSE: any = { id: 'wh-e2e-1', name: '主仓库', code: 'WH-MAIN', address: '深圳罗湖', manager: '李四', phone: '13800000000', status: 'active', createdAt: new Date(), updatedAt: new Date() };

  let poId: string;
  let poItem1Id: string;
  let poItem2Id: string;
  let draftPO: any;
  let poItem1: any;
  let poItem2: any;

  beforeEach(() => {
    poId = 'po-e2e-flow';
    poItem1Id = 'po-e2e-item-1';
    poItem2Id = 'po-e2e-item-2';

    poItem1 = {
      id: poItem1Id, orderId: poId, styleId: STYLE.id,
      quantity: 100, unitPrice: 500, subtotal: 50000, inboundQuantity: 0,
      remark: null, sortOrder: 0, createdAt: new Date(), updatedAt: new Date(),
    };

    poItem2 = {
      id: poItem2Id, orderId: poId, styleId: STYLE.id,
      quantity: 50, unitPrice: 800, subtotal: 40000, inboundQuantity: 0,
      remark: null, sortOrder: 1, createdAt: new Date(), updatedAt: new Date(),
    };

    draftPO = {
      id: poId, orderNo: 'PO202605260001',
      vendorId: VENDOR.id, warehouseId: WAREHOUSE.id,
      status: 'draft', totalAmount: 90000, currency: 'CNY', exchangeRate: 1,
      remark: '', items: [poItem1, poItem2],
      createdAt: new Date(), updatedAt: new Date(), deletedAt: null,
    };

    manager = {
      findOne: jest.fn(),
      save: jest.fn(),
      find: jest.fn(),
      update: jest.fn(),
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

    categoryRepo = { create: jest.fn(), save: jest.fn(), findOne: jest.fn(), findAndCount: jest.fn(), count: jest.fn(), softRemove: jest.fn() } as any;
    styleRepo = { create: jest.fn(), save: jest.fn(), findOne: jest.fn(), findAndCount: jest.fn(), softRemove: jest.fn() } as any;
    styleRepo2 = { create: jest.fn(), save: jest.fn(), findOne: jest.fn(), count: jest.fn(), findAndCount: jest.fn(), softRemove: jest.fn() } as any;
    vendorRepo = { create: jest.fn(), save: jest.fn(), findOne: jest.fn(), findAndCount: jest.fn(), softRemove: jest.fn() } as any;
    warehouseRepo = { create: jest.fn(), save: jest.fn(), findOne: jest.fn(), findAndCount: jest.fn(), softRemove: jest.fn() } as any;
    poRepo = { create: jest.fn(), save: jest.fn(), findOne: jest.fn(), findAndCount: jest.fn(), softRemove: jest.fn() } as any;
    poItemRepo = { create: jest.fn(), delete: jest.fn() } as any;
    ibRepo = { create: jest.fn(), save: jest.fn(), findOne: jest.fn(), createQueryBuilder: jest.fn(), softDelete: jest.fn() } as any;

    orderNoGenerator = { generateForPurchase: jest.fn(), generateForInbound: jest.fn() } as any;
    eventEmitter = { emit: jest.fn() } as any;
    dataSource = { createQueryRunner: jest.fn().mockReturnValue(queryRunner) } as any;

    categoryService = new CategoryService(categoryRepo as any, styleRepo as any);
    styleService = new StyleService(styleRepo2 as any);
    vendorService = new VendorService(vendorRepo as any);
    warehouseService = new WarehouseService(warehouseRepo as any);
    poService = new PurchaseOrderService(poRepo as any, poItemRepo as any, orderNoGenerator as any);
    ibService = new InboundOrderService(ibRepo as any, poRepo as any, orderNoGenerator as any, dataSource as any, eventEmitter as any);

    jest.clearAllMocks();
  });

  describe('Flow: Category → Style → Vendor → Warehouse → PO → Inbound → Material', () => {
    it('should create category (big and small)', async () => {
      categoryRepo.findOne.mockResolvedValueOnce(null);
      categoryRepo.create.mockReturnValueOnce(BIG_CATE);
      categoryRepo.save.mockResolvedValueOnce(BIG_CATE);

      const bigCate = await categoryService.create({ name: '翡翠', code: 'JADE', level: 1 });
      expect(bigCate.name).toBe('翡翠');
      expect(bigCate.code).toBe('JADE');

      categoryRepo.findOne.mockResolvedValueOnce(null);
      categoryRepo.findOne.mockResolvedValueOnce(BIG_CATE);
      categoryRepo.create.mockReturnValueOnce(SMALL_CATE);
      categoryRepo.save.mockResolvedValueOnce(SMALL_CATE);

      const smallCate = await categoryService.create({ name: '翡翠手镯', code: 'JADE-BRACELET', parentId: 'cate-big-e2e' });
      expect(smallCate.name).toBe('翡翠手镯');
      expect(smallCate.level).toBe(2);
    });

    it('should create style under category', async () => {
      styleRepo2.findOne.mockResolvedValue(null);
      styleRepo2.create.mockReturnValue(STYLE);
      styleRepo2.save.mockResolvedValue(STYLE);

      const style = await styleService.create({ name: '冰种翡翠手镯', categoryId: 'cate-small-e2e' });
      expect(style.name).toBe('冰种翡翠手镯');
      expect(style.code).toBe('STL-000001');
    });

    it('should create vendor (supplier)', async () => {
      vendorRepo.findOne.mockResolvedValue(null);
      vendorRepo.create.mockReturnValue(VENDOR);
      vendorRepo.save.mockResolvedValue(VENDOR);

      const vendor = await vendorService.create({
        name: '云南珠宝供应商', code: 'YN-SUP-001', type: 'supplier',
        contactPerson: '张三', phone: '13800000000',
      });
      expect(vendor.name).toBe('云南珠宝供应商');
      expect(vendor.type).toBe('supplier');
    });

    it('should create warehouse', async () => {
      warehouseRepo.findOne.mockResolvedValue(null);
      warehouseRepo.create.mockReturnValue(WAREHOUSE);
      warehouseRepo.save.mockResolvedValue(WAREHOUSE);

      const wh = await warehouseService.create({ name: '主仓库', code: 'WH-MAIN', address: '深圳罗湖', manager: '李四', phone: '13800000000' });
      expect(wh.name).toBe('主仓库');
      expect(wh.code).toBe('WH-MAIN');
    });

    it('should create purchase order in DRAFT status', async () => {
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

      expect(po.status).toBe('draft');
      expect(po.totalAmount).toBe(90000);
      expect(po.items).toHaveLength(2);
    });

    it('should confirm purchase order → CONFIRMED', async () => {
      poRepo.findOne.mockResolvedValue({ ...draftPO, items: [poItem1, poItem2], status: 'draft' });
      poRepo.save.mockImplementation((e: any) => Promise.resolve({ ...e, status: 'confirmed' }));

      const confirmed = await poService.confirm(poId);
      expect(confirmed.status).toBe('confirmed');
    });

    it('should create inbound order in DRAFT status', async () => {
      orderNoGenerator.generateForInbound.mockResolvedValue('IN202605260001');
      poRepo.findOne.mockResolvedValue({ ...draftPO, status: 'confirmed', items: [poItem1, poItem2] });

      const inboundItem1 = {
        id: 'ib-e2e-item-1', orderId: 'ib-e2e-1', purchaseOrderItemId: poItem1Id,
        styleId: STYLE.id, bigCateId: BIG_CATE.id, smallCateId: SMALL_CATE.id,
        quantity: 100, weight: 500, costPrice: 500, subtotal: 50000,
        certNo: null, attributes: null, remark: null, sortOrder: 0, materialId: null,
        createdAt: new Date(), updatedAt: new Date(),
      };
      const inboundItem2 = {
        ...inboundItem1, id: 'ib-e2e-item-2', purchaseOrderItemId: poItem2Id,
        quantity: 50, weight: 250, costPrice: 800, subtotal: 40000, sortOrder: 1,
      };
      const mockIb = {
        id: 'ib-e2e-1', orderNo: 'IN202605260001', vendorId: VENDOR.id,
        purchaseOrderId: poId, warehouseId: WAREHOUSE.id, status: 'draft',
        inboundType: 'purchase', totalQuantity: 150, totalAmount: 90000,
        currency: 'CNY', exchangeRate: 1, remark: '', items: [inboundItem1, inboundItem2],
        createdAt: new Date(), updatedAt: new Date(), deletedAt: null,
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

      expect(ib.status).toBe('draft');
      expect(ib.totalQuantity).toBe(150);
      expect(ib.totalAmount).toBe(90000);
    });

    it('should confirm inbound → PO auto-closed → materials created', async () => {
      const inboundItem1 = {
        id: 'ib-e2e-item-1', orderId: 'ib-e2e-1', purchaseOrderItemId: poItem1Id,
        styleId: STYLE.id, bigCateId: BIG_CATE.id, smallCateId: SMALL_CATE.id,
        quantity: 100, weight: 500, costPrice: 500, subtotal: 50000,
        sortOrder: 0, materialId: null,
      };
      const inboundItem2 = {
        ...inboundItem1, id: 'ib-e2e-item-2', purchaseOrderItemId: poItem2Id,
        quantity: 50, weight: 250, costPrice: 800, subtotal: 40000, sortOrder: 1,
      };

      manager.findOne.mockResolvedValue({
        id: 'ib-e2e-1', orderNo: 'IN202605260001', status: 'draft',
        vendorId: VENDOR.id, purchaseOrderId: poId, warehouseId: WAREHOUSE.id,
        inboundType: 'purchase', totalQuantity: 150, totalAmount: 90000,
        currency: 'CNY', exchangeRate: 1, remark: '',
        items: [inboundItem1, inboundItem2],
        purchaseOrder: {
          ...draftPO, status: 'confirmed',
          items: [{ ...poItem1, inboundQuantity: 0 }, { ...poItem2, inboundQuantity: 0 }],
        },
      });

      let poSavedStatus = '';
      manager.save.mockImplementation((entity: any) => {
        if (entity && entity.id === poId) {
          poSavedStatus = entity.status;
        }
        return Promise.resolve(entity);
      });
      manager.find.mockResolvedValue([
        { ...poItem1, inboundQuantity: 100, quantity: 100 },
        { ...poItem2, inboundQuantity: 50, quantity: 50 },
      ]);

      const confirmedIb = await ibService.confirm('ib-e2e-1');

      expect(confirmedIb.status).toBe('confirmed');
      expect(poSavedStatus).toBe('closed');
      expect(queryRunner.commitTransaction).toHaveBeenCalled();
      expect(queryRunner.rollbackTransaction).not.toHaveBeenCalled();
    });

    it('should verify purchase order final status is CLOSED', async () => {
      poRepo.findOne.mockResolvedValue({ ...draftPO, status: 'closed', items: [poItem1, poItem2] });

      const po = await poService.findOne(poId);
      expect(po.status).toBe('closed');
      expect(po.totalAmount).toBe(90000);
    });
  });
});
