import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
} from 'typeorm';

@Entity('migration_progress')
@Index(['step'], { unique: true })
@Index(['status'])
export class MigrationProgressEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'step', length: 50, unique: true })
  step!: string;

  @Column({ name: 'status', length: 20, default: 'pending' })
  status!: 'pending' | 'running' | 'completed' | 'failed';

  @Column({ name: 'total_records', type: 'int', nullable: true })
  totalRecords?: number;

  @Column({ name: 'processed_records', type: 'int', default: 0 })
  processedRecords!: number;

  @Column({ name: 'failed_records', type: 'int', default: 0 })
  failedRecords!: number;

  @Column({ name: 'started_at', type: 'timestamp', nullable: true })
  startedAt?: Date;

  @Column({ name: 'completed_at', type: 'timestamp', nullable: true })
  completedAt?: Date;

  @Column({ name: 'error_message', type: 'text', nullable: true })
  errorMessage?: string;

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt!: Date;
}