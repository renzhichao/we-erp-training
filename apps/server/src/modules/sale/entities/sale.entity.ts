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
import { VendorEntity } from '../../base/vendor/entities/vendor.entity';
import { WarehouseEntity } from '../../base/warehouse/entities/warehouse.entity';
import { SaleItemEntity } from './sale-item.entity';
import { SalePaymentEntity } from './sale-payment.entity';

@Entity('sales')
export class SaleEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'sale_no', length: 20, unique: true })
  saleNo!: string;

  @Column({ name: 'vendor_id', type: 'uuid' })
  customerId!: string;

  @ManyToOne(() => VendorEntity, { createForeignKeyConstraints: false })
  @JoinColumn({ name: 'vendor_id' })
  customer!: VendorEntity;

  @Column({ name: 'warehouse_id', type: 'uuid' })
  warehouseId!: string;

  @ManyToOne(() => WarehouseEntity, { createForeignKeyConstraints: false })
  @JoinColumn({ name: 'warehouse_id' })
  warehouse!: WarehouseEntity;

  @Column({ name: 'status', length: 20, default: 'draft' })
  status!: string;

  @Column({ name: 'payment_status', length: 20, default: 'unpaid' })
  paymentStatus!: string;

  @Column({ name: 'total_amount', type: 'numeric', precision: 12, scale: 2, default: 0 })
  totalAmount!: number;

  @Column({ name: 'discount_amount', type: 'numeric', precision: 12, scale: 2, default: 0 })
  discount!: number;

  @Column({ name: 'actual_amount', type: 'numeric', precision: 12, scale: 2, default: 0 })
  actualAmount!: number;

  @Column({ name: 'points_earned', type: 'int', default: 0 })
  pointsEarned!: number;

  @Column({ name: 'currency', length: 10, default: 'CNY' })
  currency!: string;

  @Column({ name: 'exchange_rate', type: 'numeric', precision: 10, scale: 4, default: 1 })
  exchangeRate!: number;

  @Column({ name: 'remark', type: 'text', nullable: true })
  remark!: string;

  @OneToMany(() => SaleItemEntity, (item) => item.sale, { cascade: true })
  items!: SaleItemEntity[];

  @OneToMany(() => SalePaymentEntity, (payment) => payment.sale, { cascade: true })
  payments!: SalePaymentEntity[];

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt!: Date;

  @DeleteDateColumn({ name: 'deleted_at', nullable: true })
  deletedAt!: Date;
}
