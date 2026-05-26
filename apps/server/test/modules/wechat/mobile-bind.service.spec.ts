import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { Repository } from 'typeorm';
import Redis from 'ioredis';
import { MobileBindService } from '@/modules/wechat/mobile-bind/mobile-bind.service';
import { MobileBindEntity } from '@/modules/wechat/mobile-bind/mobile-bind.entity';
import { VendorEntity } from '@/modules/base/vendor/entities/vendor.entity';
import { ConfigEntity } from '@/modules/base/config/entities/config.entity';
import { SendSmsDto } from '@/modules/wechat/mobile-bind/dto/send-sms.dto';
import { BindPhoneDto } from '@/modules/wechat/mobile-bind/dto/bind-phone.dto';
import { UnbindDto } from '@/modules/wechat/mobile-bind/dto/unbind.dto';

describe('MobileBindService', () => {
  let service: MobileBindService;
  let bindRepo: jest.Mocked<Repository<MobileBindEntity>>;
  let vendorRepo: jest.Mocked<Repository<VendorEntity>>;
  let configRepo: jest.Mocked<Repository<ConfigEntity>>;
  let redis: jest.Mocked<Redis>;

  const mockVendor: any = {
    id: 'vendor-1',
    name: '测试客户',
    phone: '13800000000',
    code: 'WX000001',
    type: 'customer',
    status: 'active',
  };

  const mockBind: any = {
    id: 'bind-1',
    openid: 'openid-1',
    phone: '13800000000',
    vendorId: 'vendor-1',
    status: 'ACTIVE',
    bindAt: new Date(),
  };

  beforeEach(() => {
    bindRepo = {
      findOne: jest.fn(),
      create: jest.fn(),
      save: jest.fn(),
    } as any;

    vendorRepo = {
      findOne: jest.fn(),
      create: jest.fn(),
      save: jest.fn(),
      createQueryBuilder: jest.fn(),
    } as any;

    configRepo = {
      findOne: jest.fn(),
    } as any;

    redis = {
      get: jest.fn(),
      set: jest.fn(),
      del: jest.fn(),
      ttl: jest.fn(),
    } as any;

    service = new MobileBindService(
      bindRepo,
      vendorRepo,
      configRepo,
      redis,
    );
  });

  describe('sendSmsCode', () => {
    it('should send SMS code successfully', async () => {
      const dto: SendSmsDto = { phone: '13800000000' };

      redis.get.mockResolvedValue(null);
      redis.set.mockResolvedValue('OK');
      configRepo.findOne.mockResolvedValue({ value: 'true' });

      const result = await service.sendSmsCode(dto);

      expect(result.message).toBe('验证码已发送');
      expect(redis.set).toHaveBeenCalledWith(
        'sms:code:13800000000',
        expect.any(String),
        'EX',
        300,
      );
      expect(redis.set).toHaveBeenCalledTimes(1);
      const storedCode = redis.set.mock.calls[0][1];
      expect(storedCode).toMatch(/^\d{6}$/);
    });

    it('should throw BadRequestException when code sent too recently', async () => {
      const dto: SendSmsDto = { phone: '13800000000' };

      redis.get.mockResolvedValue('123456');
      redis.ttl.mockResolvedValue(250);

      await expect(service.sendSmsCode(dto)).rejects.toThrow(
        BadRequestException,
      );
      await expect(service.sendSmsCode(dto)).rejects.toThrow(
        '请 10 秒后再试',
      );
    });

    it('should allow resend after resend interval', async () => {
      const dto: SendSmsDto = { phone: '13800000000' };

      redis.get.mockResolvedValue('123456');
      redis.ttl.mockResolvedValue(240);
      redis.set.mockResolvedValue('OK');

      const result = await service.sendSmsCode(dto);

      expect(result.message).toBe('验证码已发送');
      expect(redis.set).toHaveBeenCalled();
    });

    it('should work when SMS is disabled in config', async () => {
      const dto: SendSmsDto = { phone: '13800000000' };

      redis.get.mockResolvedValue(null);
      redis.set.mockResolvedValue('OK');
      configRepo.findOne.mockResolvedValue({ value: 'false' });

      const result = await service.sendSmsCode(dto);

      expect(result.message).toBe('验证码已发送');
      expect(redis.set).toHaveBeenCalled();
    });

    it('should generate 6-digit numeric code', async () => {
      const dto: SendSmsDto = { phone: '13800000000' };

      redis.get.mockResolvedValue(null);
      redis.set.mockResolvedValue('OK');
      configRepo.findOne.mockResolvedValue({ value: 'true' });

      await service.sendSmsCode(dto);

      const code = redis.set.mock.calls[0][1];
      expect(code).toMatch(/^\d{6}$/);
      expect(parseInt(code)).toBeGreaterThanOrEqual(100000);
      expect(parseInt(code)).toBeLessThanOrEqual(999999);
    });
  });

  describe('bindPhone', () => {
    it('should bind phone successfully for existing vendor', async () => {
      const dto: BindPhoneDto = { phone: '13800000000', code: '123456' };

      redis.get.mockResolvedValue('123456');
      bindRepo.findOne.mockResolvedValue(null);
      vendorRepo.findOne.mockResolvedValue(mockVendor);
      vendorRepo.createQueryBuilder.mockReturnValue({
        select: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        getRawOne: jest.fn().mockResolvedValue(null),
      });
      bindRepo.create.mockReturnValue(mockBind);
      bindRepo.save.mockResolvedValue(mockBind);
      redis.del.mockResolvedValue(1);

      const result = await service.bindPhone('openid-1', dto);

      expect(result).toEqual(mockBind);
      expect(bindRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({
          openid: 'openid-1',
          phone: '13800000000',
          vendorId: 'vendor-1',
          status: 'ACTIVE',
        }),
      );
      expect(redis.del).toHaveBeenCalledWith('sms:code:13800000000');
    });

    it('should create new vendor and bind for unknown phone', async () => {
      const dto: BindPhoneDto = { phone: '13800000000', code: '123456' };

      redis.get.mockResolvedValue('123456');
      bindRepo.findOne.mockResolvedValue(null);
      vendorRepo.findOne.mockResolvedValue(null);
      vendorRepo.createQueryBuilder.mockReturnValue({
        select: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        getRawOne: jest.fn().mockResolvedValue(null),
      });
      vendorRepo.create.mockReturnValue(mockVendor);
      vendorRepo.save.mockResolvedValue(mockVendor);
      bindRepo.create.mockReturnValue(mockBind);
      bindRepo.save.mockResolvedValue(mockBind);
      redis.del.mockResolvedValue(1);

      const result = await service.bindPhone('openid-1', dto);

      expect(result).toBeDefined();
      expect(vendorRepo.create).toHaveBeenCalled();
      expect(vendorRepo.save).toHaveBeenCalled();
    });

    it('should throw BadRequestException when code not found', async () => {
      const dto: BindPhoneDto = { phone: '13800000000', code: '123456' };

      redis.get.mockResolvedValue(null);

      await expect(service.bindPhone('openid-1', dto)).rejects.toThrow(
        BadRequestException,
      );
      await expect(service.bindPhone('openid-1', dto)).rejects.toThrow(
        '验证码已过期，请重新发送',
      );
    });

    it('should throw BadRequestException when code is incorrect', async () => {
      const dto: BindPhoneDto = { phone: '13800000000', code: '999999' };

      redis.get.mockResolvedValue('123456');

      await expect(service.bindPhone('openid-1', dto)).rejects.toThrow(
        BadRequestException,
      );
      await expect(service.bindPhone('openid-1', dto)).rejects.toThrow(
        '验证码不正确',
      );
    });

    it('should throw ConflictException when phone already bound', async () => {
      const dto: BindPhoneDto = { phone: '13800000000', code: '123456' };

      redis.get.mockResolvedValue('123456');
      bindRepo.findOne.mockResolvedValue(mockBind);

      await expect(service.bindPhone('openid-1', dto)).rejects.toThrow(
        ConflictException,
      );
      await expect(service.bindPhone('openid-1', dto)).rejects.toThrow(
        '该手机号已被绑定',
      );
    });

    it('should throw ConflictException when openid already bound', async () => {
      const dto: BindPhoneDto = { phone: '13800000000', code: '123456' };
      const mockBindWithDiffPhone = { ...mockBind, phone: '13800000000', openid: 'openid-1' };

      redis.get.mockResolvedValue('123456');
      bindRepo.findOne
        .mockImplementation((options: any) => {
          if (options.where.phone === '13800000000' && options.where.openid === 'openid-1') {
            return Promise.resolve(null);
          }
          if (options.where.openid === 'openid-1') {
            return Promise.resolve(mockBindWithDiffPhone);
          }
          return Promise.resolve(null);
        });

      await expect(service.bindPhone('openid-1', dto)).rejects.toThrow(
        ConflictException,
      );
      await expect(service.bindPhone('openid-1', dto)).rejects.toThrow(
        '该微信账号已绑定手机号',
      );
    });

    it('should delete SMS code after successful binding', async () => {
      const dto: BindPhoneDto = { phone: '13800000000', code: '123456' };

      redis.get.mockResolvedValue('123456');
      bindRepo.findOne.mockResolvedValue(null);
      vendorRepo.findOne.mockResolvedValue(mockVendor);
      bindRepo.create.mockReturnValue(mockBind);
      bindRepo.save.mockResolvedValue(mockBind);
      redis.del.mockResolvedValue(1);

      await service.bindPhone('openid-1', dto);

      expect(redis.del).toHaveBeenCalledWith('sms:code:13800000000');
    });
  });

  describe('unbindPhone', () => {
    it('should unbind phone successfully', async () => {
      const dto: UnbindDto = { phone: '13800000000' };

      bindRepo.findOne.mockResolvedValue(mockBind);
      bindRepo.save.mockResolvedValue({
        ...mockBind,
        status: 'INACTIVE',
        unbindAt: new Date(),
      });

      const result = await service.unbindPhone('openid-1', dto);

      expect(result.message).toBe('解绑成功');
      expect(bindRepo.save).toHaveBeenCalledWith(
        expect.objectContaining({
          status: 'INACTIVE',
          unbindAt: expect.any(Date),
        }),
      );
    });

    it('should throw NotFoundException when bind not found', async () => {
      const dto: UnbindDto = { phone: '13800000000' };

      bindRepo.findOne.mockResolvedValue(null);

      await expect(service.unbindPhone('openid-1', dto)).rejects.toThrow(
        NotFoundException,
      );
      await expect(service.unbindPhone('openid-1', dto)).rejects.toThrow(
        '未找到有效的绑定记录',
      );
    });
  });

  describe('getBindInfo', () => {
    it('should return bind info for openid', async () => {
      bindRepo.findOne.mockResolvedValue(mockBind);

      const result = await service.getBindInfo('openid-1');

      expect(result).toEqual(mockBind);
      expect(bindRepo.findOne).toHaveBeenCalledWith({
        where: { openid: 'openid-1', status: 'ACTIVE' },
      });
    });

    it('should return null when no active bind found', async () => {
      bindRepo.findOne.mockResolvedValue(null);

      const result = await service.getBindInfo('openid-1');

      expect(result).toBeNull();
    });
  });

  describe('integration test: bind-unbind cycle', () => {
    it('should complete full bind-unbind cycle', async () => {
      const sendDto: SendSmsDto = { phone: '13800000000' };
      const bindDto: BindPhoneDto = { phone: '13800000000', code: '123456' };
      const unbindDto: UnbindDto = { phone: '13800000000' };

      redis.get.mockResolvedValue(null);
      redis.set.mockResolvedValue('OK');
      configRepo.findOne.mockResolvedValue({ value: 'true' });

      await service.sendSmsCode(sendDto);
      expect(redis.set).toHaveBeenCalled();

      redis.get.mockResolvedValue('123456');
      bindRepo.findOne.mockResolvedValue(null);
      vendorRepo.findOne.mockResolvedValue(mockVendor);
      bindRepo.create.mockReturnValue(mockBind);
      bindRepo.save.mockResolvedValue(mockBind);
      redis.del.mockResolvedValue(1);

      const bindResult = await service.bindPhone('openid-1', bindDto);
      expect(bindResult).toBeDefined();
      expect(redis.del).toHaveBeenCalled();

      bindRepo.findOne.mockResolvedValue(mockBind);
      bindRepo.save.mockResolvedValue({
        ...mockBind,
        status: 'INACTIVE',
        unbindAt: new Date(),
      });

      const unbindResult = await service.unbindPhone('openid-1', unbindDto);
      expect(unbindResult.message).toBe('解绑成功');
    });
  });

  describe('SMS validation edge cases', () => {
    it('should handle invalid phone number format', async () => {
      const dto: SendSmsDto = { phone: 'invalid' };

      redis.get.mockResolvedValue(null);
      redis.set.mockResolvedValue('OK');
      configRepo.findOne.mockResolvedValue({ value: 'true' });

      await expect(service.sendSmsCode(dto)).resolves.toBeDefined();
    });

    it('should handle expired verification code', async () => {
      const dto: BindPhoneDto = { phone: '13800000000', code: '123456' };

      redis.get.mockResolvedValue(null);

      await expect(service.bindPhone('openid-1', dto)).rejects.toThrow(
        BadRequestException,
      );
      await expect(service.bindPhone('openid-1', dto)).rejects.toThrow(
        '验证码已过期',
      );
    });
  });
});