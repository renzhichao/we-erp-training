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

  @Column({ length: 32, unique: true })
  checkNo!: string;

  @Column({ type: 'uuid' })
  warehouseId!: string;

  @ManyToOne(() => WarehouseEntity)
  @JoinColumn({ name: 'warehouse_id' })
  warehouse?: WarehouseEntity;

  @Column({ length: 20, default: 'DRAFT' })
  status!: string;

  @Column({ type: 'int', default: 0 })
  totalItems!: number;

  @Column({ type: 'int', default: 0 })
  checkedItems!: number;

  @Column({ type: 'int', default: 0 })
  matchCount!: number;

  @Column({ type: 'int', default: 0 })
  excessCount!: number;

  @Column({ type: 'int', default: 0 })
  shortageCount!: number;

  @Column({ type: 'text', nullable: true })
  notes?: string;

  @Column({ type: 'timestamp', nullable: true })
  startedAt?: Date;

  @Column({ type: 'timestamp', nullable: true })
  completedAt?: Date;

  @OneToMany(() => StockCheckItemEntity, (item) => item.stockCheck, { cascade: true })
  items?: StockCheckItemEntity[];

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;

  @DeleteDateColumn()
  deletedAt?: Date;
}
