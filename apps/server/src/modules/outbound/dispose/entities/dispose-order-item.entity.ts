import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { DisposeOrderEntity } from './dispose-order.entity';

@Entity('dispose_order_items')
export class DisposeOrderItemEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'dispose_order_id', type: 'uuid' })
  disposeOrderId!: string;

  @ManyToOne(() => DisposeOrderEntity, (order) => order.items)
  @JoinColumn({ name: 'dispose_order_id' })
  disposeOrder!: DisposeOrderEntity;

  @Column({ name: 'material_id', type: 'uuid' })
  materialId!: string;

  @Column({ name: 'quantity', type: 'int' })
  quantity!: number;

  @Column({ name: 'unit_price', type: 'numeric', precision: 12, scale: 2, nullable: true })
  unitPrice?: number;

  @Column({ name: 'total_price', type: 'numeric', precision: 12, scale: 2, nullable: true })
  totalPrice?: number;

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;
}
