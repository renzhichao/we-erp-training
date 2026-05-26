import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  DeleteDateColumn,
  ManyToOne,
  OneToMany,
  JoinColumn,
} from 'typeorm';
import { VendorEntity } from '../../../base/vendor/entities/vendor.entity';
import { WarehouseEntity } from '../../../base/warehouse/entities/warehouse.entity';
import { PurchaseOrderEntity } from '../../purchase-order/entities/purchase-order.entity';

@Entity('inbound_orders')
export class InboundOrderEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'order_no', length: 20, unique: true })
  orderNo!: string;

  @Column({ name: 'vendor_id', type: 'uuid' })
  vendorId!: string;

  @ManyToOne(() => VendorEntity)
  @JoinColumn({ name: 'vendor_id' })
  vendor!: VendorEntity;

  @Column({ name: 'purchase_order_id', type: 'uuid', nullable: true })
  purchaseOrderId?: string;

  @ManyToOne(() => PurchaseOrderEntity, { nullable: true })
  @JoinColumn({ name: 'purchase_order_id' })
  purchaseOrder?: PurchaseOrderEntity;

  @Column({ name: 'warehouse_id', type: 'uuid' })
  warehouseId!: string;

  @ManyToOne(() => WarehouseEntity)
  @JoinColumn({ name: 'warehouse_id' })
  warehouse!: WarehouseEntity;

  @Column({ name: 'status', length: 20, default: 'draft' })
  status!: string;

  @Column({ name: 'inbound_type', length: 20, default: 'purchase' })
  inboundType!: string;

  @Column({ name: 'total_quantity', type: 'int', default: 0 })
  totalQuantity!: number;

  @Column({ name: 'total_amount', type: 'numeric', precision: 14, scale: 2, default: 0 })
  totalAmount!: number;

  @Column({ name: 'currency', length: 10, default: 'CNY' })
  currency!: string;

  @Column({ name: 'exchange_rate', type: 'numeric', precision: 10, scale: 4, default: 1 })
  exchangeRate!: number;

  @Column({ name: 'remark', type: 'text', nullable: true })
  remark?: string;

  @OneToMany(
    () => InboundOrderItemEntity,
    (item) => item.order,
    { cascade: true },
  )
  items!: InboundOrderItemEntity[];

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt!: Date;

  @DeleteDateColumn({ name: 'deleted_at', nullable: true })
  deletedAt!: Date;
}

@Entity('inbound_order_items')
export class InboundOrderItemEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'order_id', type: 'uuid' })
  orderId!: string;

  @ManyToOne(() => InboundOrderEntity, (order) => order.items)
  @JoinColumn({ name: 'order_id' })
  order!: InboundOrderEntity;

  @Column({ name: 'purchase_order_item_id', type: 'uuid', nullable: true })
  purchaseOrderItemId?: string;

  @Column({ name: 'material_id', type: 'uuid', nullable: true })
  materialId?: string;

  @Column({ name: 'style_id', type: 'uuid', nullable: true })
  styleId?: string;

  @Column({ name: 'big_cate_id', type: 'uuid', nullable: true })
  bigCateId?: string;

  @Column({ name: 'small_cate_id', type: 'uuid', nullable: true })
  smallCateId?: string;

  @Column({ name: 'quantity', type: 'int', default: 1 })
  quantity!: number;

  @Column({ name: 'weight', type: 'numeric', precision: 12, scale: 3, nullable: true })
  weight?: number;

  @Column({ name: 'cost_price', type: 'numeric', precision: 14, scale: 2 })
  costPrice!: number;

  @Column({ name: 'subtotal', type: 'numeric', precision: 14, scale: 2 })
  subtotal!: number;

  @Column({ name: 'cert_no', length: 50, nullable: true })
  certNo?: string;

  @Column({ name: 'attributes', type: 'jsonb', nullable: true })
  attributes?: Record<string, any>;

  @Column({ name: 'remark', type: 'text', nullable: true })
  remark?: string;

  @Column({ name: 'sort_order', type: 'int', default: 0 })
  sortOrder!: number;

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt!: Date;
}
