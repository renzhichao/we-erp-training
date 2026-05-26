import {
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, Like } from 'typeorm';
import { StyleEntity } from '../style/entities/style.entity';
import { CategoryQueryDto } from './dto/category-query.dto';
import { CreateCategoryDto } from './dto/create-category.dto';
import { UpdateCategoryDto } from './dto/update-category.dto';
import { CategoryEntity } from './entities/category.entity';

@Injectable()
export class CategoryService {
  constructor(
    @InjectRepository(CategoryEntity)
    private readonly categoryRepo: Repository<CategoryEntity>,
    @InjectRepository(StyleEntity)
    private readonly styleRepo: Repository<StyleEntity>,
  ) {}

  async create(dto: CreateCategoryDto) {
    const existing = await this.categoryRepo.findOne({
      where: { code: dto.code },
    });
    if (existing) {
      throw new ConflictException(`分类编码 ${dto.code} 已存在`);
    }

    if (dto.parentId) {
      const parent = await this.categoryRepo.findOne({
        where: { id: dto.parentId },
      });
      if (!parent) {
        throw new NotFoundException('父分类不存在');
      }
    }

    const entity = this.categoryRepo.create({
      name: dto.name,
      code: dto.code,
      parentId: dto.parentId,
      level: dto.parentId ? 2 : dto.level ?? 1,
      sortOrder: dto.sortOrder ?? 0,
      status: dto.status ?? 'active',
    });

    return this.categoryRepo.save(entity);
  }

  async findAll(query: CategoryQueryDto) {
    const { page = 1, pageSize = 10, keyword } = query;
    const where = [];

    if (keyword) {
      where.push(
        { name: Like(`%${keyword}%`) },
        { code: Like(`%${keyword}%`) },
      );
    }

    const [items, total] = await this.categoryRepo.findAndCount({
      where: where.length > 0 ? where : undefined,
      skip: (page - 1) * pageSize,
      take: pageSize,
      order: { sortOrder: 'ASC', createdAt: 'DESC' },
      withDeleted: false,
    });

    return { items, total, page, pageSize };
  }

  async findOne(id: string) {
    const entity = await this.categoryRepo.findOne({
      where: { id },
    });
    if (!entity) {
      throw new NotFoundException('分类不存在');
    }
    return entity;
  }

  async getTree() {
    const categories = await this.categoryRepo.find({
      where: { status: 'active' },
      order: { sortOrder: 'ASC', name: 'ASC' },
      withDeleted: false,
    });

    const map = new Map<string, CategoryEntity & { children: CategoryEntity[] }>();
    const roots: (CategoryEntity & { children: CategoryEntity[] })[] = [];

    for (const cat of categories) {
      map.set(cat.id, { ...cat, children: [] });
    }

    for (const cat of categories) {
      const node = map.get(cat.id)!;
      if (cat.parentId && map.has(cat.parentId)) {
        map.get(cat.parentId)!.children.push(node);
      } else if (!cat.parentId) {
        roots.push(node);
      }
    }

    return roots;
  }

  async update(id: string, dto: UpdateCategoryDto) {
    const entity = await this.findOne(id);

    if (dto.code && dto.code !== entity.code) {
      const existing = await this.categoryRepo.findOne({
        where: { code: dto.code },
      });
      if (existing) {
        throw new ConflictException(`分类编码 ${dto.code} 已存在`);
      }
    }

    if (dto.parentId) {
      if (dto.parentId === id) {
        throw new BadRequestException('父分类不能是自己');
      }
      const parent = await this.categoryRepo.findOne({
        where: { id: dto.parentId },
      });
      if (!parent) {
        throw new NotFoundException('父分类不存在');
      }
    }

    Object.assign(entity, dto);
    return this.categoryRepo.save(entity);
  }

  async remove(id: string) {
    const entity = await this.findOne(id);

    const childCount = await this.categoryRepo.count({
      where: { parentId: id },
    });
    if (childCount > 0) {
      throw new BadRequestException('该分类下有子分类，无法删除');
    }

    const styleCount = await this.styleRepo.count({
      where: { categoryId: id },
    });
    if (styleCount > 0) {
      throw new BadRequestException(`该分类被 ${styleCount} 个款式引用，无法删除`);
    }

    await this.categoryRepo.softRemove(entity);
    return { success: true };
  }
}
