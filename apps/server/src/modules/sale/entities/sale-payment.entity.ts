import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { SaleEntity } from './sale.entity';

@Entity('sale_payments')
export class SalePaymentEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'sale_id', type: 'uuid' })
  saleId!: string;

  @ManyToOne(() => SaleEntity, (sale) => sale.payments)
  @JoinColumn({ name: 'sale_id' })
  sale!: SaleEntity;

  @Column({ name: 'amount', type: 'numeric', precision: 12, scale: 2 })
  amount!: number;

  @Column({ name: 'method', length: 20 })
  paymentMethod!: string;

  @Column({ name: 'payment_date', type: 'timestamp', nullable: true })
  paymentDate!: Date;

  @Column({ name: 'remark', type: 'text', nullable: true })
  remark!: string;

  @Column({ name: 'created_by', type: 'uuid', nullable: true })
  createdBy!: string;

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;
}
