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

  @Column({ name: 'modify_no', length: 32, unique: true })
  modifyNo!: string;

  @Column({ name: 'original_material_id', type: 'uuid' })
  originalMaterialId!: string;

  @Column({ name: 'new_material_id', type: 'uuid', nullable: true })
  newMaterialId?: string;

  @Column({ name: 'status', length: 20, default: 'DRAFT' })
  status!: string;

  @Column({ name: 'cost', type: 'numeric', precision: 12, scale: 2, nullable: true })
  cost?: number;

  @Column({ name: 'notes', type: 'text', nullable: true })
  notes?: string;

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt!: Date;

  @DeleteDateColumn({ name: 'deleted_at', nullable: true })
  deletedAt!: Date;
}
