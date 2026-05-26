import {
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { VendorEntity } from '../../base/vendor/entities/vendor.entity';
import { WxPolicyEntity } from '../policy/wx-policy.entity';
import { SaleEntity } from '../../sale/entities/sale.entity';
import { MobileBindEntity } from '../mobile-bind/mobile-bind.entity';
import { CustomerQueryDto } from './dto/customer-query.dto';

@Injectable()
export class CustomerService {
  constructor(
    @InjectRepository(MobileBindEntity)
    private readonly bindRepo: Repository<MobileBindEntity>,
    @InjectRepository(VendorEntity)
    private readonly vendorRepo: Repository<VendorEntity>,
    @InjectRepository(WxPolicyEntity)
    private readonly policyRepo: Repository<WxPolicyEntity>,
    @InjectRepository(SaleEntity)
    private readonly saleRepo: Repository<SaleEntity>,
  ) {}

  private async getVendorId(openid: string): Promise<string> {
    const bind = await this.bindRepo.findOne({
      where: { openid, status: 'ACTIVE' },
    });
    if (!bind) {
      throw new NotFoundException('请先绑定手机号');
    }
    return bind.vendorId;
  }

  async getPoints(openid: string): Promise<{ balance: number; total: number }> {
    const vendorId = await this.getVendorId(openid);
    const vendor = await this.vendorRepo.findOne({
      where: { id: vendorId },
    });
    if (!vendor) {
      throw new NotFoundException('客户信息不存在');
    }
    return {
      balance: vendor.pointsBalance,
      total: vendor.pointsTotal,
    };
  }

  async getPolicies(openid: string, query: CustomerQueryDto) {
    const vendorId = await this.getVendorId(openid);
    const { page = 1, limit = 10 } = query;

    const [items, total] = await this.policyRepo.findAndCount({
      where: { vendorId },
      skip: (page - 1) * limit,
      take: limit,
      order: { createdAt: 'DESC' },
    });

    return { items, total, page, limit };
  }

  async getOrders(openid: string, query: CustomerQueryDto) {
    const vendorId = await this.getVendorId(openid);
    const { page = 1, limit = 10 } = query;

    const [items, total] = await this.saleRepo.findAndCount({
      where: { customerId: vendorId },
      skip: (page - 1) * limit,
      take: limit,
      order: { createdAt: 'DESC' },
      relations: ['items', 'payments'],
    });

    return { items, total, page, limit };
  }
}
