import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, Not, DataSource } from 'typeorm';
import { StockCheckEntity } from './entities/stock-check.entity';
import { StockCheckItemEntity } from './entities/stock-check-item.entity';
import { MaterialEntity, StockLogEntity } from '../material/entities/material.entity';
import { OrderNoGenerator } from '../../../common/services/order-no-generator';
import { CreateStockCheckDto } from './dto/create-stock-check.dto';
import { UpdateStockCheckDto } from './dto/update-stock-check.dto';
import { StockCheckQueryDto } from './dto/stock-check-query.dto';
import { ScanItemDto } from './dto/scan-item.dto';

@Injectable()
export class StockCheckService {
  constructor(
    @InjectRepository(StockCheckEntity)
    private readonly checkRepo: Repository<StockCheckEntity>,
    @InjectRepository(StockCheckItemEntity)
    private readonly checkItemRepo: Repository<StockCheckItemEntity>,
    @InjectRepository(MaterialEntity)
    private readonly materialRepo: Repository<MaterialEntity>,
    private readonly orderNoGenerator: OrderNoGenerator,
    private readonly dataSource: DataSource,
  ) {}

  async create(dto: CreateStockCheckDto): Promise<StockCheckEntity> {
    const activeCheck = await this.checkRepo.findOne({
      where: { warehouseId: dto.warehouseId, status: Not('COMPLETED') },
      withDeleted: true,
    });
    if (activeCheck) {
      throw new BadRequestException('该仓库已有进行中的盘点单');
    }

    const checkNo = await this.orderNoGenerator.generate('PD', 'yyyyMMdd', 4, 'stock_checks', 'check_no');

    const materials = await this.materialRepo.find({
      where: { warehouseId: dto.warehouseId, status: 'in_stock' },
    });

    const entity = this.checkRepo.create({
      checkNo,
      warehouseId: dto.warehouseId,
      status: 'DRAFT',
      totalItems: materials.length,
      notes: dto.notes,
    });

    entity.items = materials.map((m) =>
      this.checkItemRepo.create({
        materialId: m.id,
        systemQuantity: 1,
        actualQuantity: 0,
        difference: 0,
        status: 'PENDING',
      }),
    );

    return this.checkRepo.save(entity);
  }

  async findAll(query: StockCheckQueryDto) {
    const qb = this.checkRepo
      .createQueryBuilder('sc')
      .leftJoinAndSelect('sc.warehouse', 'warehouse')
      .where('sc.deletedAt IS NULL');

    if (query.status) {
      qb.andWhere('sc.status = :status', { status: query.status });
    }
    if (query.warehouseId) {
      qb.andWhere('sc.warehouseId = :warehouseId', { warehouseId: query.warehouseId });
    }

    const total = await qb.getCount();
    const items = await qb
      .orderBy('sc.createdAt', 'DESC')
      .skip((query.page! - 1) * query.pageSize!)
      .take(query.pageSize!)
      .getMany();

    return { items, total, page: query.page, pageSize: query.pageSize };
  }

  async findOne(id: string): Promise<StockCheckEntity> {
    const entity = await this.checkRepo.findOne({
      where: { id },
      relations: ['warehouse', 'items', 'items.material'],
    });
    if (!entity) {
      throw new NotFoundException('盘点单不存在');
    }
    return entity;
  }

  async update(id: string, dto: UpdateStockCheckDto): Promise<StockCheckEntity> {
    const entity = await this.findOne(id);
    if (entity.status !== 'DRAFT') {
      throw new BadRequestException('只能编辑草稿状态的盘点单');
    }
    if (dto.notes !== undefined) {
      entity.notes = dto.notes;
    }
    return this.checkRepo.save(entity);
  }

  async remove(id: string): Promise<void> {
    const entity = await this.findOne(id);
    if (!['DRAFT', 'COMPLETED'].includes(entity.status)) {
      throw new BadRequestException('只能删除草稿或已完成的盘点单');
    }
    await this.checkRepo.softRemove(entity);
  }

  async startCounting(id: string): Promise<StockCheckEntity> {
    const check = await this.findOne(id);
    if (check.status !== 'DRAFT') {
      throw new BadRequestException('只能开始草稿状态的盘点');
    }
    check.status = 'COUNTING';
    check.startedAt = new Date();
    return this.checkRepo.save(check);
  }

  async scanItem(id: string, dto: ScanItemDto): Promise<StockCheckEntity> {
    const check = await this.findOne(id);
    if (check.status !== 'COUNTING') {
      throw new BadRequestException('只能在盘点中进行扫码录入');
    }

    const material = await this.materialRepo.findOne({ where: { barcode: dto.barcode } });
    if (!material) {
      throw new NotFoundException('未找到该条码的饰品');
    }

    const item = await this.checkItemRepo.findOne({
      where: { stockCheckId: id, materialId: material.id },
    });
    if (!item) {
      throw new NotFoundException('该饰品不在盘点范围内');
    }

    item.actualQuantity = dto.actualQuantity;
    item.difference = dto.actualQuantity - item.systemQuantity;
    item.status =
      dto.actualQuantity === item.systemQuantity
        ? 'MATCH'
        : dto.actualQuantity > item.systemQuantity
          ? 'EXCESS'
          : 'SHORTAGE';
    await this.checkItemRepo.save(item);

    check.checkedItems = await this.checkItemRepo.count({
      where: { stockCheckId: id, status: Not('PENDING') },
    });
    check.matchCount = await this.checkItemRepo.count({
      where: { stockCheckId: id, status: 'MATCH' },
    });
    check.excessCount = await this.checkItemRepo.count({
      where: { stockCheckId: id, status: 'EXCESS' },
    });
    check.shortageCount = await this.checkItemRepo.count({
      where: { stockCheckId: id, status: 'SHORTAGE' },
    });

    return this.checkRepo.save(check);
  }

  async compare(id: string): Promise<StockCheckEntity> {
    const check = await this.findOne(id);
    if (check.status !== 'COUNTING') {
      throw new BadRequestException('只能在盘点完成后进行差异对比');
    }
    check.status = 'COMPARING';
    return this.checkRepo.save(check);
  }

  async complete(id: string): Promise<StockCheckEntity> {
    const check = await this.findOne(id);
    if (check.status !== 'COMPARING') {
      throw new BadRequestException('只能在差异对比完成后完成盘点');
    }

    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      const items = await this.checkItemRepo.find({ where: { stockCheckId: id } });

      for (const item of items) {
        if (item.difference !== 0) {
          const material = await queryRunner.manager.findOne(MaterialEntity, {
            where: { id: item.materialId },
          });

          if (material) {
            const oldQuantity = material.quantity;
            material.quantity = Math.max(0, material.quantity + item.difference);
            await queryRunner.manager.save(material);

            await queryRunner.manager.save(StockLogEntity, {
              materialId: item.materialId,
              action: 'stock_adjust',
              quantity: item.difference,
              quantityBefore: oldQuantity,
              quantityAfter: material.quantity,
              remark: `盘点调整: 系统${item.systemQuantity} → 实际${item.actualQuantity}`,
            });
          }
        }
      }

      check.status = 'COMPLETED';
      check.completedAt = new Date();
      await queryRunner.manager.save(check);

      await queryRunner.commitTransaction();
    } catch (err) {
      await queryRunner.rollbackTransaction();
      throw err;
    } finally {
      await queryRunner.release();
    }

    return this.findOne(id);
  }
}
