import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  DeleteDateColumn,
  OneToMany,
} from 'typeorm';
import { DisposeOrderItemEntity } from './dispose-order-item.entity';

@Entity('dispose_orders')
export class DisposeOrderEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'dispose_no', length: 32, unique: true })
  disposeNo!: string;

  @Column({ name: 'warehouse_id', type: 'uuid' })
  warehouseId!: string;

  @Column({ name: 'dispose_type', length: 20 })
  disposeType!: string;

  @Column({ name: 'status', length: 20, default: 'DRAFT' })
  status!: string;

  @Column({ name: 'total_amount', type: 'numeric', precision: 12, scale: 2, nullable: true })
  totalAmount?: number;

  @Column({ name: 'notes', type: 'text', nullable: true })
  notes?: string;

  @OneToMany(() => DisposeOrderItemEntity, (item) => item.disposeOrder, {
    cascade: true,
  })
  items!: DisposeOrderItemEntity[];

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt!: Date;

  @DeleteDateColumn({ name: 'deleted_at', nullable: true })
  deletedAt!: Date;
}
