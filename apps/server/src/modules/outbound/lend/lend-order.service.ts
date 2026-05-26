import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { InjectRepository, InjectDataSource } from '@nestjs/typeorm';
import { Repository, DataSource } from 'typeorm';
import { OrderNoGenerator } from '../../../common/services/order-no-generator';
import { MaterialEntity, StockLogEntity } from '../../inventory/material/entities/material.entity';
import { LendOrderEntity } from './entities/lend-order.entity';
import { LendOrderItemEntity } from './entities/lend-order-item.entity';
import { CreateLendOrderDto } from './dto/create-lend-order.dto';
import { UpdateLendOrderDto } from './dto/update-lend-order.dto';
import { LendOrderQueryDto } from './dto/lend-order-query.dto';
import { ReturnItemsDto } from './dto/return-items.dto';

@Injectable()
export class LendOrderService {
  constructor(
    @InjectRepository(LendOrderEntity)
    private readonly lendRepo: Repository<LendOrderEntity>,
    @InjectRepository(LendOrderItemEntity)
    private readonly lendItemRepo: Repository<LendOrderItemEntity>,
    @InjectRepository(MaterialEntity)
    private readonly materialRepo: Repository<MaterialEntity>,
    @InjectRepository(StockLogEntity)
    private readonly stockLogRepo: Repository<StockLogEntity>,
    @InjectDataSource()
    private readonly dataSource: DataSource,
    private readonly orderNoGenerator: OrderNoGenerator,
  ) {}

  async create(dto: CreateLendOrderDto) {
    const materialIds = dto.items.map((i) => i.materialId);
    const materials = await this.materialRepo.findBy({ id: materialIds as any });

    if (materials.length !== materialIds.length) {
      throw new BadRequestException('部分饰品不存在');
    }

    for (const material of materials) {
      if (material.status !== 'in_stock') {
        throw new BadRequestException(`饰品 ${material.materialCode} 状态非在库`);
      }
    }

    const lendNo = await this.orderNoGenerator.generate(
      'JC',
      'yyyyMMdd',
      4,
      'lend_orders',
      'lend_no',
    );

    const items = dto.items.map((item) => ({
      materialId: item.materialId,
      quantity: item.quantity,
    }));

    const totalQuantity = items.reduce((sum, item) => sum + item.quantity, 0);

    const entity = this.lendRepo.create({
      lendNo,
      vendorId: dto.vendorId,
      warehouseId: dto.warehouseId,
      expectedReturnDate: dto.expectedReturnDate,
      notes: dto.notes,
      status: 'DRAFT',
      totalQuantity,
      returnedQuantity: 0,
      items,
    });

    return this.lendRepo.save(entity);
  }

  async findAll(query: LendOrderQueryDto) {
    const { page = 1, pageSize = 10, status, vendorId, startDate, endDate } = query;
    const qb = this.lendRepo.createQueryBuilder('lo')
      .leftJoinAndSelect('lo.vendor', 'vendor')
      .leftJoinAndSelect('lo.warehouse', 'warehouse')
      .where('lo.deletedAt IS NULL');

    if (status) {
      qb.andWhere('lo.status = :status', { status });
    }
    if (vendorId) {
      qb.andWhere('lo.vendorId = :vendorId', { vendorId });
    }
    if (startDate) {
      qb.andWhere('lo.createdAt >= :startDate', { startDate: new Date(startDate) });
    }
    if (endDate) {
      qb.andWhere('lo.createdAt <= :endDate', { endDate: new Date(endDate) });
    }

    qb.orderBy('lo.createdAt', 'DESC');

    const total = await qb.getCount();
    const items = await qb
      .skip((page - 1) * pageSize)
      .take(pageSize)
      .getMany();

    return { items, total, page, pageSize };
  }

  async findOne(id: string) {
    const entity = await this.lendRepo.findOne({
      where: { id },
      relations: ['vendor', 'warehouse', 'items', 'items.material'],
    });

    if (!entity) {
      throw new NotFoundException('借出单不存在');
    }

    return entity;
  }

  async update(id: string, dto: UpdateLendOrderDto) {
    const entity = await this.findOneOrFail(id);

    if (entity.status !== 'DRAFT') {
      throw new BadRequestException('仅草稿状态的借出单可修改');
    }

    if (dto.vendorId !== undefined) entity.vendorId = dto.vendorId;
    if (dto.warehouseId !== undefined) entity.warehouseId = dto.warehouseId;
    if (dto.notes !== undefined) entity.notes = dto.notes;

    if (dto.items) {
      const materialIds = dto.items.map((i) => i.materialId);
      const materials = await this.materialRepo.findBy({ id: materialIds as any });

      if (materials.length !== materialIds.length) {
        throw new BadRequestException('部分饰品不存在');
      }

      const items = dto.items.map((item) => ({
        materialId: item.materialId,
        quantity: item.quantity,
      }));

      entity.totalQuantity = items.reduce((sum, item) => sum + item.quantity, 0);

      await this.lendItemRepo.delete({ lendOrderId: id });

      entity.items = items.map((item) =>
        this.lendItemRepo.create({ ...item, lendOrderId: id }),
      );
    }

    return this.lendRepo.save(entity);
  }

