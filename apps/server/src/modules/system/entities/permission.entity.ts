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

@Entity('permissions')
export class PermissionEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ length: 100, unique: true })
  code!: string;

  @Column({ length: 100 })
  name!: string;

  @Column({ length: 50 })
  module!: string;

  @Column({ length: 20 })
  type!: string;

  @Column({ type: 'uuid', nullable: true })
  parentId!: string;

  @ManyToOne(() => PermissionEntity, { nullable: true })
  @JoinColumn({ name: 'parent_id' })
  parent!: PermissionEntity;

  @Column({ default: 0 })
  sortOrder!: number;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;

  @DeleteDateColumn()
  deletedAt!: Date;
}
