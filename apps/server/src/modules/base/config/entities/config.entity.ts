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

  @Column({ length: 100, unique: true })
  key!: string;

  @Column({ type: 'text', nullable: true })
  value!: string;

  @Column({ length: 50, nullable: true })
  groupName!: string;

  @Column({ length: 100, nullable: true })
  label!: string;

  @Column({ length: 20, nullable: true })
  type!: string;

  @Column({ type: 'jsonb', nullable: true })
  options!: Record<string, any>;

  @Column({ default: 0 })
  sortOrder!: number;

  @Column({ type: 'text', nullable: true })
  remark!: string;

  @Column({ length: 20, default: 'active' })
  status!: string;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;
}
