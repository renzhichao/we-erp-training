import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource, Brackets, In, LessThan } from 'typeorm';
import { BatchPriceAdjustDto } from './dto/batch-price-adjust.dto';
import { BatchStatusChangeDto } from './dto/batch-status-change.dto';
import { BatchTransferDto } from './dto/batch-transfer.dto';
import { MaterialQueryDto } from './dto/material-query.dto';
import { MaterialEntity, StockLogEntity } from './entities/material.entity';

const LOW_STOCK_THRESHOLD = 5;
const OVERDUE_LENT_DAYS = 30;
const LONG_IN_STOCK_DAYS = 365;

@Injectable()
export class MaterialService {
  constructor(
    @InjectRepository(MaterialEntity)
    private readonly materialRepo: Repository<MaterialEntity>,
    @InjectRepository(StockLogEntity)
    private readonly stockLogRepo: Repository<StockLogEntity>,
    private readonly dataSource: DataSource,
  ) {}

  async findAll(dto: MaterialQueryDto) {
    const {
      page = 1,
      pageSize = 10,
      keyword,
      bigCateId,
      smallCateId,
      warehouseId,
      status,
      minPrice,
      maxPrice,
      startDate,
      endDate,
      sortBy = 'createdAt',
      sortOrder = 'DESC',
    } = dto;

    const qb = this.materialRepo.createQueryBuilder('m')
      .leftJoinAndSelect('m.bigCate', 'bigCate')
      .leftJoinAndSelect('m.smallCate', 'smallCate')
      .leftJoinAndSelect('m.warehouse', 'warehouse')
      .leftJoinAndSelect('m.style', 'style');

    if (bigCateId) {
      qb.andWhere('m.bigCateId = :bigCateId', { bigCateId });
    }
    if (smallCateId) {
      qb.andWhere('m.smallCateId = :smallCateId', { smallCateId });
    }
    if (warehouseId) {
      qb.andWhere('m.warehouseId = :warehouseId', { warehouseId });
    }
    if (status) {
      qb.andWhere('m.status = :status', { status });
    }
    if (minPrice !== undefined) {
      qb.andWhere('m.costPrice >= :minPrice', { minPrice });
    }
    if (maxPrice !== undefined) {
      qb.andWhere('m.costPrice <= :maxPrice', { maxPrice });
    }
    if (startDate) {
      qb.andWhere('m.createdAt >= :startDate', { startDate });
    }
    if (endDate) {
      qb.andWhere('m.createdAt <= :endDate', { endDate });
    }
    if (keyword) {
      qb.andWhere(
        new Brackets((sub) => {
          sub.where('m.barcode = :exactKeyword', { exactKeyword: keyword })
             .orWhere('m.name ILIKE :fuzzyKeyword', { fuzzyKeyword: `%${keyword}%` })
             .orWhere('m.materialCode ILIKE :codeKeyword', { codeKeyword: `%${keyword}%` });
        }),
      );
    }

    const orderKey = sortBy === 'costPrice'
      ? 'm.costPrice'
      : sortBy === 'name'
        ? 'm.name'
        : 'm.createdAt';

    qb.orderBy(orderKey, sortOrder)
      .skip((page - 1) * pageSize)
      .take(pageSize);

    const [items, total] = await qb.getManyAndCount();

    return { items, total, page, pageSize };
  }

  async search(keyword: string) {
    if (!keyword || keyword.trim().length === 0) {
      return [];
    }

    const trimmed = keyword.trim();

    const barcodeMatch = await this.materialRepo.find({
      where: { barcode: trimmed },
      relations: ['bigCate', 'smallCate', 'warehouse'],
      take: 20,
    });

    if (barcodeMatch.length > 0) {
      return barcodeMatch;
    }

    return this.materialRepo.find({
      where: [
        { name: In([trimmed]) },
      ],
      relations: ['bigCate', 'smallCate', 'warehouse'],
      take: 20,
    });
  }

  async findOne(id: string) {
    const entity = await this.materialRepo.findOne({
      where: { id },
      relations: ['bigCate', 'smallCate', 'warehouse', 'style', 'stockLogs'],
      order: { stockLogs: { createdAt: 'DESC' } },
    });

    if (!entity) {
      throw new NotFoundException('饰品不存在');
    }

    return entity;
  }

