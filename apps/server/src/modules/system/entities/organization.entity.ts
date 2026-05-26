import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  DeleteDateColumn,
  ManyToOne,
  JoinColumn,
} from 'typeorm';

@Entity('organizations')
export class OrganizationEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'name', length: 100 })
  name!: string;

  @Column({ name: 'code', length: 50, unique: true })
  code!: string;

  @Column({ name: 'parent_id', type: 'uuid', nullable: true })
  parentId!: string;

  @ManyToOne(() => OrganizationEntity, { nullable: true })
  @JoinColumn({ name: 'parent_id' })
  parent!: OrganizationEntity;

  @Column({ name: 'type', length: 20, default: 'department' })
  type!: string;

  @Column({ name: 'status', length: 20, default: 'active' })
  status!: string;

  @Column({ name: 'sort_order', default: 0 })
  sortOrder!: number;

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt!: Date;

  @DeleteDateColumn({ name: 'deleted_at', nullable: true })
  deletedAt!: Date;
}
