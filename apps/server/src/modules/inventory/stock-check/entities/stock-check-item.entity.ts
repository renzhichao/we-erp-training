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

  @Column({ type: 'uuid' })
  stockCheckId!: string;

  @ManyToOne(() => StockCheckEntity, (check) => check.items)
  @JoinColumn({ name: 'stock_check_id' })
  stockCheck?: StockCheckEntity;

  @Column({ type: 'uuid' })
  materialId!: string;

  @ManyToOne(() => MaterialEntity)
  @JoinColumn({ name: 'material_id' })
  material?: MaterialEntity;

  @Column({ type: 'int', default: 0 })
  systemQuantity!: number;

  @Column({ type: 'int', default: 0 })
  actualQuantity!: number;

  @Column({ type: 'int', default: 0 })
  difference!: number;

  @Column({ length: 20, default: 'PENDING' })
  status!: string;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;
}
