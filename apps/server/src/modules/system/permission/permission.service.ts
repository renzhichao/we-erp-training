import {
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { PermissionEntity } from '../entities/permission.entity';

export interface PermissionTreeNode {
  id: string;
  code: string;
  name: string;
  module: string;
  type: string;
  parentId: string | null;
  children: PermissionTreeNode[];
}

@Injectable()
export class PermissionService {
  constructor(
    @InjectRepository(PermissionEntity)
    private readonly permissionRepo: Repository<PermissionEntity>,
  ) {}

  async findTree(): Promise<PermissionTreeNode[]> {
    const permissions = await this.permissionRepo.find({
      order: { module: 'ASC', sortOrder: 'ASC' },
    });
    return this.buildTree(permissions);
  }

  async findAll(): Promise<PermissionEntity[]> {
    return this.permissionRepo.find({
      order: { module: 'ASC', sortOrder: 'ASC' },
    });
  }

  async create(dto: {
    code: string;
    name: string;
    module: string;
    type: string;
    parentId?: string;
    sortOrder?: number;
  }): Promise<PermissionEntity> {
    const existing = await this.permissionRepo.findOne({
      where: { code: dto.code },
    });
    if (existing) {
      throw new ConflictException(`权限编码 ${dto.code} 已存在`);
    }

    const permission = this.permissionRepo.create(dto);
    return this.permissionRepo.save(permission);
  }

  async update(
    id: string,
    dto: {
      code?: string;
      name?: string;
      module?: string;
      type?: string;
      parentId?: string;
      sortOrder?: number;
    },
  ): Promise<PermissionEntity> {
    const permission = await this.permissionRepo.findOne({ where: { id } });
    if (!permission) {
      throw new NotFoundException(`权限不存在`);
    }

    if (dto.code && dto.code !== permission.code) {
      const existing = await this.permissionRepo.findOne({
        where: { code: dto.code },
      });
      if (existing) {
        throw new ConflictException(`权限编码 ${dto.code} 已存在`);
      }
    }

    Object.assign(permission, dto);
    return this.permissionRepo.save(permission);
  }

  async remove(id: string): Promise<{ success: boolean }> {
    const permission = await this.permissionRepo.findOne({ where: { id } });
    if (!permission) {
      throw new NotFoundException(`权限不存在`);
    }

    const childCount = await this.permissionRepo.count({
      where: { parentId: id },
    });
    if (childCount > 0) {
      throw new BadRequestException('该权限存在子权限，无法删除');
    }

    await this.permissionRepo.softRemove(permission);
    return { success: true };
  }

  private buildTree(permissions: PermissionEntity[]): PermissionTreeNode[] {
    const nodeMap = new Map<string, PermissionTreeNode>();
    const roots: PermissionTreeNode[] = [];

    for (const perm of permissions) {
      nodeMap.set(perm.id, {
        id: perm.id,
        code: perm.code,
        name: perm.name,
        module: perm.module,
        type: perm.type,
        parentId: perm.parentId,
        children: [],
      });
    }

    for (const perm of permissions) {
      const node = nodeMap.get(perm.id)!;
      if (perm.parentId && nodeMap.has(perm.parentId)) {
        nodeMap.get(perm.parentId)!.children.push(node);
      } else {
        roots.push(node);
      }
    }

    return roots;
  }
}
