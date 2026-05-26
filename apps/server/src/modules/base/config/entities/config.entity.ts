import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity('configs')
export class ConfigEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'key', length: 100, unique: true })
  key!: string;

  @Column({ name: 'value', type: 'text', nullable: true })
  value!: string;

  @Column({ name: 'group_name', length: 50, nullable: true })
  groupName!: string;

  @Column({ name: 'label', length: 100, nullable: true })
  label!: string;

  @Column({ name: 'type', length: 20, nullable: true })
  type!: string;

  @Column({ name: 'options', type: 'jsonb', nullable: true })
  options!: Record<string, any>;

  @Column({ name: 'sort_order', default: 0 })
  sortOrder!: number;

  @Column({ name: 'remark', type: 'text', nullable: true })
  remark!: string;

  @Column({ name: 'status', length: 20, default: 'active' })
  status!: string;

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt!: Date;
}
