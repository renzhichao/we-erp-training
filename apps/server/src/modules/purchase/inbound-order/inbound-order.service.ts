import { Injectable, BadRequestException, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource } from 'typeorm';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { InboundOrderEntity, InboundOrderItemEntity } from './entities/inbound-order.entity';
import { PurchaseOrderEntity } from '../purchase-order/entities/purchase-order.entity';
import { PurchaseOrderItemEntity } from '../purchase-order/entities/purchase-order-item.entity';
import { CreateInboundOrderDto, UpdateInboundOrderDto } from './dto/create-inbound-order.dto';
import { InboundOrderQueryDto } from './dto/inbound-order-query.dto';
import { OrderNoGenerator } from '../../../common/services/order-no-generator';
import { INBOUND_CONFIRMED } from '../../../common/events/event.constants';

@Injectable()
export class InboundOrderService {
  constructor(
    @InjectRepository(InboundOrderEntity)
    private readonly orderRepo: Repository<InboundOrderEntity>,
    @InjectRepository(PurchaseOrderEntity)
    private readonly poRepo: Repository<PurchaseOrderEntity>,
    private readonly orderNoGenerator: OrderNoGenerator,
    private readonly dataSource: DataSource,
    private readonly eventEmitter: EventEmitter2,
  ) {}

  private readonly QUANTITY_TOLERANCE = 0.1;
  private readonly AMOUNT_TOLERANCE = 0.05;

  async findAll(query: InboundOrderQueryDto): Promise<{
    data: InboundOrderEntity[];
    total: number;
    page: number;
    pageSize: number;
  }> {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 20;

    const qb = this.orderRepo
      .createQueryBuilder('order')
      .leftJoinAndSelect('order.vendor', 'vendor')
      .leftJoinAndSelect('order.warehouse', 'warehouse')
      .leftJoinAndSelect('order.purchaseOrder', 'purchaseOrder')
      .orderBy('order.createdAt', 'DESC')
      .skip((page - 1) * pageSize)
      .take(pageSize);

    if (query.orderNo) {
      qb.andWhere('order.orderNo LIKE :orderNo', { orderNo: `%${query.orderNo}%` });
    }
    if (query.vendorId) {
      qb.andWhere('order.vendorId = :vendorId', { vendorId: query.vendorId });
    }
    if (query.warehouseId) {
      qb.andWhere('order.warehouseId = :warehouseId', { warehouseId: query.warehouseId });
    }
    if (query.purchaseOrderId) {
      qb.andWhere('order.purchaseOrderId = :purchaseOrderId', { purchaseOrderId: query.purchaseOrderId });
    }
    if (query.status) {
      qb.andWhere('order.status = :status', { status: query.status });
    }
    if (query.inboundType) {
      qb.andWhere('order.inboundType = :inboundType', { inboundType: query.inboundType });
    }

    const [data, total] = await qb.getManyAndCount();
    return { data, total, page, pageSize };
  }

  async findOne(id: string): Promise<InboundOrderEntity> {
    const order = await this.orderRepo.findOne({
      where: { id },
      relations: ['vendor', 'warehouse', 'purchaseOrder', 'items'],
    });
    if (!order) {
      throw new NotFoundException(`Inbound order not found: ${id}`);
    }
    return order;
  }

