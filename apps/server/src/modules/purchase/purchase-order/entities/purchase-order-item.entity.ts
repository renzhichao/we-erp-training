import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { StyleEntity } from '../../../base/style/entities/style.entity';
import { PurchaseOrderEntity } from './purchase-order.entity';

@Entity('purchase_order_items')
export class PurchaseOrderItemEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'uuid' })
  orderId!: string;

  @ManyToOne(() => PurchaseOrderEntity, (order) => order.items)
  @JoinColumn({ name: 'order_id' })
  order!: PurchaseOrderEntity;

  @Column({ type: 'uuid' })
  styleId!: string;

  @ManyToOne(() => StyleEntity)
  @JoinColumn({ name: 'style_id' })
  style!: StyleEntity;

  @Column({ type: 'int' })
  quantity!: number;

  @Column({ type: 'numeric', precision: 12, scale: 2 })
  unitPrice!: number;

  @Column({ type: 'numeric', precision: 12, scale: 2 })
  subtotal!: number;

  @Column({ type: 'int', default: 0 })
  inboundQuantity!: number;

  @Column({ type: 'text', nullable: true })
  remark!: string;

  @Column({ type: 'int', default: 0 })
  sortOrder!: number;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;
}
