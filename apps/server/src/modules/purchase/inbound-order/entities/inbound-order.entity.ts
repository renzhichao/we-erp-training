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

  @Column({ length: 20, unique: true })
  orderNo!: string;

  @Column({ type: 'uuid' })
  vendorId!: string;

  @ManyToOne(() => VendorEntity)
  @JoinColumn({ name: 'vendor_id' })
  vendor!: VendorEntity;

  @Column({ type: 'uuid', nullable: true })
  purchaseOrderId?: string;

  @ManyToOne(() => PurchaseOrderEntity, { nullable: true })
  @JoinColumn({ name: 'purchase_order_id' })
  purchaseOrder?: PurchaseOrderEntity;

  @Column({ type: 'uuid' })
  warehouseId!: string;

  @ManyToOne(() => WarehouseEntity)
  @JoinColumn({ name: 'warehouse_id' })
  warehouse!: WarehouseEntity;

  @Column({ length: 20, default: 'draft' })
  status!: string;

  @Column({ length: 20, default: 'purchase' })
  inboundType!: string;

  @Column({ type: 'int', default: 0 })
  totalQuantity!: number;

  @Column({ type: 'numeric', precision: 14, scale: 2, default: 0 })
  totalAmount!: number;

  @Column({ length: 10, default: 'CNY' })
  currency!: string;

  @Column({ type: 'numeric', precision: 10, scale: 4, default: 1 })
  exchangeRate!: number;

  @Column({ type: 'text', nullable: true })
  remark?: string;

  @OneToMany(
    () => InboundOrderItemEntity,
    (item) => item.order,
    { cascade: true },
  )
  items!: InboundOrderItemEntity[];

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;

  @DeleteDateColumn()
  deletedAt!: Date;
}

@Entity('inbound_order_items')
export class InboundOrderItemEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'uuid' })
  orderId!: string;

  @ManyToOne(() => InboundOrderEntity, (order) => order.items)
  @JoinColumn({ name: 'order_id' })
  order!: InboundOrderEntity;

  @Column({ type: 'uuid', nullable: true })
  purchaseOrderItemId?: string;

  @Column({ type: 'uuid', nullable: true })
  materialId?: string;

  @Column({ type: 'uuid', nullable: true })
  styleId?: string;

  @Column({ type: 'uuid', nullable: true })
  bigCateId?: string;

  @Column({ type: 'uuid', nullable: true })
  smallCateId?: string;

  @Column({ type: 'int', default: 1 })
  quantity!: number;

  @Column({ type: 'numeric', precision: 12, scale: 3, nullable: true })
  weight?: number;

  @Column({ type: 'numeric', precision: 14, scale: 2 })
  costPrice!: number;

  @Column({ type: 'numeric', precision: 14, scale: 2 })
  subtotal!: number;

  @Column({ length: 50, nullable: true })
  certNo?: string;

  @Column({ type: 'jsonb', nullable: true })
  attributes?: Record<string, any>;

  @Column({ type: 'text', nullable: true })
  remark?: string;

  @Column({ type: 'int', default: 0 })
  sortOrder!: number;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;
}
