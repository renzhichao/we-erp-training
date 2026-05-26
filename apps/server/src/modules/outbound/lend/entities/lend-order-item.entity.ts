import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  CreateDateColumn,
} from 'typeorm';
import { MaterialEntity } from '../../../inventory/material/entities/material.entity';
import { LendOrderEntity } from './lend-order.entity';

@Entity('lend_order_items')
export class LendOrderItemEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'lend_order_id', type: 'uuid' })
  lendOrderId!: string;

  @ManyToOne(() => LendOrderEntity, (order) => order.items)
  @JoinColumn({ name: 'lend_order_id' })
  order!: LendOrderEntity;

  @Column({ name: 'material_id', type: 'uuid' })
  materialId!: string;

  @ManyToOne(() => MaterialEntity)
  @JoinColumn({ name: 'material_id' })
  material!: MaterialEntity;

  @Column({ name: 'quantity', type: 'int' })
  quantity!: number;

  @Column({ name: 'returned_quantity', type: 'int', default: 0 })
  returnedQuantity!: number;

  @Column({ name: 'sold_quantity', type: 'int', default: 0 })
  soldQuantity!: number;

  @Column({ name: 'sale_order_id', type: 'uuid', nullable: true })
  saleOrderId?: string;

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;
}
