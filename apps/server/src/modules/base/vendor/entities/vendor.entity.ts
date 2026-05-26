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

  @Column({ length: 100 })
  name!: string;

  @Column({ length: 50, unique: true })
  code!: string;

  @Column({ length: 20 })
  type!: string;

  @Column({ length: 50, nullable: true })
  contactPerson!: string;

  @Column({ length: 20, nullable: true })
  phone!: string;

  @Column({ length: 100, nullable: true })
  email!: string;

  @Column({ type: 'text', nullable: true })
  address!: string;

  @Column({ length: 50, nullable: true })
  idCard!: string;

  @Column({ type: 'jsonb', nullable: true })
  bodyData!: Record<string, any>;

  @Column({ default: 0 })
  pointsBalance!: number;

  @Column({ default: 0 })
  pointsTotal!: number;

  @Column({ length: 20, default: 'normal' })
  level!: string;

  @Column({ type: 'text', nullable: true })
  remark!: string;

  @Column({ length: 20, default: 'active' })
  status!: string;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;

  @DeleteDateColumn()
  deletedAt!: Date;
}
