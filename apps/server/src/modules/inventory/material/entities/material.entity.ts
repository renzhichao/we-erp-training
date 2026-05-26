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

  @Column({ name: 'material_code', length: 30, unique: true })
  materialCode!: string;

  @Column({ name: 'barcode', length: 50, nullable: true })
  barcode?: string;

  @Column({ name: 'name', length: 100, nullable: true })
  name?: string;

  @Column({ name: 'big_cate_id', type: 'uuid' })
  bigCateId!: string;

  @ManyToOne(() => CategoryEntity, { createForeignKeyConstraints: false })
  @JoinColumn({ name: 'big_cate_id' })
  bigCate!: CategoryEntity;

  @Column({ name: 'small_cate_id', type: 'uuid' })
  smallCateId!: string;

  @ManyToOne(() => CategoryEntity, { createForeignKeyConstraints: false })
  @JoinColumn({ name: 'small_cate_id' })
  smallCate!: CategoryEntity;

  @Column({ name: 'style_id', type: 'uuid', nullable: true })
  styleId?: string;

  @ManyToOne(() => StyleEntity, { nullable: true, createForeignKeyConstraints: false })
  @JoinColumn({ name: 'style_id' })
  style?: StyleEntity;

  @Column({ name: 'warehouse_id', type: 'uuid' })
  warehouseId!: string;

  @ManyToOne(() => WarehouseEntity, { createForeignKeyConstraints: false })
  @JoinColumn({ name: 'warehouse_id' })
  warehouse!: WarehouseEntity;

  @Column({ name: 'quantity', type: 'int', default: 1 })
  quantity!: number;

  @Column({ name: 'weight', type: 'numeric', precision: 12, scale: 3, nullable: true })
  weight?: number;

  @Column({ name: 'gold_weight', type: 'numeric', precision: 12, scale: 3, nullable: true })
  goldWeight?: number;

  @Column({ name: 'stone_weight', type: 'numeric', precision: 12, scale: 3, nullable: true })
  stoneWeight?: number;

  @Column({ name: 'cost_price', type: 'numeric', precision: 14, scale: 2, nullable: true })
  costPrice?: number;

  @Column({ name: 'sale_price', type: 'numeric', precision: 14, scale: 2, nullable: true })
  salePrice?: number;

  @Column({ name: 'tag_price', type: 'numeric', precision: 14, scale: 2, nullable: true })
  tagPrice?: number;

  @Column({ name: 'cert_no', length: 50, nullable: true })
  certNo?: string;

  @Column({ name: 'material', length: 50, nullable: true })
  material?: string;

  @Column({ name: 'location', length: 50, nullable: true })
  location?: string;

  @Column({ name: 'status', length: 20, default: 'in_stock' })
  status!: string;

  @Column({ name: 'image_url', type: 'text', nullable: true })
  imageUrl?: string;

  @Column({ name: 'attributes', type: 'jsonb', nullable: true })
  attributes?: Record<string, any>;

  @Column({ name: 'supplier_id', type: 'uuid', nullable: true })
  supplierId?: string;

  @Column({ name: 'purchase_date', type: 'timestamp', nullable: true })
  purchaseDate?: Date;

  @VersionColumn()
  version!: number;

  @OneToMany(
    () => StockLogEntity,
    (stockLog) => stockLog.material,
  )
  stockLogs!: StockLogEntity[];

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt!: Date;

  @DeleteDateColumn({ name: 'deleted_at', nullable: true })
  deletedAt!: Date;
}

@Entity('stock_logs')
export class StockLogEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'material_id', type: 'uuid' })
  materialId!: string;

  @ManyToOne(() => MaterialEntity, (material) => material.stockLogs)
  @JoinColumn({ name: 'material_id' })
  material!: MaterialEntity;

  @Column({ name: 'action', length: 30 })
  action!: string;

  @Column({ name: 'quantity', type: 'int', default: 0 })
  quantity!: number;

  @Column({ name: 'quantity_before', type: 'int', nullable: true })
  quantityBefore?: number;

  @Column({ name: 'quantity_after', type: 'int', nullable: true })
  quantityAfter?: number;

  @Column({ name: 'before_status', length: 20, nullable: true })
  beforeStatus?: string;

  @Column({ name: 'after_status', length: 20, nullable: true })
  afterStatus?: string;

  @Column({ name: 'warehouse_before', type: 'uuid', nullable: true })
  warehouseBefore?: string;

  @Column({ name: 'warehouse_after', type: 'uuid', nullable: true })
  warehouseAfter?: string;

  @Column({ name: 'price_before', type: 'numeric', precision: 14, scale: 2, nullable: true })
  priceBefore?: number;

  @Column({ name: 'price_after', type: 'numeric', precision: 14, scale: 2, nullable: true })
  priceAfter?: number;

  @Column({ name: 'operator_id', type: 'uuid', nullable: true })
  operatorId?: string;

  @Column({ name: 'remark', type: 'text', nullable: true })
  remark?: string;

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;
}
