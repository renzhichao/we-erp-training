import {
  Injectable,
  Inject,
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import Redis from 'ioredis';
import { REDIS_CLIENT } from '../../../common/redis/redis.module';
import { VendorEntity } from '../../base/vendor/entities/vendor.entity';
import { ConfigEntity } from '../../base/config/entities/config.entity';
import { MobileBindEntity } from './mobile-bind.entity';
import { SendSmsDto } from './dto/send-sms.dto';
import { BindPhoneDto } from './dto/bind-phone.dto';
import { UnbindDto } from './dto/unbind.dto';

@Injectable()
export class MobileBindService {
  private readonly SMS_CODE_TTL = 300;
  private readonly SMS_RESEND_INTERVAL = 60;

  constructor(
    @InjectRepository(MobileBindEntity)
    private readonly bindRepo: Repository<MobileBindEntity>,
    @InjectRepository(VendorEntity)
    private readonly vendorRepo: Repository<VendorEntity>,
    @InjectRepository(ConfigEntity)
    private readonly configRepo: Repository<ConfigEntity>,
    @Inject(REDIS_CLIENT)
    private readonly redis: Redis,
  ) {}

  async sendSmsCode(dto: SendSmsDto): Promise<{ message: string }> {
    const { phone } = dto;

    const sent = await this.redis.get(`sms:code:${phone}`);
    if (sent) {
      const ttl = await this.redis.ttl(`sms:code:${phone}`);
      const remaining = this.SMS_RESEND_INTERVAL - (this.SMS_CODE_TTL - ttl);
      if (remaining > 0) {
        throw new BadRequestException(`请 ${Math.ceil(remaining)} 秒后再试`);
      }
    }

    const code = Math.floor(100000 + Math.random() * 900000).toString();

    await this.redis.set(
      `sms:code:${phone}`,
      code,
      'EX',
      this.SMS_CODE_TTL,
    );

    const smsEnabled = await this.isSmsEnabled();
    if (smsEnabled) {
      // TODO: integrate with real SMS provider
      console.log(`[SMS] 验证码发送至 ${phone}: ${code}`);
    } else {
      console.log(`[SMS][DEV] 验证码发送至 ${phone}: ${code}`);
    }

    return { message: '验证码已发送' };
  }

  async bindPhone(openid: string, dto: BindPhoneDto): Promise<MobileBindEntity> {
    const { phone, code } = dto;

    const storedCode = await this.redis.get(`sms:code:${phone}`);
    if (!storedCode) {
      throw new BadRequestException('验证码已过期，请重新发送');
    }
    if (storedCode !== code) {
      throw new BadRequestException('验证码不正确');
    }

    const existingByPhone = await this.bindRepo.findOne({
      where: { phone, status: 'ACTIVE' },
    });
    if (existingByPhone) {
      throw new ConflictException('该手机号已被绑定');
    }

    const existingByOpenid = await this.bindRepo.findOne({
      where: { openid, status: 'ACTIVE' },
    });
    if (existingByOpenid) {
      throw new ConflictException('该微信账号已绑定手机号');
    }

    let vendor = await this.vendorRepo.findOne({
      where: { phone },
    });
    if (!vendor) {
      const maxCode = await this.vendorRepo
        .createQueryBuilder('v')
        .select('MAX(v.code)', 'maxCode')
        .where("v.type = 'customer'")
        .getRawOne();

      const nextNum = maxCode?.maxCode
        ? parseInt(maxCode.maxCode.replace(/[^0-9]/g, ''), 10) + 1
        : 1;
      const codeStr = `WX${String(nextNum).padStart(6, '0')}`;

      vendor = this.vendorRepo.create({
        name: phone,
        code: codeStr,
        type: 'customer',
        phone,
        status: 'active',
      });
      vendor = await this.vendorRepo.save(vendor);
    }

    const bind = this.bindRepo.create({
      openid,
      phone,
      vendorId: vendor.id,
      status: 'ACTIVE',
      bindAt: new Date(),
    });

    await this.redis.del(`sms:code:${phone}`);

    return this.bindRepo.save(bind);
  }

  async unbindPhone(openid: string, dto: UnbindDto): Promise<{ message: string }> {
    const bind = await this.bindRepo.findOne({
      where: { openid, phone: dto.phone, status: 'ACTIVE' },
    });
    if (!bind) {
      throw new NotFoundException('未找到有效的绑定记录');
    }

    bind.status = 'INACTIVE';
    bind.unbindAt = new Date();
    await this.bindRepo.save(bind);

    return { message: '解绑成功' };
  }

  async getBindInfo(openid: string): Promise<MobileBindEntity | null> {
    return this.bindRepo.findOne({
      where: { openid, status: 'ACTIVE' },
    });
  }

  private async isSmsEnabled(): Promise<boolean> {
    const config = await this.configRepo.findOne({
      where: { key: 'sms_enabled' },
    });
    return config?.value === 'true';
  }
}
