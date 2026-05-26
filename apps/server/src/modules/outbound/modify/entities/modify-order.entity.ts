import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  DeleteDateColumn,
} from 'typeorm';

@Entity('modify_orders')
export class ModifyOrderEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ length: 32, unique: true })
  modifyNo!: string;

  @Column({ type: 'uuid' })
  originalMaterialId!: string;

  @Column({ type: 'uuid', nullable: true })
  newMaterialId?: string;

  @Column({ length: 20, default: 'DRAFT' })
  status!: string;

  @Column({ type: 'numeric', precision: 12, scale: 2, nullable: true })
  cost?: number;

  @Column({ type: 'text', nullable: true })
  notes?: string;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;

  @DeleteDateColumn()
  deletedAt!: Date;
}
