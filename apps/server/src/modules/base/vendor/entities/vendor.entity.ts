import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  DeleteDateColumn,
} from 'typeorm';

@Entity('vendors')
export class VendorEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'name', length: 100 })
  name!: string;

  @Column({ name: 'code', length: 50, unique: true })
  code!: string;

  @Column({ name: 'type', length: 20 })
  type!: string;

  @Column({ name: 'contact_person', length: 50, nullable: true })
  contactPerson!: string;

  @Column({ name: 'phone', length: 20, nullable: true })
  phone!: string;

  @Column({ name: 'email', length: 100, nullable: true })
  email!: string;

  @Column({ name: 'address', type: 'text', nullable: true })
  address!: string;

  @Column({ name: 'id_card', length: 50, nullable: true })
  idCard!: string;

  @Column({ name: 'body_data', type: 'jsonb', nullable: true })
  bodyData!: Record<string, any>;

  @Column({ name: 'points_balance', default: 0 })
  pointsBalance!: number;

  @Column({ name: 'points_total', default: 0 })
  pointsTotal!: number;

  @Column({ name: 'level', length: 20, default: 'normal' })
  level!: string;

  @Column({ name: 'remark', type: 'text', nullable: true })
  remark!: string;

  @Column({ name: 'status', length: 20, default: 'active' })
  status!: string;

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt!: Date;

  @DeleteDateColumn({ name: 'deleted_at', nullable: true })
  deletedAt!: Date;
}
