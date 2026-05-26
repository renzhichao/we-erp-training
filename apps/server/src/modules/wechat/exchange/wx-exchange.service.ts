import {
  Injectable,
  Logger,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { InjectRepository, InjectDataSource } from '@nestjs/typeorm';
import { Repository, DataSource, Between, LessThanOrEqual, MoreThanOrEqual, In } from 'typeorm';
import { Cron } from '@nestjs/schedule';
import { WxExchangeEntity } from './wx-exchange.entity';
import { WxExchangeItemEntity } from './wx-exchange-item.entity';
import { PointEventEntity } from '../../sale/entities/point-event.entity';
import { VendorEntity } from '../../base/vendor/entities/vendor.entity';
import { MaterialEntity } from '../../inventory/material/entities/material.entity';
import { CreateExchangeDto } from './dto/create-exchange.dto';
import { ExchangeQueryDto, PointsHistoryQueryDto } from './dto/exchange-query.dto';

@Injectable()
export class WxExchangeService {
  private readonly logger = new Logger(WxExchangeService.name);

  constructor(
    @InjectRepository(WxExchangeEntity)
    private readonly exchangeRepo: Repository<WxExchangeEntity>,
    @InjectRepository(WxExchangeItemEntity)
    private readonly itemRepo: Repository<WxExchangeItemEntity>,
    @InjectRepository(PointEventEntity)
    private readonly pointEventRepo: Repository<PointEventEntity>,
    @InjectRepository(VendorEntity)
    private readonly vendorRepo: Repository<VendorEntity>,
    @InjectRepository(MaterialEntity)
    private readonly materialRepo: Repository<MaterialEntity>,
    @InjectDataSource()
    private readonly dataSource: DataSource,
  ) {}

  async createExchange(vendorId: string, dto: CreateExchangeDto, userId?: string) {
    const vendor = await this.vendorRepo.findOne({ where: { id: vendorId } });
    if (!vendor) {
      throw new NotFoundException('客户不存在');
    }

    const materialIds = Array.from(new Set(dto.materialIds));
    const materials = await this.materialRepo.findBy({ id: In(materialIds) });
    if (materials.length !== materialIds.length) {
      throw new BadRequestException('部分饰品不存在');
    }

    const items = materials.map((m) => {
      const points = Math.floor(Number(m.salePrice || m.tagPrice || 0));
      if (points <= 0) {
        throw new BadRequestException(
          `饰品 ${m.materialCode} 未设置价格，无法计算积分`,
        );
      }
      return {
        materialId: m.id,
        productName: m.name || m.materialCode,
        points,
        quantity: 1,
      };
    });

    const totalPoints = items.reduce((sum, i) => sum + i.points * i.quantity, 0);

    if (vendor.pointsBalance < totalPoints) {
      throw new BadRequestException(
        `积分余额不足: 需要 ${totalPoints}, 可用 ${vendor.pointsBalance}`,
      );
    }

    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      const vendorLock = await queryRunner.manager
        .createQueryBuilder(VendorEntity, 'vendor')
        .where('vendor.id = :id', { id: vendorId })
        .setLock('pessimistic_write')
        .getOne();

      if (!vendorLock) {
        throw new NotFoundException('客户不存在');
      }

      if (vendorLock.pointsBalance < totalPoints) {
        throw new BadRequestException(
          `积分余额不足: 需要 ${totalPoints}, 可用 ${vendorLock.pointsBalance}`,
        );
      }

      const exchangeNo = await this.generateExchangeNo();

      const exchange = this.exchangeRepo.create({
        exchangeNo,
        vendorId,
        totalPoints,
        itemCount: items.length,
        status: 'COMPLETED',
        remark: dto.remark,
        createdBy: userId,
        approvedBy: userId,
        approvedAt: new Date(),
      });

      const savedExchange = await queryRunner.manager.save(WxExchangeEntity, exchange);

      for (const item of items) {
        const exchangeItem = this.itemRepo.create({
          exchangeId: savedExchange.id,
          ...item,
        });
        await queryRunner.manager.save(WxExchangeItemEntity, exchangeItem);
      }

      vendorLock.pointsBalance -= totalPoints;
      await queryRunner.manager.save(VendorEntity, vendorLock);

      const pointEvent = this.pointEventRepo.create({
        vendorId,
        type: 'redeemed',
        points: -totalPoints,
        balanceAfter: vendorLock.pointsBalance,
        sourceType: 'exchange',
        sourceId: savedExchange.id,
        remark: `积分兑换扣减: ${exchangeNo}`,
        createdBy: userId,
      });
      await queryRunner.manager.save(PointEventEntity, pointEvent);

      await queryRunner.commitTransaction();

      this.logger.log(`Exchange created: ${exchangeNo}`);

      return this.exchangeRepo.findOne({
        where: { id: savedExchange.id },
        relations: ['items'],
      });
    } catch (error) {
      await queryRunner.rollbackTransaction();
      throw error;
    } finally {
      await queryRunner.release();
    }
  }

  async queryExchanges(query: ExchangeQueryDto) {
    const { vendorId, status, startDate, endDate, page = 1, limit = 10 } = query;
    const qb = this.exchangeRepo.createQueryBuilder('exchange')
      .leftJoinAndSelect('exchange.vendor', 'vendor');

    if (vendorId) {
      qb.andWhere('exchange.vendorId = :vendorId', { vendorId });
    }
    if (status) {
      qb.andWhere('exchange.status = :status', { status });
    }
    if (startDate) {
      qb.andWhere('exchange.createdAt >= :startDate', { startDate: new Date(startDate) });
    }
    if (endDate) {
      qb.andWhere('exchange.createdAt <= :endDate', { endDate: new Date(endDate) });
    }

    const [items, total] = await qb
      .skip((page - 1) * limit)
      .take(limit)
      .orderBy('exchange.createdAt', 'DESC')
      .getManyAndCount();

    return { items, total, page, limit };
  }

  async getExchangeById(id: string) {
    const exchange = await this.exchangeRepo.findOne({
      where: { id },
      relations: ['vendor', 'items'],
    });

    if (!exchange) {
      throw new NotFoundException('兑换记录不存在');
    }

    return exchange;
  }

  async cancelExchange(id: string, reason: string | undefined, userId?: string) {
    const exchange = await this.exchangeRepo.findOne({
      where: { id },
      relations: ['items'],
    });

    if (!exchange) {
      throw new NotFoundException('兑换记录不存在');
    }

    if (exchange.status === 'CANCELLED') {
      throw new BadRequestException('兑换已取消');
    }
    if (exchange.approvedAt) {
      throw new BadRequestException('已完成的兑换无法取消');
    }
    if (exchange.status !== 'COMPLETED') {
      throw new BadRequestException(`当前状态 ${exchange.status} 不可取消`);
    }

    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      const vendorLock = await queryRunner.manager
        .createQueryBuilder(VendorEntity, 'vendor')
        .where('vendor.id = :id', { id: exchange.vendorId })
        .setLock('pessimistic_write')
        .getOne();

      if (!vendorLock) {
        throw new NotFoundException('客户不存在');
      }

      exchange.status = 'CANCELLED';
      (exchange as any).cancelledBy = userId;
      exchange.cancelledAt = new Date();
      (exchange as any).cancelReason = reason;
      await queryRunner.manager.save(WxExchangeEntity, exchange);

      vendorLock.pointsBalance += exchange.totalPoints;
      await queryRunner.manager.save(VendorEntity, vendorLock);

      const pointEvent = this.pointEventRepo.create({
        vendorId: exchange.vendorId,
        type: 'refund',
        points: exchange.totalPoints,
        balanceAfter: vendorLock.pointsBalance,
        sourceType: 'exchange',
        sourceId: exchange.id,
        remark: `兑换取消退回积分: ${exchange.exchangeNo}`,
        createdBy: userId,
      });
      await queryRunner.manager.save(PointEventEntity, pointEvent);

      await queryRunner.commitTransaction();

      this.logger.log(`Exchange cancelled: ${exchange.exchangeNo}`);

      return exchange;
    } catch (error) {
      await queryRunner.rollbackTransaction();
      throw error;
    } finally {
      await queryRunner.release();
    }
  }

  async getPointsHistory(vendorId: string, query: PointsHistoryQueryDto) {
    const { type, startDate, endDate, page = 1, limit = 10 } = query;
    const where: any = { vendorId };

    if (type) where.type = type;
    if (startDate || endDate) {
      if (startDate && endDate) {
        where.createdAt = Between(new Date(startDate), new Date(endDate));
      } else if (startDate) {
        where.createdAt = MoreThanOrEqual(new Date(startDate));
      } else if (endDate) {
        where.createdAt = LessThanOrEqual(new Date(endDate));
      }
    }

    const [items, total] = await this.pointEventRepo.findAndCount({
      where,
      skip: (page - 1) * limit,
      take: limit,
      order: { createdAt: 'DESC' },
    });

    return { items, total, page, limit };
  }

  @Cron('0 1 1 * *')
  async expireOldPoints(): Promise<void> {
    this.logger.log('Starting points expiry job...');

    const twoYearsAgo = new Date();
    twoYearsAgo.setFullYear(twoYearsAgo.getFullYear() - 2);

    try {
      const earnedPoints = await this.pointEventRepo
        .createQueryBuilder('pe')
        .select('pe.vendorId', 'vendorId')
        .addSelect('SUM(pe.points)', 'totalEarned')
        .where('pe.type = :type', { type: 'earned' })
        .andWhere('pe.createdAt <= :cutoff', { cutoff: twoYearsAgo })
        .groupBy('pe.vendorId')
        .getRawMany();

      for (const row of earnedPoints) {
        const vendorId = row.vendorId;
        const pointsToExpire = parseInt(row.totalEarned, 10);

        if (pointsToExpire <= 0) continue;

        const vendor = await this.vendorRepo.findOne({ where: { id: vendorId } });
        if (!vendor) continue;

        const actualExpiry = Math.min(pointsToExpire, vendor.pointsBalance);
        if (actualExpiry <= 0) continue;

        vendor.pointsBalance -= actualExpiry;
        await this.vendorRepo.save(vendor);

        const pointEvent = this.pointEventRepo.create({
          vendorId,
          type: 'expired',
          points: -actualExpiry,
          balanceAfter: vendor.pointsBalance,
          sourceType: 'system',
          remark: `两年积分过期: ${actualExpiry} 积分`,
        });
        await this.pointEventRepo.save(pointEvent);

        this.logger.log(`Expired ${actualExpiry} points for vendor ${vendorId}`);
      }

      this.logger.log('Points expiry job completed');
    } catch (error) {
      this.logger.error('Points expiry job failed', error);
    }
  }

  private async generateExchangeNo(): Promise<string> {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    const dateStr = `${y}${m}${d}`;

    const result = await this.dataSource.query(
      `SELECT exchange_no FROM wx_exchanges WHERE exchange_no LIKE $1 ORDER BY exchange_no DESC LIMIT 1`,
      [`EX${dateStr}%`],
    );

    let seq = 1;
    if (result.length > 0) {
      const lastNo = result[0].exchange_no;
      const lastSeq = parseInt(lastNo.slice(-4), 10);
      if (!isNaN(lastSeq)) {
        seq = lastSeq + 1;
      }
    }

    return `EX${dateStr}${String(seq).padStart(4, '0')}`;
  }
}
