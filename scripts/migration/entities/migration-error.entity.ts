import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  Index,
} from 'typeorm';

@Entity('migration_errors')
@Index(['tableName'])
@Index(['step'])
export class MigrationErrorEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'table_name', length: 100 })
  tableName!: string;

  @Column({ name: 'old_id', length: 100, nullable: true })
  oldId?: string;

  @Column({ name: 'error_message', type: 'text' })
  errorMessage!: string;

  @Column({ name: 'error_stack', type: 'text', nullable: true })
  errorStack?: string;

  @Column({ name: 'error_data', type: 'jsonb', nullable: true })
  errorData?: any;

  @Column({ name: 'step', length: 50 })
  step!: string;

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;
}