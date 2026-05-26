import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, In } from 'typeorm';
import { LabelEntity } from '../../base/label/entities/label.entity';
import { LabelItemEntity } from '../../base/label/entities/label-item.entity';
import { MaterialEntity } from '../../inventory/material/entities/material.entity';
import { SaleEntity } from '../../sale/entities/sale.entity';
import { SalePaymentEntity } from '../../sale/entities/sale-payment.entity';
import { LabelService } from '../../base/label/label.service';

@Injectable()
export class PrintService {
  constructor(
    @InjectRepository(LabelEntity)
    private readonly labelRepo: Repository<LabelEntity>,
    @InjectRepository(LabelItemEntity)
    private readonly labelItemRepo: Repository<LabelItemEntity>,
    @InjectRepository(MaterialEntity)
    private readonly materialRepo: Repository<MaterialEntity>,
    @InjectRepository(SaleEntity)
    private readonly saleRepo: Repository<SaleEntity>,
    @InjectRepository(SalePaymentEntity)
    private readonly salePaymentRepo: Repository<SalePaymentEntity>,
    private readonly labelService: LabelService,
  ) {}

  async getLabelPrintData(labelItemId: string) {
    const labelItem = await this.labelItemRepo.findOne({
      where: { id: labelItemId },
      relations: ['label'],
    });

    if (!labelItem) {
      throw new NotFoundException('标签项不存在');
    }

    const label = labelItem.label;
    const materialId = labelItem.materialId;

    let materialData = null;
    if (materialId) {
      materialData = await this.materialRepo.findOne({
        where: { id: materialId },
        relations: ['bigCate', 'warehouse'],
      });
    }

    return {
      labelId: label.id,
      labelName: label.name,
      labelType: label.type,
      width: label.width,
      height: label.height,
      orientation: label.orientation,
      contentTemplate: label.contentTemplate,
      renderedContent: labelItem.content?.rendered || label.contentTemplate,
      material: materialData ? {
        id: materialData.id,
        materialCode: materialData.materialCode,
        name: materialData.name,
        barcode: materialData.barcode,
        weight: materialData.weight,
        goldWeight: materialData.goldWeight,
        stoneWeight: materialData.stoneWeight,
        salePrice: materialData.salePrice,
        costPrice: materialData.costPrice,
        category: materialData.bigCate?.name,
        warehouse: materialData.warehouse?.name,
        status: materialData.status,
        imageUrl: materialData.imageUrl,
      } : null,
      customData: labelItem.content?.custom || null,
    };
  }

  async getBatchLabelPrintData(labelItemIds: string[]) {
    const labelItems = await this.labelItemRepo.find({
      where: { id: In(labelItemIds) },
      relations: ['label'],
    });

    if (labelItems.length !== labelItemIds.length) {
      throw new NotFoundException('部分标签项不存在');
    }

    return Promise.all(
      labelItems.map((item: LabelItemEntity) => this.getLabelPrintData(item.id)),
    );
  }

  async getSaleReceiptPrintData(saleId: string) {
    const sale = await this.saleRepo.findOne({
      where: { id: saleId },
      relations: ['payments', 'customer', 'items', 'items.material', 'items.material.bigCate'],
    });

    if (!sale) {
      throw new NotFoundException('销售单不存在');
    }

    const payments = await this.salePaymentRepo.find({
      where: { saleId },
    });

    const totalPaid = payments.reduce((sum: number, p: SalePaymentEntity) => sum + p.amount, 0);

    return {
      sale: {
        id: sale.id,
        customerId: sale.customerId,
        customerName: sale.customer?.name || '散客',
        actualAmount: sale.actualAmount,
        totalAmount: sale.totalAmount,
        discountAmount: sale.discount || 0,
        paymentStatus: sale.paymentStatus,
        status: sale.status,
        createdAt: sale.createdAt,
        remark: sale.remark,
      },
      items: sale.items.map((item) => ({
        id: item.id,
        materialId: item.materialId,
        materialCode: item.material?.materialCode,
        materialName: item.material?.name,
        category: item.material?.bigCate?.name,
        barcode: item.material?.barcode,
        weight: item.material?.weight,
        unitPrice: item.salePrice,
        quantity: 1,
        amount: item.actualPrice,
        discountRate: item.discount,
        discountAmount: item.salePrice - item.actualPrice,
      })),
      payments: payments.map((payment: SalePaymentEntity) => ({
        id: payment.id,
        paymentMethod: payment.paymentMethod,
        amount: payment.amount,
        createdAt: payment.createdAt,
        remark: payment.remark,
      })),
      summary: {
        totalItems: sale.items.length,
        totalQuantity: sale.items.length,
        subtotal: sale.totalAmount,
        totalDiscount: sale.discount || 0,
        totalAmount: sale.actualAmount,
        paidAmount: totalPaid,
        remainingAmount: sale.actualAmount - totalPaid,
      },
    };
  }

  async generateBarcode(value: string, options: {
    width?: number;
    height?: number;
    displayValue?: boolean;
  } = {}) {
    const {
      width = 2,
      height = 100,
      displayValue = true,
    } = options;

    return {
      value,
      type: 'CODE128',
      width,
      height,
      displayValue,
      format: 'SVG',
      dataUrl: null,
    };
  }

  async previewLabel(labelId: string, materialId?: string) {
    return this.labelService.previewLabel(labelId, materialId);
  }

  async updatePrintStatus(labelItemId: string, status: 'printed' | 'cancelled') {
    const labelItem = await this.labelItemRepo.findOne({
      where: { id: labelItemId },
    });

    if (!labelItem) {
      throw new NotFoundException('标签项不存在');
    }

    labelItem.status = status;
    if (status === 'printed') {
      labelItem.lastPrintedAt = new Date();
      labelItem.printCount = (labelItem.printCount || 0) + 1;
    }

    return this.labelItemRepo.save(labelItem);
  }

  async batchUpdatePrintStatus(labelItemIds: string[], status: 'printed' | 'cancelled') {
    const labelItems = await this.labelItemRepo.find({
      where: { id: In(labelItemIds) },
    });

    for (const item of labelItems) {
      item.status = status;
      if (status === 'printed') {
        item.lastPrintedAt = new Date();
        item.printCount = (item.printCount || 0) + 1;
      }
    }

    return this.labelItemRepo.save(labelItems);
  }

  async getPrintTemplates(type?: string) {
    const where: any = { status: 'active' };
    if (type) {
      where.type = type;
    }

    const labels = await this.labelRepo.find({ where });

    return labels.map((label) => ({
      id: label.id,
      name: label.name,
      type: label.type,
      width: label.width,
      height: label.height,
      orientation: label.orientation,
      contentTemplate: label.contentTemplate,
      variables: label.variables,
    }));
  }

  async getAvailablePrintTypes() {
    const types = await this.labelRepo
      .createQueryBuilder('l')
      .select('l.type', 'type')
      .addSelect('COUNT(l.id)', 'count')
      .where('l.status = :status', { status: 'active' })
      .groupBy('l.type')
      .getRawMany();

    const typeLabels: Record<string, string> = {
      hang_tag: '吊牌标签',
      price_tag: '价签',
      barcode: '条码标签',
      certificate: '证书标签',
      package: '包装标签',
      inbound: '入库标签',
      outbound: '出库标签',
      stock_check: '盘点标签',
    };

    return types.map((t) => ({
      type: t.type,
      label: typeLabels[t.type] || t.type,
      count: Number(t.count),
    }));
  }
}