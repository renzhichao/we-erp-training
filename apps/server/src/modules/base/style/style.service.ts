import {
  Injectable,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, Like } from 'typeorm';
import { CreateStyleDto } from './dto/create-style.dto';
import { StyleQueryDto } from './dto/style-query.dto';
import { UpdateStyleDto } from './dto/update-style.dto';
import { StyleEntity } from './entities/style.entity';

@Injectable()
export class StyleService {
  constructor(
    @InjectRepository(StyleEntity)
    private readonly styleRepo: Repository<StyleEntity>,
  ) {}

  private async generateCode(): Promise<string> {
    const last = await this.styleRepo.findOne({
      order: { createdAt: 'DESC' },
      withDeleted: true,
    });

    let seq = 1;
    if (last) {
      const match = last.code.match(/STL-(\d+)/);
      if (match) {
        seq = parseInt(match[1], 10) + 1;
      }
    }

    return `STL-${String(seq).padStart(6, '0')}`;
  }

  async create(dto: CreateStyleDto) {
    if (dto.code) {
      const existing = await this.styleRepo.findOne({
        where: { code: dto.code },
      });
      if (existing) {
        throw new ConflictException(`款式编码 ${dto.code} 已存在`);
      }
    }

    const entity = this.styleRepo.create({
      name: dto.name,
      code: dto.code ?? (await this.generateCode()),
      categoryId: dto.categoryId,
      description: dto.description,
      attributes: dto.attributes,
      status: dto.status ?? 'active',
    });

    return this.styleRepo.save(entity);
  }

  async findAll(query: StyleQueryDto) {
    const { page = 1, pageSize = 10, keyword, categoryId } = query;
    const where = [];

    if (keyword && categoryId) {
      where.push(
        { name: Like(`%${keyword}%`), categoryId },
        { code: Like(`%${keyword}%`), categoryId },
      );
    } else if (keyword) {
      where.push(
        { name: Like(`%${keyword}%`) },
        { code: Like(`%${keyword}%`) },
      );
    } else if (categoryId) {
      where.push({ categoryId });
    }

    const [items, total] = await this.styleRepo.findAndCount({
      where: where.length > 0 ? where : undefined,
      skip: (page - 1) * pageSize,
      take: pageSize,
      order: { createdAt: 'DESC' },
      withDeleted: false,
    });

    return { items, total, page, pageSize };
  }

  async findOne(id: string) {
    const entity = await this.styleRepo.findOne({
      where: { id },
    });
    if (!entity) {
      throw new NotFoundException('款式不存在');
    }
    return entity;
  }

  async update(id: string, dto: UpdateStyleDto) {
    const entity = await this.findOne(id);

    if (dto.code && dto.code !== entity.code) {
      const existing = await this.styleRepo.findOne({
        where: { code: dto.code },
      });
      if (existing) {
        throw new ConflictException(`款式编码 ${dto.code} 已存在`);
      }
    }

    Object.assign(entity, dto);
    return this.styleRepo.save(entity);
  }

  async remove(id: string) {
    const entity = await this.findOne(id);
    await this.styleRepo.softRemove(entity);
    return { success: true };
  }
}
