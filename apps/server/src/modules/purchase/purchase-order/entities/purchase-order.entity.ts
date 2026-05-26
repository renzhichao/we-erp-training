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
import { PurchaseOrderItemEntity } from './purchase-order-item.entity';

@Entity('purchase_orders')
export class PurchaseOrderEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ length: 20, unique: true })
  orderNo!: string;

  @Column({ type: 'uuid' })
  vendorId!: string;

  @ManyToOne(() => VendorEntity)
  @JoinColumn({ name: 'vendor_id' })
  vendor!: VendorEntity;

  @Column({ type: 'uuid' })
  warehouseId!: string;

  @ManyToOne(() => WarehouseEntity)
  @JoinColumn({ name: 'warehouse_id' })
  warehouse!: WarehouseEntity;

  @Column({ length: 20, default: 'draft' })
  status!: string;

  @Column({ type: 'numeric', precision: 12, scale: 2, default: 0 })
  totalAmount!: number;

  @Column({ length: 10, default: 'CNY' })
  currency!: string;

  @Column({ type: 'numeric', precision: 10, scale: 4, default: 1 })
  exchangeRate!: number;

  @Column({ type: 'text', nullable: true })
  remark!: string;

  @OneToMany(() => PurchaseOrderItemEntity, (item) => item.order, {
    cascade: true,
  })
  items!: PurchaseOrderItemEntity[];

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;

  @DeleteDateColumn()
  deletedAt!: Date;
}
