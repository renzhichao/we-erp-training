import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { VendorEntity } from '../../../base/vendor/entities/vendor.entity';

@Entity('transactions')
export class TransactionEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'transaction_no', length: 32, unique: true })
  transactionNo!: string;

  @Column({ length: 20 })
  type!: string;

  @Column({ type: 'numeric', precision: 12, scale: 2 })
  amount!: number;

  @Column({ length: 10 })
  direction!: string;

  @Column({ name: 'vendor_id', type: 'uuid', nullable: true })
  vendorId?: string;

  @ManyToOne(() => VendorEntity)
  @JoinColumn({ name: 'vendor_id' })
  vendor?: VendorEntity;

  @Column({ name: 'related_type', length: 32, nullable: true })
  relatedType?: string;

  @Column({ name: 'related_id', type: 'uuid', nullable: true })
  relatedId?: string;

  @Column({ type: 'text', nullable: true })
  description?: string;

  @Column({ name: 'transaction_date', type: 'timestamp', default: () => 'NOW()' })
  transactionDate!: Date;

  @CreateDateColumn()
  createdAt!: Date;
}
