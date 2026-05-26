import {
  Injectable,
  Logger,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { InjectRepository, InjectDataSource } from '@nestjs/typeorm';
import { Repository, DataSource } from 'typeorm';
import { SALE_CONFIRMED } from '../../../common/events/event.constants';
import { WxPolicyEntity } from './wx-policy.entity';
import { PolicyQueryDto } from './dto/policy-query.dto';
import { VoidPolicyDto } from './dto/void-policy.dto';
import { SaleEntity } from '../../sale/entities/sale.entity';
import { MobileBindEntity } from '../entities/mobile-bind.entity';

@Injectable()
export class WxPolicyService {
  private readonly logger = new Logger(WxPolicyService.name);

  constructor(
    @InjectRepository(WxPolicyEntity)
    private readonly policyRepo: Repository<WxPolicyEntity>,
    @InjectDataSource()
    private readonly dataSource: DataSource,
  ) {}

  @OnEvent(SALE_CONFIRMED)
  async handleSaleConfirmed(payload: { orderId: string; customerId: string }) {
    try {
      this.logger.log(`Auto-generating policy for sale: ${payload.orderId}`);
      await this.generatePolicy(payload.orderId);
    } catch (error) {
      this.logger.error(
        `Failed to auto-generate policy for sale ${payload.orderId}: ${(error as Error).message}`,
      );
    }
  }

  async generatePolicy(saleOrderId: string): Promise<WxPolicyEntity> {
    const existing = await this.policyRepo.findOne({
      where: { saleOrderId },
    });
    if (existing) {
      throw new BadRequestException('该销售单已生成保单');
    }

    const sale = await this.dataSource.manager.findOne(SaleEntity, {
      where: { id: saleOrderId },
      relations: ['customer', 'items', 'items.material', 'items.material.smallCate'],
    });
    if (!sale) {
      throw new NotFoundException('销售单不存在');
    }
    if (sale.status !== 'confirmed') {
      throw new BadRequestException('销售单未确认，无法生成保单');
    }

    const vendor = sale.customer;
    if (!vendor) {
      throw new NotFoundException('销售单客户不存在');
    }

    const item = sale.items[0];
    if (!item) {
      throw new BadRequestException('销售单没有商品明细');
    }

    const material = item.material;
    if (!material) {
      throw new NotFoundException('商品不存在');
    }

    const categoryName = material.smallCate?.name || '';

    const policyNo = await this.generatePolicyNo();
    const purchaseDate = sale.createdAt;
    const warrantyPeriod = 12;

    const expiryDate = new Date(purchaseDate);
    expiryDate.setMonth(expiryDate.getMonth() + warrantyPeriod);

    const warrantyTerms =
      '本保单自购买之日起生效，保修期12个月。保修期内凭此保单享受免费维修服务（人为损坏除外）。';

    const baseUrl = 'https://verify.example.com';
    const verifyUrl = `${baseUrl}/policy/${policyNo}`;
    const qrCodeUrl = `${baseUrl}/qrcode?url=${encodeURIComponent(verifyUrl)}`;

    const entity = this.policyRepo.create({
      policyNo,
      saleOrderId: sale.id,
      vendorId: vendor.id,
      materialId: material.id,
      materialCode: material.materialCode,
      materialName: material.name || material.materialCode,
      categoryName,
      weight: material.weight,
      salePrice: item.salePrice,
      purchaseDate: purchaseDate.toISOString().split('T')[0],
      warrantyPeriod,
      warrantyTerms,
      warrantyExpiry: expiryDate.toISOString().split('T')[0],
      qrCodeUrl,
      verifyUrl,
      status: 'ACTIVE',
    });

    const saved = await this.policyRepo.save(entity);
    this.logger.log(`Policy generated: ${policyNo} for sale ${saleOrderId}`);
    return saved;
  }

  async queryPolicies(query: PolicyQueryDto) {
    const { page = 1, limit = 10, saleOrderId, status, phone, vendorId } = query;

    const qb = this.policyRepo
      .createQueryBuilder('policy')
      .skip((page - 1) * limit)
      .take(limit)
      .orderBy('policy.createdAt', 'DESC');

    if (status) {
      qb.andWhere('policy.status = :status', { status });
    }

    if (saleOrderId) {
      qb.andWhere('policy.saleOrderId = :saleOrderId', { saleOrderId });
    }

    if (vendorId) {
      qb.andWhere('policy.vendorId = :vendorId', { vendorId });
    }

    if (phone) {
      const bind = await this.dataSource.manager.findOne(MobileBindEntity, {
        where: { phone },
      });
      if (bind) {
        qb.andWhere('policy.vendorId = :vendorId', { vendorId: bind.vendorId });
      } else {
        return { items: [], total: 0, page, limit };
      }
    }

    const [items, total] = await qb.getManyAndCount();

    return { items, total, page, limit };
  }

  async getPolicyById(id: string): Promise<WxPolicyEntity> {
    const policy = await this.policyRepo.findOne({ where: { id } });
    if (!policy) {
      throw new NotFoundException('保单不存在');
    }
    return policy;
  }

  async getPolicyByNo(policyNo: string): Promise<WxPolicyEntity> {
    const policy = await this.policyRepo.findOne({ where: { policyNo } });
    if (!policy) {
      throw new NotFoundException('保单不存在');
    }
    return policy;
  }

  async voidPolicy(
    id: string,
    dto: VoidPolicyDto,
    userId?: string,
  ): Promise<WxPolicyEntity> {
    const policy = await this.policyRepo.findOne({ where: { id } });
    if (!policy) {
      throw new NotFoundException('保单不存在');
    }
    if (policy.status !== 'ACTIVE') {
      throw new BadRequestException('仅活跃状态的保单可作废');
    }

    policy.status = 'VOIDED';
    policy.voidReason = dto.reason;
    policy.voidedBy = userId;
    policy.voidedAt = new Date();

    return this.policyRepo.save(policy);
  }

  private async generatePolicyNo(): Promise<string> {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    const dateStr = `${y}${m}${d}`;

    const result = await this.dataSource.query(
      `SELECT policy_no FROM wx_policies WHERE policy_no LIKE $1 ORDER BY policy_no DESC LIMIT 1`,
      [`P${dateStr}%`],
    );

    let seq = 1;
    if (result.length > 0) {
      const lastNo = result[0].policy_no;
      const lastSeq = parseInt(lastNo.slice(-6), 10);
      if (!isNaN(lastSeq)) {
        seq = lastSeq + 1;
      }
    }

    return `P${dateStr}${String(seq).padStart(6, '0')}`;
  }
}
