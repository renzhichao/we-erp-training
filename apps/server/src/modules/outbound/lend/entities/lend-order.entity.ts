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
import { LendOrderItemEntity } from './lend-order-item.entity';

@Entity('lend_orders')
export class LendOrderEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ length: 32, unique: true })
  lendNo!: string;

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

  @Column({ length: 20, default: 'DRAFT' })
  status!: string;

  @Column({ name: 'expected_return_date', type: 'date', nullable: true })
  expectedReturnDate?: Date;

  @Column({ name: 'actual_return_date', type: 'date', nullable: true })
  actualReturnDate?: Date;

  @Column({ name: 'total_quantity', type: 'int', default: 0 })
  totalQuantity!: number;

  @Column({ name: 'returned_quantity', type: 'int', default: 0 })
  returnedQuantity!: number;

  @Column({ type: 'text', nullable: true })
  notes?: string;

  @OneToMany(() => LendOrderItemEntity, (item) => item.order, {
    cascade: true,
  })
  items!: LendOrderItemEntity[];

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;

  @DeleteDateColumn()
  deletedAt!: Date;
}
