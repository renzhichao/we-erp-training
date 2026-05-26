import {
  Injectable,
  BadRequestException,
  Inject,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import Redis from 'ioredis';
import { Repository, Like, In } from 'typeorm';
import { REDIS_CLIENT } from '../../../common/redis/redis.module';
import { PermissionEntity } from '../entities/permission.entity';
import { RoleEntity } from '../entities/role.entity';
import { UserEntity } from '../entities/user.entity';
import { AssignPermissionsDto } from './dto/assign-permissions.dto';
import { CreateRoleDto } from './dto/create-role.dto';
import { RoleQueryDto } from './dto/role-query.dto';
import { UpdateRoleDto } from './dto/update-role.dto';

@Injectable()
export class RoleService {
  constructor(
    @InjectRepository(RoleEntity)
    private readonly roleRepo: Repository<RoleEntity>,
    @InjectRepository(PermissionEntity)
    private readonly permissionRepo: Repository<PermissionEntity>,
    @InjectRepository(UserEntity)
    private readonly userRepo: Repository<UserEntity>,
    @Inject(REDIS_CLIENT)
    private readonly redis: Redis,
  ) {}

  async create(dto: CreateRoleDto) {
    const existing = await this.roleRepo.findOne({
      where: { code: dto.code },
    });
    if (existing) {
      throw new ConflictException(`角色编码 ${dto.code} 已存在`);
    }

    const role = this.roleRepo.create({
      name: dto.name,
      code: dto.code,
      description: dto.description,
      status: dto.status ?? 'active',
    });

    if (dto.permissionIds?.length) {
      const permissions = await this.permissionRepo.find({
        where: { id: In(dto.permissionIds) },
      });
      role.permissions = permissions;
    }

    return this.roleRepo.save(role);
  }

  async findAll(query: RoleQueryDto) {
    const { page = 1, pageSize = 10, keyword } = query;
    const where = [];

    if (keyword) {
      where.push(
        { name: Like(`%${keyword}%`) },
        { code: Like(`%${keyword}%`) },
      );
    }

    const [items, total] = await this.roleRepo.findAndCount({
      where: where.length > 0 ? where : undefined,
      skip: (page - 1) * pageSize,
      take: pageSize,
      order: { createdAt: 'DESC' },
      withDeleted: false,
    });

    return { items, total, page, pageSize };
  }

  async findOne(id: string) {
    const role = await this.roleRepo.findOne({
      where: { id },
      relations: ['permissions'],
    });

    if (!role) {
      throw new NotFoundException(`角色不存在`);
    }

    return role;
  }

  async update(id: string, dto: UpdateRoleDto) {
    const role = await this.roleRepo.findOne({ where: { id } });
    if (!role) {
      throw new NotFoundException(`角色不存在`);
    }

    if (dto.code && dto.code !== role.code) {
      const existing = await this.roleRepo.findOne({
        where: { code: dto.code },
      });
      if (existing) {
        throw new ConflictException(`角色编码 ${dto.code} 已存在`);
      }
    }

    if (dto.name !== undefined) role.name = dto.name;
    if (dto.code !== undefined) role.code = dto.code;
    if (dto.description !== undefined) role.description = dto.description;
    if (dto.status !== undefined) role.status = dto.status;

    return this.roleRepo.save(role);
  }

  async remove(id: string) {
    const role = await this.roleRepo.findOne({ where: { id } });
    if (!role) {
      throw new NotFoundException(`角色不存在`);
    }

    const count = await this.userRepo
      .createQueryBuilder('user')
      .innerJoin('user.roles', 'role', 'role.id = :roleId', { roleId: id })
      .getCount();

    if (count > 0) {
      throw new BadRequestException(`角色已被 ${count} 个用户引用，无法删除`);
    }

    await this.roleRepo.softRemove(role);
    return { success: true };
  }

  async assignPermissions(id: string, dto: AssignPermissionsDto) {
    const role = await this.roleRepo.findOne({ where: { id } });
    if (!role) {
      throw new NotFoundException(`角色不存在`);
    }

    const permissions = await this.permissionRepo.find({
      where: { id: In(dto.permissionIds) },
    });

    if (permissions.length !== dto.permissionIds.length) {
      throw new BadRequestException('部分权限ID不存在');
    }

    role.permissions = permissions;
    await this.roleRepo.save(role);

    await this.invalidatePermissionCache();

    return this.roleRepo.findOne({
      where: { id },
      relations: ['permissions'],
    });
  }

  private async invalidatePermissionCache() {
    const keys = await this.redis.keys('user_permissions:*');
    if (keys.length > 0) {
      await this.redis.del(...keys);
    }
  }
}