  async create(dto: CreateInboundOrderDto): Promise<InboundOrderEntity> {
    if (!dto.items || dto.items.length === 0) {
      throw new BadRequestException('Inbound order must have at least one item');
    }

    if (dto.purchaseOrderId) {
      const po = await this.poRepo.findOne({
        where: { id: dto.purchaseOrderId },
        relations: ['items'],
      });
      if (!po) {
        throw new NotFoundException(`Purchase order not found: ${dto.purchaseOrderId}`);
      }
      if (!['confirmed', 'inbound'].includes(po.status)) {
        throw new BadRequestException('Purchase order is not in confirmable status');
      }
    }

    const orderNo = await this.orderNoGenerator.generateForInbound();

    const items = dto.items.map((itemDto, index) => {
      const item = new InboundOrderItemEntity();
      item.purchaseOrderItemId = itemDto.purchaseOrderItemId;
      item.styleId = itemDto.styleId;
      item.bigCateId = itemDto.bigCateId;
      item.smallCateId = itemDto.smallCateId;
      item.quantity = itemDto.quantity;
      item.weight = itemDto.weight;
      item.costPrice = itemDto.costPrice;
      item.subtotal = itemDto.quantity * itemDto.costPrice;
      item.certNo = itemDto.certNo;
      item.attributes = itemDto.attributes;
      item.remark = itemDto.remark;
      item.sortOrder = index;
      return item;
    });

    const totalQuantity = items.reduce((sum, item) => sum + item.quantity, 0);
    const totalAmount = items.reduce((sum, item) => sum + item.subtotal, 0);

    const order = this.orderRepo.create({
      orderNo,
      vendorId: dto.vendorId,
      purchaseOrderId: dto.purchaseOrderId,
      warehouseId: dto.warehouseId,
      status: 'draft',
      inboundType: dto.inboundType ?? 'purchase',
      totalQuantity,
      totalAmount,
      currency: dto.currency ?? 'CNY',
      exchangeRate: dto.exchangeRate ?? 1,
      remark: dto.remark,
      items,
    });

    return this.orderRepo.save(order);
  }

  async update(id: string, dto: UpdateInboundOrderDto): Promise<InboundOrderEntity> {
    const order = await this.findOne(id);

    if (order.status !== 'draft') {
      throw new BadRequestException('Cannot update non-draft inbound order');
    }

    if (dto.vendorId !== undefined) order.vendorId = dto.vendorId;
    if (dto.warehouseId !== undefined) order.warehouseId = dto.warehouseId;
    if (dto.purchaseOrderId !== undefined) order.purchaseOrderId = dto.purchaseOrderId;
    if (dto.currency !== undefined) order.currency = dto.currency;
    if (dto.exchangeRate !== undefined) order.exchangeRate = dto.exchangeRate;
    if (dto.remark !== undefined) order.remark = dto.remark;

    if (dto.items && dto.items.length > 0) {
      const items = dto.items.map((itemDto, index) => {
        const item = new InboundOrderItemEntity();
        item.purchaseOrderItemId = itemDto.purchaseOrderItemId;
        item.styleId = itemDto.styleId;
        item.bigCateId = itemDto.bigCateId;
        item.smallCateId = itemDto.smallCateId;
        item.quantity = itemDto.quantity;
        item.weight = itemDto.weight;
        item.costPrice = itemDto.costPrice;
        item.subtotal = itemDto.quantity * itemDto.costPrice;
        item.certNo = itemDto.certNo;
        item.attributes = itemDto.attributes;
        item.remark = itemDto.remark;
        item.sortOrder = index;
        return item;
      });

      order.items = items;
      order.totalQuantity = items.reduce((sum, item) => sum + item.quantity, 0);
      order.totalAmount = items.reduce((sum, item) => sum + item.subtotal, 0);
    }

    return this.orderRepo.save(order);
  }

