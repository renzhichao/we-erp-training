import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { Repository } from 'typeorm';
import { OrderNoGenerator } from '../../../common/services/order-no-generator';
import { CHARGE_APPROVED } from '../../../common/events/event.constants';
import { CreateChargeDto } from './dto/create-charge.dto';
import { UpdateChargeDto } from './dto/update-charge.dto';
import { ChargeQueryDto } from './dto/charge-query.dto';
import { ChargeEntity } from './entities/charge.entity';

@Injectable()
export class ChargeService {
  constructor(
    @InjectRepository(ChargeEntity)
    private readonly chargeRepo: Repository<ChargeEntity>,
    private readonly orderNoGenerator: OrderNoGenerator,
    private readonly eventEmitter: EventEmitter2,
  ) {}

  async create(dto: CreateChargeDto, userId: string): Promise<ChargeEntity> {
    const chargeNo = await this.orderNoGenerator.generate(
      'FY',
      'yyyyMMdd',
      4,
      'charges',
      'charge_no',
    );

    const entity = this.chargeRepo.create({
      vendorId: dto.vendorId,
      type: dto.type,
      amount: dto.amount,
      description: dto.description,
      chargeNo,
      status: 'DRAFT',
      createdBy: userId,
    });

    return this.chargeRepo.save(entity);
  }

  async findAll(query: ChargeQueryDto) {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 10;

    const qb = this.chargeRepo
      .createQueryBuilder('charge')
      .leftJoinAndSelect('charge.vendor', 'vendor')
      .where('charge.deletedAt IS NULL');

    if (query.type) {
      qb.andWhere('charge.type = :type', { type: query.type });
    }
    if (query.status) {
      qb.andWhere('charge.status = :status', { status: query.status });
    }
    if (query.startDate) {
      qb.andWhere('charge.createdAt >= :startDate', {
        startDate: query.startDate,
      });
    }
    if (query.endDate) {
      qb.andWhere('charge.createdAt <= :endDate', {
        endDate: query.endDate,
      });
    }

    const total = await qb.getCount();
    const items = await qb
      .orderBy('charge.createdAt', 'DESC')
      .skip((page - 1) * pageSize)
      .take(pageSize)
      .getMany();

    return { items, total, page, pageSize };
  }

  async findOne(id: string): Promise<ChargeEntity> {
    const entity = await this.chargeRepo.findOne({
      where: { id },
      relations: ['vendor'],
    });

    if (!entity) {
      throw new NotFoundException('费用单不存在');
    }

    return entity;
  }

  async update(id: string, dto: UpdateChargeDto): Promise<ChargeEntity> {
    const entity = await this.findOne(id);

    if (entity.status !== 'DRAFT') {
      throw new BadRequestException('只能修改草稿状态的费用单');
    }

    Object.assign(entity, dto);
    return this.chargeRepo.save(entity);
  }

  async remove(id: string) {
    const entity = await this.findOne(id);

    if (entity.status !== 'DRAFT') {
      throw new BadRequestException('只能删除草稿状态的费用单');
    }

    await this.chargeRepo.softRemove(entity);
    return { success: true };
  }

  async approve(id: string, userId: string): Promise<ChargeEntity> {
    const charge = await this.findOne(id);

    if (charge.status !== 'DRAFT') {
      throw new BadRequestException('只能审批草稿状态的费用单');
    }
    if (charge.createdBy === userId) {
      throw new BadRequestException('审批人不能是申请人本人');
    }

    charge.status = 'APPROVED';
    charge.approvedBy = userId;
    charge.approvedAt = new Date();
    const saved = await this.chargeRepo.save(charge);

    this.eventEmitter.emit(CHARGE_APPROVED, {
      chargeId: saved.id,
      chargeNo: saved.chargeNo,
      amount: Number(saved.amount),
      vendorId: saved.vendorId,
      description: saved.description,
    });

    return saved;
  }

  async reject(
    id: string,
    reason: string,
    userId: string,
  ): Promise<ChargeEntity> {
    const charge = await this.findOne(id);

    if (charge.status !== 'DRAFT') {
      throw new BadRequestException('只能驳回草稿状态的费用单');
    }
    if (!reason) {
      throw new BadRequestException('驳回操作必须填写驳回原因');
    }

    charge.status = 'REJECTED';
    charge.rejectReason = reason;
    charge.approvedBy = userId;
    charge.approvedAt = new Date();
    return this.chargeRepo.save(charge);
  }
}
