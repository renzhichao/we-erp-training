import {
  Injectable,
  Logger,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { InjectRepository, InjectDataSource } from '@nestjs/typeorm';
import { Repository, DataSource, Like } from 'typeorm';
import { OrderNoGenerator } from '../../../common/services/order-no-generator';
import { MaterialEntity, StockLogEntity } from '../../inventory/material/entities/material.entity';
import { ModifyOrderEntity } from './entities/modify-order.entity';
import { CreateModifyOrderDto } from './dto/create-modify-order.dto';
import { UpdateModifyOrderDto } from './dto/update-modify-order.dto';
import { ModifyOrderQueryDto } from './dto/modify-order-query.dto';
import { CompleteModifyDto } from './dto/complete-modify.dto';

@Injectable()
export class ModifyOrderService {
  private readonly logger = new Logger(ModifyOrderService.name);

  constructor(
    @InjectRepository(ModifyOrderEntity)
    private readonly modifyRepo: Repository<ModifyOrderEntity>,
    @InjectRepository(MaterialEntity)
    private readonly materialRepo: Repository<MaterialEntity>,
    @InjectRepository(StockLogEntity)
    private readonly stockLogRepo: Repository<StockLogEntity>,
    @InjectDataSource()
    private readonly dataSource: DataSource,
    private readonly orderNoGenerator: OrderNoGenerator,
  ) {}

  async create(dto: CreateModifyOrderDto) {
    const original = await this.materialRepo.findOneBy({ id: dto.originalMaterialId });
    if (!original) {
      throw new NotFoundException('原饰品不存在');
    }
    if (original.status !== 'in_stock') {
      throw new BadRequestException('原饰品状态非在库');
    }

    const modifyNo = await this.orderNoGenerator.generate(
      'GK', 'yyyyMMdd', 4, 'modify_orders', 'modify_no',
    );

    const entity = this.modifyRepo.create({
      originalMaterialId: dto.originalMaterialId,
      modifyNo,
      cost: dto.cost,
      notes: dto.notes,
      status: 'DRAFT',
    });

    return this.modifyRepo.save(entity);
  }

  async findAll(query: ModifyOrderQueryDto) {
    const { page = 1, pageSize = 10, keyword, status } = query;
    const where: any = {};

    if (status) {
      where.status = status;
    }

    if (keyword) {
      const [items, total] = await this.modifyRepo.findAndCount({
        where: [
          { ...where, modifyNo: Like(`%${keyword}%`) },
        ],
        skip: (page - 1) * pageSize,
        take: pageSize,
        order: { createdAt: 'DESC' },
      });

      return { items, total, page, pageSize };
    }

    const [items, total] = await this.modifyRepo.findAndCount({
      where: Object.keys(where).length > 0 ? where : undefined,
      skip: (page - 1) * pageSize,
      take: pageSize,
      order: { createdAt: 'DESC' },
    });

    return { items, total, page, pageSize };
  }

  async findOne(id: string) {
    const entity = await this.modifyRepo.findOne({
      where: { id },
    });

    if (!entity) {
      throw new NotFoundException('改款单不存在');
    }

    return entity;
  }

  async update(id: string, dto: UpdateModifyOrderDto) {
    const entity = await this.findOne(id);

    if (entity.status !== 'DRAFT') {
      throw new BadRequestException('仅草稿状态的改款单可修改');
    }

    if (dto.cost !== undefined) entity.cost = dto.cost;
    if (dto.notes !== undefined) entity.notes = dto.notes;

    return this.modifyRepo.save(entity);
  }

  async remove(id: string) {
    const entity = await this.findOne(id);

    if (entity.status !== 'DRAFT') {
      throw new BadRequestException('仅草稿状态的改款单可删除');
    }

    await this.modifyRepo.softRemove(entity);
    return { success: true };
  }

  async startModify(id: string) {
    const entity = await this.findOne(id);

    if (entity.status !== 'DRAFT') {
      throw new BadRequestException('只有草稿状态的改款单可以开始改款');
    }

    const original = await this.materialRepo.findOneBy({ id: entity.originalMaterialId });
    if (!original) {
      throw new NotFoundException('原饰品不存在');
    }
    if (original.status !== 'in_stock') {
      throw new BadRequestException('原饰品状态非在库');
    }

    await this.materialRepo.update(entity.originalMaterialId, { status: 'modifying' });

    entity.status = 'PROCESSING';
    const saved = await this.modifyRepo.save(entity);

    this.logger.log(`Modify started: ${entity.modifyNo}`);

    return saved;
  }

  async completeModify(id: string, dto: CompleteModifyDto) {
    const entity = await this.findOne(id);

    if (entity.status !== 'PROCESSING') {
      throw new BadRequestException('只有进行中的改款可以完成');
    }

    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      const original = await queryRunner.manager.findOne(MaterialEntity, {
        where: { id: entity.originalMaterialId },
      });

      if (!original) {
        throw new NotFoundException('原饰品不存在');
      }

      const newMaterial = this.materialRepo.create({
        bigCateId: original.bigCateId,
        smallCateId: original.smallCateId,
        styleId: dto.newStyleId || original.styleId,
        warehouseId: original.warehouseId,
        status: 'in_stock',
        barcode: `MOD-${entity.modifyNo}`,
        name: dto.newName || original.name,
        material: original.material,
        weight: original.weight,
        goldWeight: original.goldWeight,
        stoneWeight: original.stoneWeight,
        costPrice: original.costPrice,
        salePrice: original.salePrice,
        tagPrice: original.tagPrice,
        certNo: original.certNo,
        location: original.location,
        imageUrl: original.imageUrl,
        attributes: original.attributes,
        supplierId: original.supplierId,
      });

      const savedNew = await queryRunner.manager.save(MaterialEntity, newMaterial);

      const stockLogOut = this.stockLogRepo.create({
        materialId: entity.originalMaterialId,
        action: 'modify_out',
        quantity: -1,
        beforeStatus: 'modifying',
        afterStatus: 'modifying',
        remark: `改款出库: ${entity.modifyNo}`,
      });
      await queryRunner.manager.save(StockLogEntity, stockLogOut);

      const stockLogIn = this.stockLogRepo.create({
        materialId: savedNew.id,
        action: 'modify_in',
        quantity: 1,
        beforeStatus: 'in_stock',
        afterStatus: 'in_stock',
        remark: `改款入库: ${entity.modifyNo}`,
      });
      await queryRunner.manager.save(StockLogEntity, stockLogIn);

      entity.newMaterialId = savedNew.id;
      entity.status = 'COMPLETED';
      if (dto.cost !== undefined) entity.cost = dto.cost;
      await queryRunner.manager.save(ModifyOrderEntity, entity);

      await queryRunner.commitTransaction();

      this.logger.log(`Modify completed: ${entity.modifyNo} -> new material ${savedNew.id}`);

      return this.findOne(id);
    } catch (err) {
      await queryRunner.rollbackTransaction();
      throw err;
    } finally {
      await queryRunner.release();
    }
  }

}
