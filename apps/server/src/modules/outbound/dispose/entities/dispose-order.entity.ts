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

  @Column({ length: 32, unique: true })
  disposeNo!: string;

  @Column({ type: 'uuid' })
  warehouseId!: string;

  @Column({ length: 20 })
  disposeType!: string;

  @Column({ length: 20, default: 'DRAFT' })
  status!: string;

  @Column({ type: 'numeric', precision: 12, scale: 2, nullable: true })
  totalAmount?: number;

  @Column({ type: 'text', nullable: true })
  notes?: string;

  @OneToMany(() => DisposeOrderItemEntity, (item) => item.disposeOrder, {
    cascade: true,
  })
  items!: DisposeOrderItemEntity[];

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;

  @DeleteDateColumn()
  deletedAt!: Date;
}
