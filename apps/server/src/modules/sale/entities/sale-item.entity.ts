import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { MaterialEntity } from '../../inventory/material/entities/material.entity';
import { SaleEntity } from './sale.entity';

@Entity('sale_items')
export class SaleItemEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'sale_id', type: 'uuid' })
  saleId!: string;

  @ManyToOne(() => SaleEntity, (sale) => sale.items)
  @JoinColumn({ name: 'sale_id' })
  sale!: SaleEntity;

  @Column({ name: 'material_id', type: 'uuid' })
  materialId!: string;

  @ManyToOne(() => MaterialEntity)
  @JoinColumn({ name: 'material_id' })
  material!: MaterialEntity;

  @Column({ name: 'price', type: 'numeric', precision: 12, scale: 2 })
  salePrice!: number;

  @Column({ name: 'discount', type: 'numeric', precision: 5, scale: 2, default: 100 })
  discount!: number;

  @Column({ name: 'actual_price', type: 'numeric', precision: 12, scale: 2 })
  actualPrice!: number;

  @Column({ name: 'remark', type: 'text', nullable: true })
  remark!: string;
}
