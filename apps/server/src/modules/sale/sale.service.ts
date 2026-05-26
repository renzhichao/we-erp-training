import {
  Injectable,
  Logger,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { InjectRepository, InjectDataSource } from '@nestjs/typeorm';
import { Repository, DataSource, Brackets, In } from 'typeorm';
import { SALE_CONFIRMED, SALE_CANCELLED } from '../../common/events/event.constants';
import { VendorEntity } from '../base/vendor/entities/vendor.entity';
import { MaterialEntity, StockLogEntity } from '../inventory/material/entities/material.entity';
import { AddPaymentDto } from './dto/add-payment.dto';
import { CreateSaleDto } from './dto/create-sale.dto';
import { SaleQueryDto } from './dto/sale-query.dto';
import { PointEventEntity } from './entities/point-event.entity';
import { SalePaymentEntity } from './entities/sale-payment.entity';
import { SaleEntity } from './entities/sale.entity';

@Injectable()
export class SaleService {
  private readonly logger = new Logger(SaleService.name);

  constructor(
    @InjectRepository(SaleEntity)
    private readonly saleRepo: Repository<SaleEntity>,
    @InjectRepository(SalePaymentEntity)
    private readonly paymentRepo: Repository<SalePaymentEntity>,
    @InjectRepository(MaterialEntity)
    private readonly materialRepo: Repository<MaterialEntity>,
    @InjectRepository(StockLogEntity)
    private readonly stockLogRepo: Repository<StockLogEntity>,
    @InjectRepository(PointEventEntity)
    private readonly pointEventRepo: Repository<PointEventEntity>,
    @InjectDataSource()
    private readonly dataSource: DataSource,
    private readonly eventEmitter: EventEmitter2,
  ) {}

  async create(dto: CreateSaleDto) {
    const materialIds = dto.items.map((i) => i.materialId);
    const materials = await this.materialRepo.findBy({ id: In(materialIds) });

    if (materials.length !== materialIds.length) {
      throw new BadRequestException('部分饰品不存在');
    }

    for (const material of materials) {
      if (material.status !== 'in_stock') {
        throw new BadRequestException(`饰品 ${material.materialCode} 状态非在库`);
      }
    }

    const saleNo = await this.generateSaleNo();

    const items = dto.items.map((item) => {
      const actualPrice = Number((item.salePrice * item.discount / 100).toFixed(2));
      return {
        materialId: item.materialId,
        salePrice: item.salePrice,
        discount: item.discount,
        actualPrice,
        remark: item.remark,
      };
    });

    const totalAmount = items.reduce((sum, item) => sum + item.salePrice, 0);
    const actualAmount = items.reduce((sum, item) => sum + item.actualPrice, 0);
    const discount = totalAmount - actualAmount;

    const entity = this.saleRepo.create({
      saleNo,
      customerId: dto.customerId,
      warehouseId: dto.warehouseId,
      currency: dto.currency ?? 'CNY',
      exchangeRate: dto.exchangeRate ?? 1,
      remark: dto.remark,
      status: 'draft',
      paymentStatus: 'unpaid',
      totalAmount: Number(totalAmount.toFixed(2)),
      discount: Number(discount.toFixed(2)),
      actualAmount: Number(actualAmount.toFixed(2)),
      items,
    });

    return this.saleRepo.save(entity);
  }

  async findAll(query: SaleQueryDto) {
    const {
      page = 1,
      pageSize = 10,
      keyword,
      status,
      paymentStatus,
      customerId,
      startDate,
      endDate,
    } = query;
    const where: any = {};

    if (status) where.status = status;
    if (paymentStatus) where.paymentStatus = paymentStatus;
    if (customerId) where.customerId = customerId;

    if (keyword || startDate || endDate) {
      const qb = this.saleRepo.createQueryBuilder('sale')
        .leftJoinAndSelect('sale.customer', 'customer')
        .leftJoinAndSelect('sale.warehouse', 'warehouse');

      if (status) qb.andWhere('sale.status = :status', { status });
      if (paymentStatus) qb.andWhere('sale.paymentStatus = :paymentStatus', { paymentStatus });
      if (customerId) qb.andWhere('sale.customerId = :customerId', { customerId });
      if (keyword) {
        qb.andWhere(
          new Brackets((sub) => {
            sub.where('sale.saleNo LIKE :keyword', { keyword: `%${keyword}%` })
              .orWhere('customer.name LIKE :keyword', { keyword: `%${keyword}%` });
          }),
        );
      }
      if (startDate) {
        qb.andWhere('sale.createdAt >= :startDate', { startDate: new Date(startDate) });
      }
      if (endDate) {
        qb.andWhere('sale.createdAt <= :endDate', { endDate: new Date(endDate) });
      }

      const [items, total] = await qb
        .skip((page - 1) * pageSize)
        .take(pageSize)
        .orderBy('sale.createdAt', 'DESC')
        .getManyAndCount();

      return { items, total, page, pageSize };
    }

    const [items, total] = await this.saleRepo.findAndCount({
      where: Object.keys(where).length > 0 ? where : undefined,
      relations: ['customer', 'warehouse'],
      skip: (page - 1) * pageSize,
      take: pageSize,
      order: { createdAt: 'DESC' },
    });

    return { items, total, page, pageSize };
  }

  async findOne(id: string) {
    const entity = await this.saleRepo.findOne({
      where: { id },
      relations: ['customer', 'warehouse', 'items', 'items.material', 'payments'],
    });

    if (!entity) {
      throw new NotFoundException('销售单不存在');
    }

    return entity;
  }

  async confirm(id: string) {
    const entity = await this.saleRepo.findOne({
      where: { id },
      relations: ['items'],
    });

    if (!entity) {
      throw new NotFoundException('销售单不存在');
    }
    if (entity.status !== 'draft') {
      throw new BadRequestException(`当前状态 ${entity.status} 不可确认`);
    }
    if (!entity.items || entity.items.length === 0) {
      throw new BadRequestException('销售单需至少有一条明细才能确认');
    }

    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      const materialIds = entity.items.map((i) => i.materialId);

      const materials = await queryRunner.manager
        .createQueryBuilder(MaterialEntity, 'material')
        .whereInIds(materialIds)
        .setLock('pessimistic_write')
        .getMany();

      for (const item of entity.items) {
        const material = materials.find((m) => m.id === item.materialId);
        if (!material) {
          throw new BadRequestException(`饰品 ${item.materialId} 不存在`);
        }
        if (material.status !== 'in_stock') {
          throw new BadRequestException(`饰品 ${material.materialCode} 状态非在库`);
        }
      }

      for (const material of materials) {
        await queryRunner.manager.update(MaterialEntity, material.id, {
          status: 'sold',
        });
      }

      for (const item of entity.items) {
        const log = this.stockLogRepo.create({
          materialId: item.materialId,
          action: 'sale_out',
          quantity: -1,
          beforeStatus: 'in_stock',
          afterStatus: 'sold',
          remark: `销售出库: ${entity.saleNo}`,
        });
        await queryRunner.manager.save(StockLogEntity, log);
      }

      const customer = await queryRunner.manager.findOne(VendorEntity, {
        where: { id: entity.customerId },
      });
      if (customer) {
        const points = Math.floor(Number(entity.actualAmount));
        customer.pointsBalance += points;
        customer.pointsTotal += points;
        await queryRunner.manager.save(VendorEntity, customer);

        const pointEvent = this.pointEventRepo.create({
          vendorId: entity.customerId,
          type: 'earned',
          points,
          balanceAfter: customer.pointsBalance,
          sourceType: 'sale',
          sourceId: entity.id,
          remark: `销售确认积分: ${entity.saleNo}`,
        });
        await queryRunner.manager.save(PointEventEntity, pointEvent);
      }

      entity.status = 'confirmed';
      await queryRunner.manager.save(SaleEntity, entity);

      await queryRunner.commitTransaction();

      this.eventEmitter.emit(SALE_CONFIRMED, {
        orderId: entity.id,
        orderNo: entity.saleNo,
        amount: Number(entity.actualAmount),
        customerId: entity.customerId,
      });

      this.logger.log(`Sale confirmed: ${entity.saleNo}`);

      return entity;
    } catch (error) {
      await queryRunner.rollbackTransaction();
      throw error;
    } finally {
      await queryRunner.release();
    }
  }

  async cancel(id: string) {
    const entity = await this.saleRepo.findOne({
      where: { id },
      relations: ['items'],
    });

    if (!entity) {
      throw new NotFoundException('销售单不存在');
    }
    if (entity.status !== 'confirmed') {
      throw new BadRequestException(`当前状态 ${entity.status} 不可取消`);
    }

    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      const materialIds = entity.items.map((i) => i.materialId);

      const materials = await queryRunner.manager
        .createQueryBuilder(MaterialEntity, 'material')
        .whereInIds(materialIds)
        .setLock('pessimistic_write')
        .getMany();

      for (const item of entity.items) {
        const material = materials.find((m) => m.id === item.materialId);
        if (!material) {
          throw new BadRequestException(`饰品 ${item.materialId} 不存在`);
        }
        if (material.status !== 'sold') {
          throw new BadRequestException(`饰品 ${material.materialCode} 状态非已售`);
        }
      }

      for (const material of materials) {
        await queryRunner.manager.update(MaterialEntity, material.id, {
          status: 'in_stock',
        });
      }

      for (const item of entity.items) {
        const log = this.stockLogRepo.create({
          materialId: item.materialId,
          action: 'sale_cancel',
          quantity: 1,
          beforeStatus: 'sold',
          afterStatus: 'in_stock',
          remark: `销售取消退回: ${entity.saleNo}`,
        });
        await queryRunner.manager.save(StockLogEntity, log);
      }

      const customer = await queryRunner.manager.findOne(VendorEntity, {
        where: { id: entity.customerId },
      });
      if (customer) {
        const points = Math.floor(Number(entity.actualAmount));
        const deductedPoints = Math.min(points, customer.pointsBalance);
        customer.pointsBalance -= deductedPoints;
        customer.pointsTotal -= deductedPoints;
        await queryRunner.manager.save(VendorEntity, customer);

        const pointEvent = this.pointEventRepo.create({
          vendorId: entity.customerId,
          type: 'reverse',
          points: -deductedPoints,
          balanceAfter: customer.pointsBalance,
          sourceType: 'sale',
          sourceId: entity.id,
          remark: `销售取消扣回积分: ${entity.saleNo}`,
        });
        await queryRunner.manager.save(PointEventEntity, pointEvent);
      }

      entity.status = 'cancelled';
      await queryRunner.manager.save(SaleEntity, entity);

      await queryRunner.commitTransaction();

      this.eventEmitter.emit(SALE_CANCELLED, {
        orderId: entity.id,
        orderNo: entity.saleNo,
        amount: Number(entity.actualAmount),
        customerId: entity.customerId,
      });

      this.logger.log(`Sale cancelled: ${entity.saleNo}`);

      return entity;
    } catch (error) {
      await queryRunner.rollbackTransaction();
      throw error;
    } finally {
      await queryRunner.release();
    }
  }

  async getPayments(saleId: string) {
    return this.paymentRepo.find({
      where: { saleId },
      order: { createdAt: 'DESC' },
    });
  }

  async addPayment(id: string, dto: AddPaymentDto) {
    const entity = await this.findOneOrFail(id);

    if (entity.status !== 'confirmed') {
      throw new BadRequestException('仅已确认的销售单可收款');
    }

    const payment = this.paymentRepo.create({
      saleId: id,
      amount: dto.amount,
      paymentMethod: dto.paymentMethod,
      paymentDate: dto.paymentDate ? new Date(dto.paymentDate) : new Date(),
      remark: dto.remark,
    });

    await this.paymentRepo.save(payment);

    const payments = await this.paymentRepo.find({
      where: { saleId: id },
    });

    const totalPaid = payments.reduce((sum, p) => sum + Number(p.amount), 0);

    let paymentStatus: string;
    if (totalPaid >= Number(entity.actualAmount)) {
      paymentStatus = 'paid';
    } else if (totalPaid > 0) {
      paymentStatus = 'partial';
    } else {
      paymentStatus = 'unpaid';
    }

    await this.saleRepo.update(id, { paymentStatus });

    return payment;
  }

  private async generateSaleNo(): Promise<string> {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    const dateStr = `${y}${m}${d}`;

    const result = await this.dataSource.query(
      `SELECT sale_no FROM sales WHERE sale_no LIKE $1 ORDER BY sale_no DESC LIMIT 1`,
      [`SL${dateStr}%`],
    );

    let seq = 1;
    if (result.length > 0) {
      const lastNo = result[0].sale_no;
      const lastSeq = parseInt(lastNo.slice(-4), 10);
      if (!isNaN(lastSeq)) {
        seq = lastSeq + 1;
      }
    }

    return `SL${dateStr}${String(seq).padStart(4, '0')}`;
  }

  private async findOneOrFail(id: string) {
    const entity = await this.saleRepo.findOne({
      where: { id },
    });

    if (!entity) {
      throw new NotFoundException('销售单不存在');
    }

    return entity;
  }
}