  async batchPriceAdjust(dto: BatchPriceAdjustDto) {
    const { ids, costPrice, remark } = dto;

    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      const materials = await queryRunner.manager.find(MaterialEntity, {
        where: { id: In(ids) },
      });

      for (const material of materials) {
        const oldPrice = material.costPrice;
        material.costPrice = costPrice;

        await queryRunner.manager.save(material);

        const log = this.stockLogRepo.create({
          materialId: material.id,
          action: 'price_adjust',
          priceBefore: oldPrice ?? undefined,
          priceAfter: costPrice,
          remark: remark,
        } as any);
        await queryRunner.manager.save(log);
      }

      await queryRunner.commitTransaction();
      return { success: true, count: materials.length };
    } catch (err) {
      await queryRunner.rollbackTransaction();
      throw err;
    } finally {
      await queryRunner.release();
    }
  }

  async batchTransfer(dto: BatchTransferDto) {
    const { ids, warehouseId, remark } = dto;

    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      const materials = await queryRunner.manager.find(MaterialEntity, {
        where: { id: In(ids) },
      });

      for (const material of materials) {
        const oldWarehouse = material.warehouseId;
        material.warehouseId = warehouseId;

        await queryRunner.manager.save(material);

        const log = this.stockLogRepo.create({
          materialId: material.id,
          action: 'transfer',
          warehouseBefore: oldWarehouse,
          warehouseAfter: warehouseId,
          remark: remark,
        } as any);
        await queryRunner.manager.save(log);
      }

      await queryRunner.commitTransaction();
      return { success: true, count: materials.length };
    } catch (err) {
      await queryRunner.rollbackTransaction();
      throw err;
    } finally {
      await queryRunner.release();
    }
  }

  async batchStatusChange(dto: BatchStatusChangeDto) {
    const { ids, status, remark } = dto;

    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      const materials = await queryRunner.manager.find(MaterialEntity, {
        where: { id: In(ids) },
      });

      for (const material of materials) {
        const oldStatus = material.status;
        material.status = status;

        await queryRunner.manager.save(material);

        const log = this.stockLogRepo.create({
          materialId: material.id,
          action: 'status_change',
          beforeStatus: oldStatus,
          afterStatus: status,
          remark: remark,
        } as any);
        await queryRunner.manager.save(log);
      }

      await queryRunner.commitTransaction();
      return { success: true, count: materials.length };
    } catch (err) {
      await queryRunner.rollbackTransaction();
      throw err;
    } finally {
      await queryRunner.release();
    }
  }

  async categorySummary() {
    const result = await this.materialRepo
      .createQueryBuilder('m')
      .select('m.bigCateId', 'bigCateId')
      .addSelect('COUNT(m.id)', 'count')
      .addSelect('COALESCE(SUM(m.costPrice), 0)', 'totalCost')
      .where('m.deletedAt IS NULL')
      .groupBy('m.bigCateId')
      .getRawMany();

    return result;
  }

  async warehouseSummary() {
    const result = await this.materialRepo
      .createQueryBuilder('m')
      .select('m.warehouseId', 'warehouseId')
      .addSelect('COUNT(m.id)', 'count')
      .addSelect('COALESCE(SUM(m.costPrice), 0)', 'totalCost')
      .where('m.deletedAt IS NULL')
      .groupBy('m.warehouseId')
      .getRawMany();

    return result;
  }

  async alerts() {
    const now = new Date();

    const lowStock = await this.materialRepo.find({
      where: {
        status: 'in_stock',
        quantity: LessThan(LOW_STOCK_THRESHOLD),
      },
      relations: ['warehouse'],
      take: 50,
    });

    const overdueDate = new Date(now.getTime() - OVERDUE_LENT_DAYS * 24 * 60 * 60 * 1000);
    const overdueLent = await this.materialRepo.find({
      where: {
        status: 'lent',
        updatedAt: LessThan(overdueDate),
      },
      relations: ['warehouse'],
      take: 50,
    });

    const longStockDate = new Date(now.getTime() - LONG_IN_STOCK_DAYS * 24 * 60 * 60 * 1000);
    const longInStock = await this.materialRepo.find({
      where: {
        status: 'in_stock',
        createdAt: LessThan(longStockDate),
      },
      relations: ['warehouse'],
      take: 50,
    });

    return {
      lowStock: lowStock.map((m) => ({
        id: m.id,
        materialCode: m.materialCode,
        name: m.name,
        quantity: m.quantity,
        warehouse: m.warehouse?.name,
      })),
      overdueLent: overdueLent.map((m) => ({
        id: m.id,
        materialCode: m.materialCode,
        name: m.name,
        lentDays: Math.floor(
          (now.getTime() - m.updatedAt.getTime()) / (24 * 60 * 60 * 1000),
        ),
        warehouse: m.warehouse?.name,
      })),
      longInStock: longInStock.map((m) => ({
        id: m.id,
        materialCode: m.materialCode,
        name: m.name,
        inStockDays: Math.floor(
          (now.getTime() - m.createdAt.getTime()) / (24 * 60 * 60 * 1000),
        ),
        warehouse: m.warehouse?.name,
      })),
    };
  }

  async trace(materialId: string) {
    const material = await this.materialRepo.findOne({
      where: { id: materialId },
    });

    if (!material) {
      throw new NotFoundException('饰品不存在');
    }

    const logs = await this.stockLogRepo.find({
      where: { materialId },
      order: { createdAt: 'DESC' },
      take: 200,
    });

    return logs;
  }
}
