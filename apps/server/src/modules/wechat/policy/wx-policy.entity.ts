import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity('wx_policies')
export class WxPolicyEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'policy_no', length: 32 })
  policyNo!: string;

  @Column({ name: 'sale_order_id', type: 'uuid', nullable: true })
  saleOrderId!: string;

  @Column({ name: 'vendor_id', type: 'uuid' })
  vendorId!: string;

  @Column({ name: 'material_id', type: 'uuid', nullable: true })
  materialId!: string;

  @Column({ name: 'material_code', length: 64, nullable: true })
  materialCode!: string;

  @Column({ name: 'material_name', length: 200, nullable: true })
  materialName!: string;

  @Column({ name: 'category_name', length: 100, nullable: true })
  categoryName!: string;

  @Column({ name: 'weight', type: 'numeric', precision: 12, scale: 4, nullable: true })
  weight!: number;

  @Column({ name: 'sale_price', type: 'numeric', precision: 12, scale: 2, nullable: true })
  salePrice!: number;

  @Column({ name: 'purchase_date', type: 'date', nullable: true })
  purchaseDate!: string;

  @Column({ name: 'warranty_period', type: 'int', default: 12 })
  warrantyPeriod!: number;

  @Column({ name: 'warranty_terms', type: 'text', nullable: true })
  warrantyTerms!: string;

  @Column({ name: 'warranty_expiry', type: 'date', nullable: true })
  warrantyExpiry!: string;

  @Column({ name: 'qr_code_url', type: 'text', nullable: true })
  qrCodeUrl!: string;

  @Column({ name: 'verify_url', type: 'text', nullable: true })
  verifyUrl!: string;

  @Column({ name: 'status', length: 20, default: 'ACTIVE' })
  status!: string;

  @Column({ name: 'void_reason', type: 'text', nullable: true })
  voidReason!: string;

  @Column({ name: 'voided_by', type: 'uuid', nullable: true })
  voidedBy?: string;

  @Column({ name: 'voided_at', type: 'timestamp', nullable: true })
  voidedAt?: Date;

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt!: Date;
}
