import {
  Injectable,
  NotFoundException,
  ConflictException,
  Inject,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import Redis from 'ioredis';
import { Repository, Like } from 'typeorm';
import { REDIS_CLIENT } from '../../../common/redis/redis.module';
import { ConfigQueryDto } from './dto/config-query.dto';
import { CreateConfigDto } from './dto/create-config.dto';
import { UpdateConfigDto } from './dto/update-config.dto';
import { ConfigEntity } from './entities/config.entity';

@Injectable()
export class ConfigService {
  constructor(
    @InjectRepository(ConfigEntity)
    private readonly configRepo: Repository<ConfigEntity>,
    @Inject(REDIS_CLIENT)
    private readonly redis: Redis,
  ) {}

  private cacheKey(key: string): string {
    return `config:${key}`;
  }

  async create(dto: CreateConfigDto) {
    const existing = await this.configRepo.findOne({
      where: { key: dto.key },
    });
    if (existing) {
      throw new ConflictException(`配置键 ${dto.key} 已存在`);
    }

    const entity = this.configRepo.create({
      key: dto.key,
      value: dto.value,
      groupName: dto.groupName,
      label: dto.label,
      type: dto.type ?? 'string',
      options: dto.options,
      sortOrder: dto.sortOrder ?? 0,
      remark: dto.remark,
      status: dto.status ?? 'active',
    });

    const saved = await this.configRepo.save(entity);
    return saved;
  }

  async findAll(query: ConfigQueryDto) {
    const { page = 1, pageSize = 10, keyword, groupName } = query;
    const where: any[] = [];
    const baseWhere: any = {};

    if (groupName) {
      baseWhere.groupName = groupName;
    }

    if (keyword) {
      where.push(
        { ...baseWhere, key: Like(`%${keyword}%`) },
        { ...baseWhere, label: Like(`%${keyword}%`) },
      );
    } else if (Object.keys(baseWhere).length > 0) {
      where.push(baseWhere);
    }

    const [items, total] = await this.configRepo.findAndCount({
      where: where.length > 0 ? where : undefined,
      skip: (page - 1) * pageSize,
      take: pageSize,
      order: { sortOrder: 'ASC', createdAt: 'DESC' },
    });

    return { items, total, page, pageSize };
  }

  async findByGroup(groupName: string) {
    return this.configRepo.find({
      where: { groupName, status: 'active' },
      order: { sortOrder: 'ASC' },
    });
  }

  async findOne(id: string) {
    const entity = await this.configRepo.findOne({
      where: { id },
    });
    if (!entity) {
      throw new NotFoundException('配置不存在');
    }
    return entity;
  }

  async findByKey(key: string) {
    const cacheKey = this.cacheKey(key);

    const cached = await this.redis.get(cacheKey);
    if (cached) {
      return JSON.parse(cached);
    }

    const entity = await this.configRepo.findOne({
      where: { key, status: 'active' },
    });
    if (!entity) {
      throw new NotFoundException(`配置 ${key} 不存在`);
    }

    await this.redis.setex(cacheKey, 1800, JSON.stringify(entity));
    return entity;
  }

  async update(id: string, dto: UpdateConfigDto) {
    const entity = await this.findOne(id);

    if (dto.key && dto.key !== entity.key) {
      const existing = await this.configRepo.findOne({
        where: { key: dto.key },
      });
      if (existing) {
        throw new ConflictException(`配置键 ${dto.key} 已存在`);
      }
    }

    Object.assign(entity, dto);

    const saved = await this.configRepo.save(entity);

    await this.redis.del(this.cacheKey(entity.key));

    return saved;
  }

  async remove(id: string) {
    const entity = await this.findOne(id);

    await this.redis.del(this.cacheKey(entity.key));

    await this.configRepo.remove(entity);
    return { success: true };
  }
}
