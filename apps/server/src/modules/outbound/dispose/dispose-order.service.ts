import {
  Injectable,
  Logger,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { InjectRepository, InjectDataSource } from '@nestjs/typeorm';
import { Repository, DataSource, Like, In } from 'typeorm';
import { OrderNoGenerator } from '../../../common/services/order-no-generator';
import { MaterialEntity, StockLogEntity } from '../../inventory/material/entities/material.entity';
import { DisposeOrderEntity } from './entities/dispose-order.entity';
import { DisposeOrderItemEntity } from './entities/dispose-order-item.entity';
import { CreateDisposeOrderDto } from './dto/create-dispose-order.dto';
import { UpdateDisposeOrderDto } from './dto/update-dispose-order.dto';
import { DisposeOrderQueryDto } from './dto/dispose-order-query.dto';

@Injectable()
export class DisposeOrderService {
  private readonly logger = new Logger(DisposeOrderService.name);

  constructor(
    @InjectRepository(DisposeOrderEntity)
    private readonly disposeRepo: Repository<DisposeOrderEntity>,
    @InjectRepository(DisposeOrderItemEntity)
    private readonly itemRepo: Repository<DisposeOrderItemEntity>,
    @InjectRepository(MaterialEntity)
    private readonly materialRepo: Repository<MaterialEntity>,
    @InjectRepository(StockLogEntity)
    private readonly stockLogRepo: Repository<StockLogEntity>,
    @InjectDataSource()
    private readonly dataSource: DataSource,
    private readonly orderNoGenerator: OrderNoGenerator,
  ) {}

  async create(dto: CreateDisposeOrderDto) {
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

    const disposeNo = await this.orderNoGenerator.generate(
      'CZ', 'yyyyMMdd', 4, 'dispose_orders', 'dispose_no',
    );

    const items = dto.items.map((item) => {
      const totalPrice = item.unitPrice
        ? Number((item.unitPrice * item.quantity).toFixed(2))
        : undefined;

      return this.itemRepo.create({
        materialId: item.materialId,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        totalPrice,
      });
    });

    const totalAmount = items.reduce((sum, item) => {
      return sum + (item.totalPrice || 0);
    }, 0);

    const entity = this.disposeRepo.create({
      disposeNo,
      warehouseId: dto.warehouseId,
      disposeType: dto.disposeType,
      notes: dto.notes,
      status: 'DRAFT',
      totalAmount: totalAmount > 0 ? Number(totalAmount.toFixed(2)) : undefined,
      items,
    });

    return this.disposeRepo.save(entity);
  }

  async findAll(query: DisposeOrderQueryDto) {
    const { page = 1, pageSize = 10, keyword, status, disposeType } = query;
    const where: any = {};

    if (status) {
      where.status = status;
    }
    if (disposeType) {
      where.disposeType = disposeType;
    }

    if (keyword) {
      const [items, total] = await this.disposeRepo.findAndCount({
        where: [
          { ...where, disposeNo: Like(`%${keyword}%`) },
        ],
        skip: (page - 1) * pageSize,
        take: pageSize,
        order: { createdAt: 'DESC' },
      });

      return { items, total, page, pageSize };
    }

    const [items, total] = await this.disposeRepo.findAndCount({
      where: Object.keys(where).length > 0 ? where : undefined,
      skip: (page - 1) * pageSize,
      take: pageSize,
      order: { createdAt: 'DESC' },
    });

    return { items, total, page, pageSize };
  }

  async findOne(id: string) {
    const entity = await this.disposeRepo.findOne({
      where: { id },
      relations: ['items'],
    });

    if (!entity) {
      throw new NotFoundException('处置单不存在');
    }

    return entity;
  }

  async update(id: string, dto: UpdateDisposeOrderDto) {
    const entity = await this.findOne(id);

    if (entity.status !== 'DRAFT') {
      throw new BadRequestException('仅草稿状态的处置单可修改');
    }

    if (dto.notes !== undefined) entity.notes = dto.notes;
    if (dto.totalAmount !== undefined) entity.totalAmount = dto.totalAmount;

    if (dto.items && dto.items.length > 0) {
      const materialIds = dto.items.map((i) => i.materialId);
      const materials = await this.materialRepo.findBy({ id: In(materialIds) });

      if (materials.length !== materialIds.length) {
        throw new BadRequestException('部分饰品不存在');
      }

      const items = dto.items.map((item) => {
        const totalPrice = item.unitPrice
          ? Number((item.unitPrice * item.quantity).toFixed(2))
          : undefined;

        return this.itemRepo.create({
          disposeOrderId: id,
          materialId: item.materialId,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          totalPrice,
        });
      });

      await this.itemRepo.delete({ disposeOrderId: id });

      entity.items = items;
      entity.totalAmount = items.reduce((sum, item) => {
        return sum + (item.totalPrice || 0);
      }, 0);
    }

    return this.disposeRepo.save(entity);
  }

  async remove(id: string) {
    const entity = await this.findOne(id);

    if (entity.status !== 'DRAFT') {
      throw new BadRequestException('仅草稿状态的处置单可删除');
    }

    await this.disposeRepo.softRemove(entity);
    return { success: true };
  }

  async confirm(id: string) {
    const entity = await this.disposeRepo.findOne({
      where: { id },
      relations: ['items'],
    });

    if (!entity) {
      throw new NotFoundException('处置单不存在');
    }

    if (entity.status !== 'DRAFT') {
      throw new BadRequestException('只有草稿状态的处置单可以确认');
    }

    if (!entity.items || entity.items.length === 0) {
      throw new BadRequestException('处置单需至少有一条明细才能确认');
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

      for (const item of entity.items) {
        await queryRunner.manager.update(MaterialEntity, item.materialId, {
          status: 'disposed',
        });

        const log = this.stockLogRepo.create({
          materialId: item.materialId,
          action: 'dispose',
          quantity: -item.quantity,
          beforeStatus: 'in_stock',
          afterStatus: 'disposed',
          remark: `${entity.disposeNo} ${this.getDisposeTypeLabel(entity.disposeType)}`,
        });
        await queryRunner.manager.save(StockLogEntity, log);
      }

      entity.status = 'CONFIRMED';
      await queryRunner.manager.save(DisposeOrderEntity, entity);

      await queryRunner.commitTransaction();

      this.logger.log(`Dispose confirmed: ${entity.disposeNo}`);

      return this.findOne(id);
    } catch (err) {
      await queryRunner.rollbackTransaction();
      throw err;
    } finally {
      await queryRunner.release();
    }
  }

  private getDisposeTypeLabel(type: string): string {
    const labels: Record<string, string> = {
      SCRAP: '报废',
      DISCOUNT: '折价出售',
      DONATE: '捐赠',
      LOST: '遗失',
    };
    return labels[type] || type;
  }

}
