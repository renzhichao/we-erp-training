import {
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import { Repository, DataSource } from 'typeorm';
import { WxPolicyService } from '@/modules/wechat/policy/wx-policy.service';
import { WxPolicyEntity } from '@/modules/wechat/policy/wx-policy.entity';
import { PolicyQueryDto } from '@/modules/wechat/policy/dto/policy-query.dto';
import { VoidPolicyDto } from '@/modules/wechat/policy/dto/void-policy.dto';
import { SaleEntity } from '@/modules/sale/entities/sale.entity';
import { MobileBindEntity } from '@/modules/wechat/entities/mobile-bind.entity';

describe('WxPolicyService', () => {
  let service: WxPolicyService;
  let policyRepo: jest.Mocked<Repository<WxPolicyEntity>>;
  let dataSource: jest.Mocked<DataSource>;
  let manager: any;

  const mockSale: any = {
    id: 'sale-1',
    saleNo: 'SL202605260001',
    status: 'confirmed',
    customer: {
      id: 'vendor-1',
      name: '测试客户',
    },
    items: [
      {
        id: 'item-1',
        salePrice: 10000,
        material: {
          id: 'mat-1',
          materialCode: 'JEWEL001',
          name: '黄金戒指',
          weight: 5.5,
          smallCate: {
            name: '戒指',
          },
        },
      },
    ],
    createdAt: new Date('2026-01-15'),
  };

  const mockPolicy: any = {
    id: 'policy-1',
    policyNo: 'P20260115001',
    saleOrderId: 'sale-1',
    vendorId: 'vendor-1',
    materialId: 'mat-1',
    materialCode: 'JEWEL001',
    materialName: '黄金戒指',
    categoryName: '戒指',
    weight: 5.5,
    salePrice: 10000,
    purchaseDate: '2026-01-15',
    warrantyPeriod: 12,
    warrantyTerms: '本保单自购买之日起生效，保修期12个月。',
    warrantyExpiry: '2027-01-15',
    qrCodeUrl: 'https://verify.example.com/qrcode?url=...',
    verifyUrl: 'https://verify.example.com/policy/P20260115001',
    status: 'ACTIVE',
  };

  beforeEach(() => {
    manager = {
      findOne: jest.fn(),
    };

    policyRepo = {
      findOne: jest.fn(),
      create: jest.fn(),
      save: jest.fn(),
      createQueryBuilder: jest.fn(),
    } as any;

    dataSource = {
      query: jest.fn(),
      manager,
    } as any;

    service = new WxPolicyService(policyRepo, dataSource);
  });

  describe('generatePolicy', () => {
    it('should successfully generate policy for confirmed sale', async () => {
      policyRepo.findOne.mockResolvedValue(null);
      manager.findOne.mockResolvedValue(mockSale);
      policyRepo.create.mockReturnValue(mockPolicy);
      policyRepo.save.mockResolvedValue(mockPolicy);
      dataSource.query.mockResolvedValue([]);

      const result = await service.generatePolicy('sale-1');

      expect(result).toBeDefined();
      expect(result.policyNo).toBeDefined();
      expect(result.saleOrderId).toBe('sale-1');
      expect(result.status).toBe('ACTIVE');
      expect(manager.findOne).toHaveBeenCalledWith(
        SaleEntity,
        expect.objectContaining({
          where: { id: 'sale-1' },
        }),
      );
    });

    it('should throw BadRequestException when policy already exists', async () => {
      policyRepo.findOne.mockResolvedValue(mockPolicy);

      await expect(service.generatePolicy('sale-1')).rejects.toThrow(
        BadRequestException,
      );
      await expect(service.generatePolicy('sale-1')).rejects.toThrow(
        '该销售单已生成保单',
      );
    });

    it('should throw NotFoundException when sale not found', async () => {
      policyRepo.findOne.mockResolvedValue(null);
      manager.findOne.mockResolvedValue(null);

      await expect(service.generatePolicy('sale-1')).rejects.toThrow(
        NotFoundException,
      );
      await expect(service.generatePolicy('sale-1')).rejects.toThrow('销售单不存在');
    });

    it('should throw BadRequestException when sale not confirmed', async () => {
      const draftSale = { ...mockSale, status: 'draft' };
      policyRepo.findOne.mockResolvedValue(null);
      manager.findOne.mockResolvedValue(draftSale);

      await expect(service.generatePolicy('sale-1')).rejects.toThrow(
        BadRequestException,
      );
      await expect(service.generatePolicy('sale-1')).rejects.toThrow(
        '销售单未确认，无法生成保单',
      );
    });

    it('should throw NotFoundException when customer not found', async () => {
      const saleNoCustomer = { ...mockSale, customer: null };
      policyRepo.findOne.mockResolvedValue(null);
      manager.findOne.mockResolvedValue(saleNoCustomer);

      await expect(service.generatePolicy('sale-1')).rejects.toThrow(
        NotFoundException,
      );
      await expect(service.generatePolicy('sale-1')).rejects.toThrow(
        '销售单客户不存在',
      );
    });

    it('should throw BadRequestException when sale has no items', async () => {
      const saleNoItems = { ...mockSale, items: [] };
      policyRepo.findOne.mockResolvedValue(null);
      manager.findOne.mockResolvedValue(saleNoItems);

      await expect(service.generatePolicy('sale-1')).rejects.toThrow(
        BadRequestException,
      );
      await expect(service.generatePolicy('sale-1')).rejects.toThrow(
        '销售单没有商品明细',
      );
    });

    it('should calculate warranty expiry correctly', async () => {
      policyRepo.findOne.mockResolvedValue(null);
      manager.findOne.mockResolvedValue(mockSale);
      policyRepo.create.mockReturnValue(mockPolicy);
      policyRepo.save.mockResolvedValue(mockPolicy);
      dataSource.query.mockResolvedValue([]);

      const result = await service.generatePolicy('sale-1');

      expect(result.warrantyPeriod).toBe(12);
      expect(result.warrantyExpiry).toBe('2027-01-15');
    });

    it('should generate unique policy number', async () => {
      policyRepo.findOne
        .mockResolvedValueOnce(null)
        .mockResolvedValue(null);
      manager.findOne
        .mockResolvedValueOnce(mockSale)
        .mockResolvedValue(mockSale);
      policyRepo.create
        .mockReturnValueOnce(mockPolicy)
        .mockReturnValue(mockPolicy);
      policyRepo.save
        .mockResolvedValueOnce(mockPolicy)
        .mockResolvedValue(mockPolicy);
      dataSource.query
        .mockResolvedValueOnce([])
        .mockResolvedValue([]);

      const policy1 = await service.generatePolicy('sale-1');
      const policy2 = await service.generatePolicy('sale-2');

      expect(policy1.policyNo).toBeDefined();
      expect(policy2.policyNo).toBeDefined();
      expect(dataSource.query).toHaveBeenCalledTimes(2);
    });
  });

  describe('queryPolicies', () => {
    it('should query policies with default pagination', async () => {
      const query: PolicyQueryDto = {};
      const mockQueryBuilder = {
        skip: jest.fn().mockReturnThis(),
        take: jest.fn().mockReturnThis(),
        orderBy: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        getManyAndCount: jest.fn().mockResolvedValue([[mockPolicy], 1]),
      };

      policyRepo.createQueryBuilder.mockReturnValue(mockQueryBuilder as any);

      const result = await service.queryPolicies(query);

      expect(result).toEqual({
        items: [mockPolicy],
        total: 1,
        page: 1,
        limit: 10,
      });
    });

    it('should filter by status', async () => {
      const query: PolicyQueryDto = { status: 'ACTIVE' };
      const mockQueryBuilder = {
        skip: jest.fn().mockReturnThis(),
        take: jest.fn().mockReturnThis(),
        orderBy: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        getManyAndCount: jest.fn().mockResolvedValue([[mockPolicy], 1]),
      };

      policyRepo.createQueryBuilder.mockReturnValue(mockQueryBuilder as any);

      await service.queryPolicies(query);

      expect(mockQueryBuilder.andWhere).toHaveBeenCalledWith(
        'policy.status = :status',
        { status: 'ACTIVE' },
      );
    });

    it('should filter by saleOrderId', async () => {
      const query: PolicyQueryDto = { saleOrderId: 'sale-1' };
      const mockQueryBuilder = {
        skip: jest.fn().mockReturnThis(),
        take: jest.fn().mockReturnThis(),
        orderBy: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        getManyAndCount: jest.fn().mockResolvedValue([[mockPolicy], 1]),
      };

      policyRepo.createQueryBuilder.mockReturnValue(mockQueryBuilder as any);

      await service.queryPolicies(query);

      expect(mockQueryBuilder.andWhere).toHaveBeenCalledWith(
        'policy.saleOrderId = :saleOrderId',
        { saleOrderId: 'sale-1' },
      );
    });

    it('should filter by vendorId', async () => {
      const query: PolicyQueryDto = { vendorId: 'vendor-1' };
      const mockQueryBuilder = {
        skip: jest.fn().mockReturnThis(),
        take: jest.fn().mockReturnThis(),
        orderBy: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        getManyAndCount: jest.fn().mockResolvedValue([[mockPolicy], 1]),
      };

      policyRepo.createQueryBuilder.mockReturnValue(mockQueryBuilder as any);

      await service.queryPolicies(query);

      expect(mockQueryBuilder.andWhere).toHaveBeenCalledWith(
        'policy.vendorId = :vendorId',
        { vendorId: 'vendor-1' },
      );
    });

    it('should filter by phone via binding', async () => {
      const query: PolicyQueryDto = { phone: '13800000000' };
      const mockBind: any = {
        vendorId: 'vendor-1',
        phone: '13800000000',
        status: 'ACTIVE',
      };
      const mockQueryBuilder = {
        skip: jest.fn().mockReturnThis(),
        take: jest.fn().mockReturnThis(),
        orderBy: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        getManyAndCount: jest.fn().mockResolvedValue([[mockPolicy], 1]),
      };

      manager.findOne.mockResolvedValue(mockBind);
      policyRepo.createQueryBuilder.mockReturnValue(mockQueryBuilder as any);

      const result = await service.queryPolicies(query);

      expect(manager.findOne).toHaveBeenCalledWith(
        MobileBindEntity,
        expect.objectContaining({
          where: { phone: '13800000000' },
        }),
      );
      expect(result.items).toHaveLength(1);
    });

    it('should return empty when phone not bound', async () => {
      const query: PolicyQueryDto = { phone: '13800000000' };

      manager.findOne.mockResolvedValue(null);
      policyRepo.createQueryBuilder.mockReturnValue({
        skip: jest.fn().mockReturnThis(),
        take: jest.fn().mockReturnThis(),
        orderBy: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        getManyAndCount: jest.fn().mockResolvedValue([[], 0]),
      } as any);

      const result = await service.queryPolicies(query);

      expect(result).toEqual({
        items: [],
        total: 0,
        page: 1,
        limit: 10,
      });
    });
  });

  describe('getPolicyById', () => {
    it('should return policy by id', async () => {
      policyRepo.findOne.mockResolvedValue(mockPolicy);

      const result = await service.getPolicyById('policy-1');

      expect(result).toEqual(mockPolicy);
      expect(policyRepo.findOne).toHaveBeenCalledWith({
        where: { id: 'policy-1' },
      });
    });

    it('should throw NotFoundException when policy not found', async () => {
      policyRepo.findOne.mockResolvedValue(null);

      await expect(service.getPolicyById('non-existent')).rejects.toThrow(
        NotFoundException,
      );
      await expect(service.getPolicyById('non-existent')).rejects.toThrow(
        '保单不存在',
      );
    });
  });

  describe('getPolicyByNo', () => {
    it('should return policy by policy number', async () => {
      policyRepo.findOne.mockResolvedValue(mockPolicy);

      const result = await service.getPolicyByNo('P20260115001');

      expect(result).toEqual(mockPolicy);
      expect(policyRepo.findOne).toHaveBeenCalledWith({
        where: { policyNo: 'P20260115001' },
      });
    });

    it('should throw NotFoundException when policy not found', async () => {
      policyRepo.findOne.mockResolvedValue(null);

      await expect(service.getPolicyByNo('P99999999999')).rejects.toThrow(
        NotFoundException,
      );
      await expect(service.getPolicyByNo('P99999999999')).rejects.toThrow(
        '保单不存在',
      );
    });
  });

  describe('voidPolicy', () => {
    it('should void policy successfully', async () => {
      const dto: VoidPolicyDto = { reason: '测试作废' };
      const voidedPolicy = {
        ...mockPolicy,
        status: 'VOIDED',
        voidReason: '测试作废',
        voidedBy: 'user-1',
        voidedAt: new Date(),
      };

      policyRepo.findOne.mockResolvedValue(mockPolicy);
      policyRepo.save.mockResolvedValue(voidedPolicy);

      const result = await service.voidPolicy('policy-1', dto, 'user-1');

      expect(result.status).toBe('VOIDED');
      expect(result.voidReason).toBe('测试作废');
      expect(result.voidedBy).toBe('user-1');
      expect(policyRepo.save).toHaveBeenCalled();
    });

    it('should throw NotFoundException when policy not found', async () => {
      const dto: VoidPolicyDto = { reason: '测试作废' };
      policyRepo.findOne.mockResolvedValue(null);

      await expect(service.voidPolicy('non-existent', dto)).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should throw BadRequestException when policy not active', async () => {
      const dto: VoidPolicyDto = { reason: '测试作废' };
      const voidedPolicy = { ...mockPolicy, status: 'VOIDED' };

      policyRepo.findOne.mockResolvedValue(voidedPolicy);

      await expect(service.voidPolicy('policy-1', dto)).rejects.toThrow(
        BadRequestException,
      );
      await expect(service.voidPolicy('policy-1', dto)).rejects.toThrow(
        '仅活跃状态的保单可作废',
      );
    });
  });

  describe('handleSaleConfirmed event', () => {
    it('should auto-generate policy on sale confirmed event', async () => {
      policyRepo.findOne.mockResolvedValue(null);
      manager.findOne.mockResolvedValue(mockSale);
      policyRepo.create.mockReturnValue(mockPolicy);
      policyRepo.save.mockResolvedValue(mockPolicy);
      dataSource.query.mockResolvedValue([]);

      await service.handleSaleConfirmed({
        orderId: 'sale-1',
        customerId: 'vendor-1',
      });

      expect(manager.findOne).toHaveBeenCalledWith(
        SaleEntity,
        expect.objectContaining({
          where: { id: 'sale-1' },
        }),
      );
    });

    it('should handle errors gracefully without throwing', async () => {
      manager.findOne.mockRejectedValue(new Error('Database error'));

      await expect(
        service.handleSaleConfirmed({
          orderId: 'sale-1',
          customerId: 'vendor-1',
        }),
      ).resolves.toBeUndefined();
    });
  });
});