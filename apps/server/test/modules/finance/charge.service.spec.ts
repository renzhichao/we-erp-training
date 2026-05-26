import { Repository } from 'typeorm';
import { NotFoundException, BadRequestException } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { ChargeService } from '@/modules/finance/charge/charge.service';
import { ChargeEntity } from '@/modules/finance/charge/entities/charge.entity';
import { OrderNoGenerator } from '@/common/services/order-no-generator';
import { CHARGE_APPROVED } from '@/common/events/event.constants';

describe('ChargeService', () => {
  let service: ChargeService;
  let chargeRepo: jest.Mocked<Repository<ChargeEntity>>;
  let orderNoGenerator: jest.Mocked<OrderNoGenerator>;
  let eventEmitter: jest.Mocked<EventEmitter2>;
  let mockQueryBuilder: any;

  const createMockEntity = (overrides: Record<string, any> = {}) => ({
    id: 'charge-1',
    chargeNo: 'FY202605260001',
    vendorId: 'vendor-1',
    type: 'rent',
    amount: 5000,
    description: 'Office rent',
    status: 'DRAFT',
    createdBy: 'user-1',
    approvedBy: null,
    approvedAt: null,
    rejectReason: null,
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

    chargeRepo = {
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

    eventEmitter = { emit: jest.fn() } as any;

    service = new ChargeService(
      chargeRepo as any,
      orderNoGenerator as any,
      eventEmitter as any,
    );

    jest.clearAllMocks();
  });

  describe('create', () => {
    it('should create a draft charge with generated charge number', async () => {
      const dto = {
        vendorId: 'vendor-1',
        type: 'rent',
        amount: 5000,
        description: 'Office rent',
      };

      orderNoGenerator.generate.mockResolvedValue('FY202605260001');
      const entity = createMockEntity();
      chargeRepo.create.mockReturnValue(entity);
      chargeRepo.save.mockResolvedValue(entity);

      const result = await service.create(dto as any, 'user-1');

      expect(orderNoGenerator.generate).toHaveBeenCalledWith(
        'FY', 'yyyyMMdd', 4, 'charges', 'charge_no',
      );
      expect(chargeRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({
          chargeNo: 'FY202605260001',
          vendorId: 'vendor-1',
          type: 'rent',
          amount: 5000,
          description: 'Office rent',
          status: 'DRAFT',
          createdBy: 'user-1',
        }),
      );
      expect(chargeRepo.save).toHaveBeenCalledWith(entity);
      expect(result).toEqual(entity);
    });
  });

  describe('findAll', () => {
    it('should return paginated results', async () => {
      const query = { page: 1, pageSize: 10 };
      const entity = createMockEntity();
      mockQueryBuilder.getMany.mockResolvedValue([entity]);
      mockQueryBuilder.getCount.mockResolvedValue(1);

      const result = await service.findAll(query as any);

      expect(mockQueryBuilder.where).toHaveBeenCalledWith('charge.deletedAt IS NULL');
      expect(result).toEqual({ items: [entity], total: 1, page: 1, pageSize: 10 });
    });

    it('should filter by type, status and date range', async () => {
      const query = { page: 2, pageSize: 5, type: 'rent', status: 'APPROVED', startDate: new Date('2026-01-01'), endDate: new Date('2026-12-31') };
      const entity = createMockEntity();
      mockQueryBuilder.getMany.mockResolvedValue([entity]);
      mockQueryBuilder.getCount.mockResolvedValue(1);

      await service.findAll(query as any);

      expect(mockQueryBuilder.andWhere).toHaveBeenCalledWith('charge.type = :type', { type: 'rent' });
      expect(mockQueryBuilder.andWhere).toHaveBeenCalledWith('charge.status = :status', { status: 'APPROVED' });
      expect(mockQueryBuilder.andWhere).toHaveBeenCalledWith('charge.createdAt >= :startDate', { startDate: query.startDate });
      expect(mockQueryBuilder.andWhere).toHaveBeenCalledWith('charge.createdAt <= :endDate', { endDate: query.endDate });
    });
  });

  describe('findOne', () => {
    it('should return charge with vendor relation', async () => {
      const entity = createMockEntity();
      chargeRepo.findOne.mockResolvedValue(entity);

      const result = await service.findOne('charge-1');

      expect(chargeRepo.findOne).toHaveBeenCalledWith({
        where: { id: 'charge-1' },
        relations: ['vendor'],
      });
      expect(result).toEqual(entity);
    });

    it('should throw NotFoundException when not found', async () => {
      chargeRepo.findOne.mockResolvedValue(null);

      await expect(service.findOne('nonexistent')).rejects.toThrow(NotFoundException);
    });
  });

  describe('update', () => {
    it('should update a draft charge', async () => {
      const entity = createMockEntity();
      chargeRepo.findOne.mockResolvedValue(entity);
      chargeRepo.save.mockImplementation((e: any) => Promise.resolve(e));

      const result = await service.update('charge-1', { amount: 6000 } as any);

      expect(result.amount).toBe(6000);
    });

    it('should reject update on non-draft charge', async () => {
      chargeRepo.findOne.mockResolvedValue(createMockEntity({ status: 'APPROVED' }));

      await expect(service.update('charge-1', { amount: 6000 } as any)).rejects.toThrow(BadRequestException);
    });
  });

  describe('approve', () => {
    it('should change status to APPROVED and emit event', async () => {
      const entity = createMockEntity({ status: 'DRAFT', createdBy: 'requester-1' });
      chargeRepo.findOne.mockResolvedValue(entity);
      chargeRepo.save.mockImplementation((e: any) => Promise.resolve(e));

      const result = await service.approve('charge-1', 'approver-1');

      expect(result.status).toBe('APPROVED');
      expect(result.approvedBy).toBe('approver-1');
      expect(eventEmitter.emit).toHaveBeenCalledWith(CHARGE_APPROVED, {
        chargeId: 'charge-1',
        chargeNo: 'FY202605260001',
        amount: 5000,
        vendorId: 'vendor-1',
        description: 'Office rent',
      });
    });

    it('should reject when approver is the applicant', async () => {
      chargeRepo.findOne.mockResolvedValue(createMockEntity({ status: 'DRAFT', createdBy: 'same-user' }));

      await expect(service.approve('charge-1', 'same-user')).rejects.toThrow(BadRequestException);
    });

    it('should reject approve on non-draft charge', async () => {
      chargeRepo.findOne.mockResolvedValue(createMockEntity({ status: 'APPROVED' }));

      await expect(service.approve('charge-1', 'approver-1')).rejects.toThrow(BadRequestException);
    });
  });

  describe('reject', () => {
    it('should reject with reason', async () => {
      const entity = createMockEntity({ status: 'DRAFT', createdBy: 'requester-1' });
      chargeRepo.findOne.mockResolvedValue(entity);
      chargeRepo.save.mockImplementation((e: any) => Promise.resolve(e));

      const result = await service.reject('charge-1', 'Invalid amount', 'approver-1');

      expect(result.status).toBe('REJECTED');
      expect(result.rejectReason).toBe('Invalid amount');
    });

    it('should throw when no reason provided', async () => {
      chargeRepo.findOne.mockResolvedValue(createMockEntity({ status: 'DRAFT' }));

      await expect(service.reject('charge-1', '', 'approver-1')).rejects.toThrow(BadRequestException);
    });

    it('should reject reject on non-draft charge', async () => {
      chargeRepo.findOne.mockResolvedValue(createMockEntity({ status: 'APPROVED' }));

      await expect(service.reject('charge-1', 'reason', 'approver-1')).rejects.toThrow(BadRequestException);
    });
  });

  describe('remove', () => {
    it('should soft delete a draft charge', async () => {
      const entity = createMockEntity();
      chargeRepo.findOne.mockResolvedValue(entity);
      chargeRepo.softRemove.mockResolvedValue(entity as any);

      const result = await service.remove('charge-1');

      expect(chargeRepo.softRemove).toHaveBeenCalledWith(entity);
      expect(result).toEqual({ success: true });
    });

    it('should reject delete on non-draft charge', async () => {
      chargeRepo.findOne.mockResolvedValue(createMockEntity({ status: 'APPROVED' }));

      await expect(service.remove('charge-1')).rejects.toThrow(BadRequestException);
    });
  });
});
