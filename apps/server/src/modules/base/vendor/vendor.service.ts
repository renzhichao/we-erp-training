import {
  Injectable,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, Like } from 'typeorm';
import { CreateVendorDto } from './dto/create-vendor.dto';
import { UpdateVendorDto } from './dto/update-vendor.dto';
import { VendorQueryDto } from './dto/vendor-query.dto';
import { VendorEntity } from './entities/vendor.entity';

@Injectable()
export class VendorService {
  constructor(
    @InjectRepository(VendorEntity)
    private readonly vendorRepo: Repository<VendorEntity>,
  ) {}

  async create(dto: CreateVendorDto) {
    const existing = await this.vendorRepo.findOne({
      where: { code: dto.code },
      withDeleted: true,
    });
    if (existing) {
      throw new ConflictException(`客商编码 ${dto.code} 已存在`);
    }

    const entity = this.vendorRepo.create({
      name: dto.name,
      code: dto.code,
      type: dto.type,
      contactPerson: dto.contactPerson,
      phone: dto.phone,
      email: dto.email,
      address: dto.address,
      idCard: dto.idCard,
      bodyData: dto.bodyData,
      level: dto.level ?? 'normal',
      remark: dto.remark,
      status: dto.status ?? 'active',
    });

    return this.vendorRepo.save(entity);
  }

  async findAll(query: VendorQueryDto) {
    const { page = 1, pageSize = 10, keyword, type } = query;
    const where: any[] = [];
    const baseWhere: any = {};

    if (type) {
      baseWhere.type = type;
    }

    if (keyword) {
      where.push(
        { ...baseWhere, name: Like(`%${keyword}%`) },
        { ...baseWhere, code: Like(`%${keyword}%`) },
        { ...baseWhere, contactPerson: Like(`%${keyword}%`) },
        { ...baseWhere, phone: Like(`%${keyword}%`) },
      );
    } else if (Object.keys(baseWhere).length > 0) {
      where.push(baseWhere);
    }

    const [items, total] = await this.vendorRepo.findAndCount({
      where: where.length > 0 ? where : undefined,
      skip: (page - 1) * pageSize,
      take: pageSize,
      order: { createdAt: 'DESC' },
      withDeleted: false,
    });

    return { items, total, page, pageSize };
  }

  async findOne(id: string) {
    const entity = await this.vendorRepo.findOne({
      where: { id },
    });
    if (!entity) {
      throw new NotFoundException('客商不存在');
    }
    return entity;
  }

  async update(id: string, dto: UpdateVendorDto) {
    const entity = await this.findOne(id);

    if (dto.code && dto.code !== entity.code) {
      const existing = await this.vendorRepo.findOne({
        where: { code: dto.code },
        withDeleted: true,
      });
      if (existing) {
        throw new ConflictException(`客商编码 ${dto.code} 已存在`);
      }
    }

    Object.assign(entity, dto);
    return this.vendorRepo.save(entity);
  }

  async remove(id: string) {
    const entity = await this.findOne(id);
    await this.vendorRepo.softRemove(entity);
    return { success: true };
  }
}
