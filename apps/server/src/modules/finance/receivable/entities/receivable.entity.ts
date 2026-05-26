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
import { SaleEntity } from '../../../sale/entities/sale.entity';

@Entity('receivables')
export class ReceivableEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'receivable_no', length: 32, unique: true })
  receivableNo!: string;

  @Column({ name: 'sale_order_id', type: 'uuid' })
  saleOrderId!: string;

  @ManyToOne(() => SaleEntity)
  @JoinColumn({ name: 'sale_order_id' })
  saleOrder?: SaleEntity;

  @Column({ name: 'vendor_id', type: 'uuid' })
  vendorId!: string;

  @ManyToOne(() => VendorEntity)
  @JoinColumn({ name: 'vendor_id' })
  vendor?: VendorEntity;

  @Column({ name: 'total_amount', type: 'numeric', precision: 12, scale: 2 })
  totalAmount!: number;

  @Column({ name: 'received_amount', type: 'numeric', precision: 12, scale: 2, default: 0 })
  receivedAmount!: number;

  @Column({ name: 'status', length: 20, default: 'PENDING' })
  status!: string;

  @Column({ name: 'due_date', type: 'date' })
  dueDate!: Date;

  @Column({ name: 'overdue_days', type: 'int', default: 0 })
  overdueDays!: number;

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt!: Date;

  @DeleteDateColumn({ name: 'deleted_at', nullable: true })
  deletedAt?: Date;
}
