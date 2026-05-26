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

  @Column({ type: 'uuid' })
  disposeOrderId!: string;

  @ManyToOne(() => DisposeOrderEntity, (order) => order.items)
  @JoinColumn({ name: 'dispose_order_id' })
  disposeOrder!: DisposeOrderEntity;

  @Column({ type: 'uuid' })
  materialId!: string;

  @Column({ type: 'int' })
  quantity!: number;

  @Column({ type: 'numeric', precision: 12, scale: 2, nullable: true })
  unitPrice?: number;

  @Column({ type: 'numeric', precision: 12, scale: 2, nullable: true })
  totalPrice?: number;

  @CreateDateColumn()
  createdAt!: Date;
}