  async confirm(id: string): Promise<InboundOrderEntity> {
    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      const order = await queryRunner.manager.findOne(InboundOrderEntity, {
        where: { id },
        relations: ['items', 'purchaseOrder', 'purchaseOrder.items'],
      });

      if (!order) {
        throw new NotFoundException(`Inbound order not found: ${id}`);
      }

      if (order.status !== 'draft') {
        throw new BadRequestException('Can only confirm draft inbound orders');
      }

      if (order.purchaseOrderId && order.purchaseOrder) {
        await this.validatePurchaseOrderTolerance(order, order.purchaseOrder);
      }

      if (order.purchaseOrderId && order.purchaseOrder) {
        await this.updatePurchaseOrderStatus(
          order.purchaseOrder,
          order.items,
          queryRunner.manager,
        );
      }

      order.status = 'confirmed';
      const savedOrder = await queryRunner.manager.save(order);

      await queryRunner.commitTransaction();

      this.eventEmitter.emit(INBOUND_CONFIRMED, {
        orderId: savedOrder.id,
        orderNo: savedOrder.orderNo,
        amount: savedOrder.totalAmount,
        vendorId: savedOrder.vendorId,
      });

      return savedOrder;
    } catch (error) {
      await queryRunner.rollbackTransaction();
      throw error;
    } finally {
      await queryRunner.release();
    }
  }

  private async validatePurchaseOrderTolerance(
    inboundOrder: InboundOrderEntity,
    purchaseOrder: PurchaseOrderEntity,
  ): Promise<void> {
    for (const inboundItem of inboundOrder.items) {
      if (!inboundItem.purchaseOrderItemId) continue;

      const poItem = purchaseOrder.items.find(
        (i: PurchaseOrderItemEntity) => i.id === inboundItem.purchaseOrderItemId,
      );

      if (!poItem) {
        throw new BadRequestException(
          `Purchase order item not found: ${inboundItem.purchaseOrderItemId}`,
        );
      }

      const maxAllowedQty = poItem.quantity * (1 + this.QUANTITY_TOLERANCE);
      const alreadyInboundQty = poItem.inboundQuantity;
      const totalAfterInbound = alreadyInboundQty + inboundItem.quantity;

      if (totalAfterInbound > maxAllowedQty) {
        throw new BadRequestException(
          `Quantity tolerance exceeded for item. PO quantity: ${poItem.quantity}, ` +
          `already inbound: ${alreadyInboundQty}, trying to add: ${inboundItem.quantity}. ` +
          `Max allowed: ${maxAllowedQty} (10% tolerance)`,
        );
      }

      const inboundAmount = inboundItem.quantity * inboundItem.costPrice;
      const poItemAmount = poItem.quantity * poItem.unitPrice;
      const maxAllowedAmount = poItemAmount * (1 + this.AMOUNT_TOLERANCE);

      if (inboundAmount > maxAllowedAmount) {
        throw new BadRequestException(
          `Amount tolerance exceeded for item. PO item amount: ${poItemAmount}, ` +
          `inbound amount: ${inboundAmount}. Max allowed: ${maxAllowedAmount} (5% tolerance)`,
        );
      }
    }
  }

  private async updatePurchaseOrderStatus(
    purchaseOrder: PurchaseOrderEntity,
    inboundItems: InboundOrderItemEntity[],
    manager: any,
  ): Promise<void> {
    for (const inboundItem of inboundItems) {
      if (!inboundItem.purchaseOrderItemId) continue;

      const poItem = purchaseOrder.items.find(
        (i: PurchaseOrderItemEntity) => i.id === inboundItem.purchaseOrderItemId,
      );

      if (poItem) {
        poItem.inboundQuantity += inboundItem.quantity;
        await manager.save(poItem);
      }
    }

    const allPoItems = await manager.find(PurchaseOrderItemEntity, {
      where: { orderId: purchaseOrder.id },
    });

    const allInbound = allPoItems.every((item: PurchaseOrderItemEntity) => item.inboundQuantity >= item.quantity);
    const someInbound = allPoItems.some((item: PurchaseOrderItemEntity) => item.inboundQuantity > 0);

    if (allInbound) {
      purchaseOrder.status = 'closed';
    } else if (someInbound) {
      purchaseOrder.status = 'inbound';
    }

    await manager.save(purchaseOrder);
  }

  async remove(id: string): Promise<void> {
    const order = await this.findOne(id);

    if (order.status !== 'draft') {
      throw new BadRequestException('Can only delete draft inbound orders');
    }

    await this.orderRepo.softDelete(id);
  }
}
