import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { StockCheckEntity } from './stock-check.entity';
import { MaterialEntity } from '../../material/entities/material.entity';

@Entity('stock_check_items')
export class StockCheckItemEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'stock_check_id', type: 'uuid' })
  stockCheckId!: string;

  @ManyToOne(() => StockCheckEntity, (check) => check.items)
  @JoinColumn({ name: 'stock_check_id' })
  stockCheck?: StockCheckEntity;

  @Column({ name: 'material_id', type: 'uuid' })
  materialId!: string;

  @ManyToOne(() => MaterialEntity)
  @JoinColumn({ name: 'material_id' })
  material?: MaterialEntity;

  @Column({ name: 'system_quantity', type: 'int', default: 0 })
  systemQuantity!: number;

  @Column({ name: 'actual_quantity', type: 'int', default: 0 })
  actualQuantity!: number;

  @Column({ name: 'difference', type: 'int', default: 0 })
  difference!: number;

  @Column({ name: 'status', length: 20, default: 'PENDING' })
  status!: string;

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt!: Date;
}
