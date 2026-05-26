import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  DeleteDateColumn,
  OneToMany,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { StockCheckItemEntity } from './stock-check-item.entity';
import { WarehouseEntity } from '../../../base/warehouse/entities/warehouse.entity';

@Entity('stock_checks')
export class StockCheckEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'check_no', length: 32, unique: true })
  checkNo!: string;

  @Column({ name: 'warehouse_id', type: 'uuid' })
  warehouseId!: string;

  @ManyToOne(() => WarehouseEntity)
  @JoinColumn({ name: 'warehouse_id' })
  warehouse?: WarehouseEntity;

  @Column({ name: 'status', length: 20, default: 'DRAFT' })
  status!: string;

  @Column({ name: 'total_items', type: 'int', default: 0 })
  totalItems!: number;

  @Column({ name: 'checked_items', type: 'int', default: 0 })
  checkedItems!: number;

  @Column({ name: 'match_count', type: 'int', default: 0 })
  matchCount!: number;

  @Column({ name: 'excess_count', type: 'int', default: 0 })
  excessCount!: number;

  @Column({ name: 'shortage_count', type: 'int', default: 0 })
  shortageCount!: number;

  @Column({ name: 'notes', type: 'text', nullable: true })
  notes?: string;

  @Column({ name: 'started_at', type: 'timestamp', nullable: true })
  startedAt?: Date;

  @Column({ name: 'completed_at', type: 'timestamp', nullable: true })
  completedAt?: Date;

  @OneToMany(() => StockCheckItemEntity, (item) => item.stockCheck, { cascade: true })
  items?: StockCheckItemEntity[];

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt!: Date;

  @DeleteDateColumn({ name: 'deleted_at', nullable: true })
  deletedAt?: Date;
}
