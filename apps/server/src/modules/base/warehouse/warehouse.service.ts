import {
  Injectable,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, Like } from 'typeorm';
import { CreateWarehouseDto } from './dto/create-warehouse.dto';
import { UpdateWarehouseDto } from './dto/update-warehouse.dto';
import { WarehouseQueryDto } from './dto/warehouse-query.dto';
import { WarehouseEntity } from './entities/warehouse.entity';

@Injectable()
export class WarehouseService {
  constructor(
    @InjectRepository(WarehouseEntity)
    private readonly warehouseRepo: Repository<WarehouseEntity>,
  ) {}

  async create(dto: CreateWarehouseDto) {
    const existing = await this.warehouseRepo.findOne({
      where: { code: dto.code },
      withDeleted: true,
    });
    if (existing) {
      throw new ConflictException(`仓库编码 ${dto.code} 已存在`);
    }

    const entity = this.warehouseRepo.create({
      name: dto.name,
      code: dto.code,
      address: dto.address,
      manager: dto.manager,
      phone: dto.phone,
      status: dto.status ?? 'active',
    });

    return this.warehouseRepo.save(entity);
  }

  async findAll(query: WarehouseQueryDto) {
    const { page = 1, pageSize = 10, keyword } = query;
    const where: any[] = [];

    if (keyword) {
      where.push(
        { name: Like(`%${keyword}%`) },
        { code: Like(`%${keyword}%`) },
        { manager: Like(`%${keyword}%`) },
      );
    }

    const [items, total] = await this.warehouseRepo.findAndCount({
      where: where.length > 0 ? where : undefined,
      skip: (page - 1) * pageSize,
      take: pageSize,
      order: { createdAt: 'DESC' },
      withDeleted: false,
    });

    return { items, total, page, pageSize };
  }

  async findOne(id: string) {
    const entity = await this.warehouseRepo.findOne({
      where: { id },
    });
    if (!entity) {
      throw new NotFoundException('仓库不存在');
    }
    return entity;
  }

  async update(id: string, dto: UpdateWarehouseDto) {
    const entity = await this.findOne(id);

    if (dto.code && dto.code !== entity.code) {
      const existing = await this.warehouseRepo.findOne({
        where: { code: dto.code },
        withDeleted: true,
      });
      if (existing) {
        throw new ConflictException(`仓库编码 ${dto.code} 已存在`);
      }
    }

    Object.assign(entity, dto);
    return this.warehouseRepo.save(entity);
  }

  async remove(id: string) {
    const entity = await this.findOne(id);
    await this.warehouseRepo.softRemove(entity);
    return { success: true };
  }
}
