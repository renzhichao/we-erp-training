import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
} from 'typeorm';

@Entity('point_events')
export class PointEventEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'vendor_id', type: 'uuid' })
  vendorId!: string;

  @Column({ name: 'type', length: 20 })
  type!: string;

  @Column({ name: 'points', type: 'int' })
  points!: number;

  @Column({ name: 'balance_after', type: 'int' })
  balanceAfter!: number;

  @Column({ name: 'source_type', length: 30, nullable: true })
  sourceType!: string;

  @Column({ name: 'source_id', type: 'uuid', nullable: true })
  sourceId!: string;

  @Column({ name: 'remark', type: 'text', nullable: true })
  remark!: string;

  @Column({ name: 'created_by', type: 'uuid', nullable: true })
  createdBy!: string;

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;
}
