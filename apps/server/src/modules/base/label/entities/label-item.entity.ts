import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { LabelEntity } from './label.entity';

@Entity('label_items')
export class LabelItemEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'label_id' })
  labelId!: string;

  @ManyToOne(() => LabelEntity, (label) => label.items)
  @JoinColumn({ name: 'label_id' })
  label!: LabelEntity;

  @Column({ name: 'material_id', nullable: true })
  materialId!: string;

  @Column({ name: 'batch_no', length: 64, nullable: true })
  batchNo!: string;

  @Column({ name: 'content', type: 'jsonb' })
  content!: Record<string, any>;

  @Column({ name: 'print_count', default: 0 })
  printCount!: number;

  @Column({ name: 'last_printed_at', nullable: true })
  lastPrintedAt!: Date;

  @Column({ name: 'status', length: 20, default: 'pending' })
  status!: 'pending' | 'printed' | 'cancelled';

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt!: Date;
}