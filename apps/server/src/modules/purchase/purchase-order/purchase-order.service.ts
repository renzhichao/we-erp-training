import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, Like } from 'typeorm';
import { OrderNoGenerator } from '../../../common/services/order-no-generator';
import { CreatePurchaseOrderDto } from './dto/create-purchase-order.dto';
import { PurchaseOrderQueryDto } from './dto/purchase-order-query.dto';
import { UpdatePurchaseOrderDto } from './dto/update-purchase-order.dto';
import { PurchaseOrderEntity } from './entities/purchase-order.entity';
import { PurchaseOrderItemEntity } from './entities/purchase-order-item.entity';

@Injectable()
export class PurchaseOrderService {
  constructor(
    @InjectRepository(PurchaseOrderEntity)
    private readonly orderRepo: Repository<PurchaseOrderEntity>,
    @InjectRepository(PurchaseOrderItemEntity)
    private readonly itemRepo: Repository<PurchaseOrderItemEntity>,
    private readonly orderNoGenerator: OrderNoGenerator,
  ) {}

  async create(dto: CreatePurchaseOrderDto) {
    const items = dto.items.map((item) => ({
      styleId: item.styleId,
      quantity: item.quantity,
      unitPrice: item.unitPrice,
      subtotal: Number((item.quantity * item.unitPrice).toFixed(2)),
      remark: item.remark,
      sortOrder: item.sortOrder ?? 0,
    }));

    const totalAmount = items.reduce(
      (sum, item) => sum + item.subtotal,
      0,
    );

    const orderNo = await this.orderNoGenerator.generateForPurchase();

    const entity = this.orderRepo.create({
      orderNo,
      vendorId: dto.vendorId,
      warehouseId: dto.warehouseId,
      currency: dto.currency ?? 'CNY',
      exchangeRate: dto.exchangeRate ?? 1,
      remark: dto.remark,
      status: 'draft',
      totalAmount: Number(totalAmount.toFixed(2)),
      items,
    });

    return this.orderRepo.save(entity);
  }

  async findAll(query: PurchaseOrderQueryDto) {
    const { page = 1, pageSize = 10, keyword, status, vendorId, warehouseId } = query;
    const where: any = {};

    if (status) {
      where.status = status;
    }
    if (vendorId) {
      where.vendorId = vendorId;
    }
    if (warehouseId) {
      where.warehouseId = warehouseId;
    }

    if (keyword) {
      const [items, total] = await this.orderRepo.findAndCount({
        where: [
          { ...where, orderNo: Like(`%${keyword}%`) },
          { ...where, vendor: { name: Like(`%${keyword}%`) } },
        ],
        relations: ['vendor', 'warehouse'],
        skip: (page - 1) * pageSize,
        take: pageSize,
        order: { createdAt: 'DESC' },
      });

      return { items, total, page, pageSize };
    }

    const [items, total] = await this.orderRepo.findAndCount({
      where: Object.keys(where).length > 0 ? where : undefined,
      relations: ['vendor', 'warehouse'],
      skip: (page - 1) * pageSize,
      take: pageSize,
      order: { createdAt: 'DESC' },
    });

    return { items, total, page, pageSize };
  }

  async findOne(id: string) {
    const entity = await this.orderRepo.findOne({
      where: { id },
      relations: ['vendor', 'warehouse', 'items', 'items.style'],
    });

    if (!entity) {
      throw new NotFoundException('采购单不存在');
    }

    return entity;
  }

  async update(id: string, dto: UpdatePurchaseOrderDto) {
    const entity = await this.findOneOrFail(id);

    if (entity.status !== 'draft') {
      throw new BadRequestException('仅草稿状态的采购单可修改');
    }

    if (dto.vendorId !== undefined) entity.vendorId = dto.vendorId;
    if (dto.warehouseId !== undefined) entity.warehouseId = dto.warehouseId;
    if (dto.currency !== undefined) entity.currency = dto.currency;
    if (dto.exchangeRate !== undefined) entity.exchangeRate = dto.exchangeRate;
    if (dto.remark !== undefined) entity.remark = dto.remark;

    if (dto.items) {
      const items = dto.items.map((item) => ({
        styleId: item.styleId,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        subtotal: Number((item.quantity * item.unitPrice).toFixed(2)),
        remark: item.remark,
        sortOrder: item.sortOrder ?? 0,
      }));

      entity.totalAmount = Number(
        items.reduce((sum, item) => sum + item.subtotal, 0).toFixed(2),
      );

      await this.itemRepo.delete({ orderId: id });

      entity.items = items.map((item) =>
        this.itemRepo.create({ ...item, orderId: id }),
      );
    }

    return this.orderRepo.save(entity);
  }

  async remove(id: string) {
    const entity = await this.findOneOrFail(id);

    if (entity.status !== 'draft') {
      throw new BadRequestException('仅草稿状态的采购单可删除');
    }

    await this.orderRepo.softRemove(entity);
    return { success: true };
  }

  async confirm(id: string) {
    const entity = await this.orderRepo.findOne({
      where: { id },
      relations: ['items'],
    });

    if (!entity) {
      throw new NotFoundException('采购单不存在');
    }

    if (entity.status !== 'draft') {
      throw new BadRequestException(
        `当前状态 ${entity.status} 不可执行此操作`,
      );
    }

    if (!entity.items || entity.items.length === 0) {
      throw new BadRequestException('采购单需至少有一条明细才能确认');
    }

    entity.status = 'confirmed';
    return this.orderRepo.save(entity);
  }

  async close(id: string) {
    const entity = await this.findOneOrFail(id);

    if (entity.status !== 'confirmed' && entity.status !== 'inbound') {
      throw new BadRequestException(
        `当前状态 ${entity.status} 不可执行此操作`,
      );
    }

    entity.status = 'closed';
    return this.orderRepo.save(entity);
  }

  async getInboundSummary(id: string) {
    const entity = await this.orderRepo.findOne({
      where: { id },
      relations: ['items', 'items.style'],
    });

    if (!entity) {
      throw new NotFoundException('采购单不存在');
    }

    const items = entity.items.map((item) => ({
      id: item.id,
      styleId: item.styleId,
      style: item.style,
      quantity: item.quantity,
      unitPrice: item.unitPrice,
      subtotal: item.subtotal,
      inboundQuantity: item.inboundQuantity,
      pendingQuantity: item.quantity - item.inboundQuantity,
    }));

    const totalQuantity = entity.items.reduce(
      (sum, item) => sum + item.quantity,
      0,
    );
    const totalInbound = entity.items.reduce(
      (sum, item) => sum + item.inboundQuantity,
      0,
    );
    const totalPending = totalQuantity - totalInbound;

    return {
      orderNo: entity.orderNo,
      status: entity.status,
      items,
      summary: {
        totalQuantity,
        totalInbound,
        totalPending,
      },
    };
  }

  private async findOneOrFail(id: string) {
    const entity = await this.orderRepo.findOne({
      where: { id },
    });

    if (!entity) {
      throw new NotFoundException('采购单不存在');
    }

    return entity;
  }
}
