import {
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, Like, In } from 'typeorm';
import { MaterialEntity } from '../../inventory/material/entities/material.entity';
import { CategoryEntity } from '../category/entities/category.entity';
import { CreateLabelDto, LabelType } from './dto/create-label.dto';
import { UpdateLabelDto } from './dto/update-label.dto';
import { LabelQueryDto } from './dto/label-query.dto';
import { CreateLabelItemDto } from './dto/create-label-item.dto';
import { UpdateLabelItemDto, LabelItemStatus } from './dto/update-label-item.dto';
import { LabelEntity } from './entities/label.entity';
import { LabelItemEntity } from './entities/label-item.entity';

@Injectable()
export class LabelService {
  constructor(
    @InjectRepository(LabelEntity)
    private readonly labelRepo: Repository<LabelEntity>,
    @InjectRepository(LabelItemEntity)
    private readonly labelItemRepo: Repository<LabelItemEntity>,
    @InjectRepository(MaterialEntity)
    private readonly materialRepo: Repository<MaterialEntity>,
    @InjectRepository(CategoryEntity)
    private readonly categoryRepo: Repository<CategoryEntity>,
  ) {}

  async create(dto: CreateLabelDto) {
    const existing = await this.labelRepo.findOne({
      where: { name: dto.name },
    });
    if (existing) {
      throw new ConflictException(`标签名称 ${dto.name} 已存在`);
    }

    const entity = this.labelRepo.create({
      name: dto.name,
      type: dto.type,
      contentTemplate: dto.contentTemplate,
      variables: dto.variables,
      width: dto.width,
      height: dto.height,
      orientation: dto.orientation ?? 'portrait',
      status: dto.status ?? 'active',
      remark: dto.remark,
    });

    return this.labelRepo.save(entity);
  }

  async findAll(query: LabelQueryDto) {
    const { page = 1, pageSize = 10, keyword, type, status } = query;
    const where: any = {};

    if (keyword) {
      where.name = Like(`%${keyword}%`);
    }

    if (type) {
      where.type = type;
    }

    if (status) {
      where.status = status;
    }

    const [items, total] = await this.labelRepo.findAndCount({
      where,
      skip: (page - 1) * pageSize,
      take: pageSize,
      order: { createdAt: 'DESC' },
      withDeleted: false,
    });

    return { items, total, page, pageSize };
  }

  async findOne(id: string) {
    const entity = await this.labelRepo.findOne({
      where: { id },
    });
    if (!entity) {
      throw new NotFoundException('标签模板不存在');
    }
    return entity;
  }

  async update(id: string, dto: UpdateLabelDto) {
    const entity = await this.findOne(id);

    Object.assign(entity, dto);
    return this.labelRepo.save(entity);
  }

  async remove(id: string) {
    const entity = await this.findOne(id);

    const itemCount = await this.labelItemRepo.count({
      where: { labelId: id, status: LabelItemStatus.PENDING },
    });
    if (itemCount > 0) {
      throw new BadRequestException(`该标签模板下有 ${itemCount} 个待打印标签项，无法删除`);
    }

    await this.labelRepo.softRemove(entity);
    return { success: true };
  }

  private async replaceVariables(template: string, material: MaterialEntity): Promise<string> {
    const category = material.bigCateId ? await this.categoryRepo.findOne({ where: { id: material.bigCateId } }) : null;

    const replacements: Record<string, string> = {
      mater_code: material.materialCode,
      mater_name: material.name ?? '',
      weight: material.weight?.toString() ?? '',
      price: material.salePrice?.toString() ?? '',
      category: category?.name ?? '',
      barcode: material.barcode ?? '',
      style: material.styleId ?? '',
      supplier: material.supplierId ?? '',
      warehouse: material.warehouseId ?? '',
      status: material.status ?? '',
    };

    let result = template;
    for (const [key, value] of Object.entries(replacements)) {
      const regex = new RegExp(`{{${key}}}`, 'g');
      result = result.replace(regex, value);
    }

    return result;
  }

  async createLabelItems(dto: CreateLabelItemDto) {
    const label = await this.findOne(dto.labelId);

    if (label.status !== 'active') {
      throw new BadRequestException('标签模板未激活，无法生成标签项');
    }

    const items: LabelItemEntity[] = [];

    if (dto.materialIds && dto.materialIds.length > 0) {
      const materials = await this.materialRepo.find({
        where: { id: In(dto.materialIds) },
        relations: ['category'],
      });

      if (materials.length !== dto.materialIds.length) {
        throw new NotFoundException('部分饰品不存在');
      }

      for (const material of materials) {
        const renderedContent = await this.replaceVariables(label.contentTemplate, material);

        const item = this.labelItemRepo.create({
          labelId: dto.labelId,
          materialId: material.id,
          batchNo: dto.batchNo,
          content: {
            rendered: renderedContent,
            original: material,
          },
          status: LabelItemStatus.PENDING,
        });

        items.push(item);
      }
    } else if (dto.content) {
      const item = this.labelItemRepo.create({
        labelId: dto.labelId,
        batchNo: dto.batchNo,
        content: {
          rendered: label.contentTemplate,
          custom: dto.content,
        },
        status: LabelItemStatus.PENDING,
      });
      items.push(item);
    } else {
      throw new BadRequestException('必须指定 materialIds 或 content');
    }

    return this.labelItemRepo.save(items);
  }

  async findLabelItems(labelId: string) {
    await this.findOne(labelId);

    const items = await this.labelItemRepo.find({
      where: { labelId },
      order: { createdAt: 'DESC' },
    });

    return items;
  }

  async updateLabelItem(id: string, dto: UpdateLabelItemDto) {
    const item = await this.labelItemRepo.findOne({
      where: { id },
    });

    if (!item) {
      throw new NotFoundException('标签项不存在');
    }

    if (dto.status === LabelItemStatus.PRINTED) {
      item.lastPrintedAt = new Date();
      item.printCount = (item.printCount ?? 0) + 1;
    }

    if (dto.content) {
      item.content = dto.content;
    }

    if (dto.status !== undefined) {
      item.status = dto.status;
    }

    return this.labelItemRepo.save(item);
  }

  async previewLabel(labelId: string, materialId?: string) {
    const label = await this.findOne(labelId);

    if (materialId) {
      const material = await this.materialRepo.findOne({
        where: { id: materialId },
        relations: ['category'],
      });

      if (!material) {
        throw new NotFoundException('饰品不存在');
      }

      const renderedContent = await this.replaceVariables(label.contentTemplate, material);

      return {
        label,
        material,
        rendered: renderedContent,
      };
    } else {
      return {
        label,
        rendered: label.contentTemplate,
      };
    }
  }

  async getLabelTypes() {
    return Object.values(LabelType).map((type) => ({
      value: type,
      label: this.getLabelTypeLabel(type),
    }));
  }

  private getLabelTypeLabel(type: LabelType): string {
    const labels: Record<LabelType, string> = {
      [LabelType.HANG_TAG]: '吊牌标签',
      [LabelType.PRICE_TAG]: '价签',
      [LabelType.BARCODE]: '条码标签',
      [LabelType.CERTIFICATE]: '证书标签',
      [LabelType.PACKAGE]: '包装标签',
      [LabelType.INBOUND]: '入库标签',
      [LabelType.OUTBOUND]: '出库标签',
      [LabelType.STOCK_CHECK]: '盘点标签',
    };
    return labels[type] || type;
  }
}