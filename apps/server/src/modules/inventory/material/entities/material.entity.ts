import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  DeleteDateColumn,
  VersionColumn,
  ManyToOne,
  OneToMany,
  JoinColumn,
} from 'typeorm';
import { CategoryEntity } from '../../../../modules/base/category/entities/category.entity';
import { StyleEntity } from '../../../../modules/base/style/entities/style.entity';
import { WarehouseEntity } from '../../../../modules/base/warehouse/entities/warehouse.entity';

@Entity('materials')
export class MaterialEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ length: 30, unique: true })
  materialCode!: string;

  @Column({ length: 50, nullable: true })
  barcode?: string;

  @Column({ length: 100, nullable: true })
  name?: string;

  @Column({ type: 'uuid' })
  bigCateId!: string;

  @ManyToOne(() => CategoryEntity)
  @JoinColumn({ name: 'big_cate_id' })
  bigCate!: CategoryEntity;

  @Column({ type: 'uuid' })
  smallCateId!: string;

  @ManyToOne(() => CategoryEntity)
  @JoinColumn({ name: 'small_cate_id' })
  smallCate!: CategoryEntity;

  @Column({ type: 'uuid', nullable: true })
  styleId?: string;

  @ManyToOne(() => StyleEntity, { nullable: true })
  @JoinColumn({ name: 'style_id' })
  style?: StyleEntity;

  @Column({ type: 'uuid' })
  warehouseId!: string;

  @ManyToOne(() => WarehouseEntity)
  @JoinColumn({ name: 'warehouse_id' })
  warehouse!: WarehouseEntity;

  @Column({ type: 'int', default: 1 })
  quantity!: number;

  @Column({ type: 'numeric', precision: 12, scale: 3, nullable: true })
  weight?: number;

  @Column({ type: 'numeric', precision: 12, scale: 3, nullable: true })
  goldWeight?: number;

  @Column({ type: 'numeric', precision: 12, scale: 3, nullable: true })
  stoneWeight?: number;

  @Column({ type: 'numeric', precision: 14, scale: 2, nullable: true })
  costPrice?: number;

  @Column({ type: 'numeric', precision: 14, scale: 2, nullable: true })
  salePrice?: number;

  @Column({ type: 'numeric', precision: 14, scale: 2, nullable: true })
  tagPrice?: number;

  @Column({ length: 50, nullable: true })
  certNo?: string;

  @Column({ length: 50, nullable: true })
  material?: string;

  @Column({ length: 50, nullable: true })
  location?: string;

  @Column({ length: 20, default: 'in_stock' })
  status!: string;

  @Column({ type: 'text', nullable: true })
  imageUrl?: string;

  @Column({ type: 'jsonb', nullable: true })
  attributes?: Record<string, any>;

  @Column({ type: 'uuid', nullable: true })
  supplierId?: string;

  @Column({ type: 'timestamp', nullable: true })
  purchaseDate?: Date;

  @VersionColumn()
  version!: number;

  @OneToMany(
    () => StockLogEntity,
    (stockLog) => stockLog.material,
  )
  stockLogs!: StockLogEntity[];

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;

  @DeleteDateColumn()
  deletedAt!: Date;
}

@Entity('stock_logs')
export class StockLogEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'uuid' })
  materialId!: string;

  @ManyToOne(() => MaterialEntity, (material) => material.stockLogs)
  @JoinColumn({ name: 'material_id' })
  material!: MaterialEntity;

  @Column({ length: 30 })
  action!: string;

  @Column({ type: 'int', default: 0 })
  quantity!: number;

  @Column({ type: 'int', nullable: true })
  quantityBefore?: number;

  @Column({ type: 'int', nullable: true })
  quantityAfter?: number;

  @Column({ length: 20, nullable: true })
  beforeStatus?: string;

  @Column({ length: 20, nullable: true })
  afterStatus?: string;

  @Column({ type: 'uuid', nullable: true })
  warehouseBefore?: string;

  @Column({ type: 'uuid', nullable: true })
  warehouseAfter?: string;

  @Column({ type: 'numeric', precision: 14, scale: 2, nullable: true })
  priceBefore?: number;

  @Column({ type: 'numeric', precision: 14, scale: 2, nullable: true })
  priceAfter?: number;

  @Column({ type: 'uuid', nullable: true })
  operatorId?: string;

  @Column({ type: 'text', nullable: true })
  remark?: string;

  @CreateDateColumn()
  createdAt!: Date;
}