  async remove(id: string) {
    const entity = await this.findOneOrFail(id);

    if (entity.status !== 'DRAFT') {
      throw new BadRequestException('仅草稿状态的借出单可删除');
    }

    await this.lendRepo.softRemove(entity);
    return { success: true };
  }

  async lend(id: string) {
    const order = await this.findOne(id);

    if (order.status !== 'DRAFT') {
      throw new BadRequestException('只有草稿状态的借出单可以执行借出操作');
    }

    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      for (const item of order.items) {
        await queryRunner.manager.update(MaterialEntity, item.materialId, {
          status: 'lent',
        });

        const log = this.stockLogRepo.create({
          materialId: item.materialId,
          action: 'lend_out',
          quantity: -item.quantity,
          beforeStatus: 'in_stock',
          afterStatus: 'lent',
          remark: `借出: ${order.lendNo}`,
        });
        await queryRunner.manager.save(StockLogEntity, log);
      }

      order.status = 'LENT';
      await queryRunner.manager.save(LendOrderEntity, order);

      await queryRunner.commitTransaction();
    } catch (error) {
      await queryRunner.rollbackTransaction();
      throw error;
    } finally {
      await queryRunner.release();
    }

    return this.findOne(id);
  }

  async returnItems(id: string, dto: ReturnItemsDto) {
    const order = await this.findOne(id);

    if (!['LENT', 'PARTIALLY_RETURNED'].includes(order.status)) {
      throw new BadRequestException('当前状态不允许归还');
    }

    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      for (const returnItem of dto.items) {
        const orderItem = order.items.find((i) => i.id === returnItem.itemId);
        if (!orderItem) throw new NotFoundException('明细行不存在');

        const returnQty = returnItem.quantity;
        const soldQty = returnItem.soldQuantity || 0;

        if (returnQty + soldQty > orderItem.quantity - orderItem.returnedQuantity - orderItem.soldQuantity) {
          throw new BadRequestException('归还+销售数量超过可处理数量');
        }

        orderItem.returnedQuantity += returnQty;
        orderItem.soldQuantity += soldQty;

        if (returnItem.saleOrderId) {
          orderItem.saleOrderId = returnItem.saleOrderId;
        }

        await queryRunner.manager.save(LendOrderItemEntity, orderItem);

        if (returnQty > 0) {
          await queryRunner.manager.update(MaterialEntity, orderItem.materialId, {
            status: 'in_stock',
          });

          const log = this.stockLogRepo.create({
            materialId: orderItem.materialId,
            action: 'lend_return',
            quantity: returnQty,
            beforeStatus: 'lent',
            afterStatus: 'in_stock',
            remark: `借出归还: ${order.lendNo}`,
          });
          await queryRunner.manager.save(StockLogEntity, log);
        }

        if (soldQty > 0) {
          await queryRunner.manager.update(MaterialEntity, orderItem.materialId, {
            status: 'sold',
          });

          const log = this.stockLogRepo.create({
            materialId: orderItem.materialId,
            action: 'lend_to_sale',
            quantity: -soldQty,
            beforeStatus: 'lent',
            afterStatus: 'sold',
            remark: `借出转销售: ${order.lendNo}`,
          });
          await queryRunner.manager.save(StockLogEntity, log);
        }
      }

      const allReturned = order.items.every(
        (i) => i.returnedQuantity + i.soldQuantity >= i.quantity,
      );
      const anyReturned = order.items.some(
        (i) => i.returnedQuantity + i.soldQuantity > 0,
      );

      if (allReturned) {
        order.status = 'RETURNED';
        order.actualReturnDate = new Date();
      } else if (anyReturned) {
        order.status = 'PARTIALLY_RETURNED';
      }

      order.returnedQuantity = order.items.reduce(
        (sum, i) => sum + i.returnedQuantity + i.soldQuantity,
        0,
      );

      await queryRunner.manager.save(LendOrderEntity, order);
      await queryRunner.commitTransaction();
    } catch (error) {
      await queryRunner.rollbackTransaction();
      throw error;
    } finally {
      await queryRunner.release();
    }

    return this.findOne(id);
  }

  private async findOneOrFail(id: string) {
    const entity = await this.lendRepo.findOne({
      where: { id },
      relations: ['items'],
    });

    if (!entity) {
      throw new NotFoundException('借出单不存在');
    }

    return entity;
  }
}
