import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  DeleteDateColumn,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { VendorEntity } from '../../../base/vendor/entities/vendor.entity';
import { InboundOrderEntity } from '../../../purchase/inbound-order/entities/inbound-order.entity';

@Entity('payables')
export class PayableEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'payable_no', length: 32, unique: true })
  payableNo!: string;

  @Column({ name: 'inbound_order_id', type: 'uuid' })
  inboundOrderId!: string;

  @ManyToOne(() => InboundOrderEntity)
  @JoinColumn({ name: 'inbound_order_id' })
  inboundOrder?: InboundOrderEntity;

  @Column({ name: 'vendor_id', type: 'uuid' })
  vendorId!: string;

  @ManyToOne(() => VendorEntity)
  @JoinColumn({ name: 'vendor_id' })
  vendor?: VendorEntity;

  @Column({ name: 'total_amount', type: 'numeric', precision: 12, scale: 2 })
  totalAmount!: number;

  @Column({ name: 'paid_amount', type: 'numeric', precision: 12, scale: 2, default: 0 })
  paidAmount!: number;

  @Column({ name: 'status', length: 20, default: 'PENDING' })
  status!: string;

  @Column({ name: 'due_date', type: 'date' })
  dueDate!: Date;

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt!: Date;

  @DeleteDateColumn({ name: 'deleted_at', nullable: true })
  deletedAt?: Date;
}
