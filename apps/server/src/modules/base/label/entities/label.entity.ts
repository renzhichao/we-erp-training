import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  DeleteDateColumn,
  ManyToOne,
  OneToMany,
  JoinColumn,
} from 'typeorm';
import { UserEntity } from '../../../system/entities/user.entity';
import { LabelItemEntity } from './label-item.entity';

@Entity('labels')
export class LabelEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'name', length: 100 })
  name!: string;

  @Column({ name: 'type', length: 50 })
  type!: string;

  @Column({ name: 'content_template', type: 'text' })
  contentTemplate!: string;

  @Column({ name: 'variables', type: 'jsonb', nullable: true })
  variables!: Record<string, string>;

  @Column({ name: 'width', type: 'numeric', precision: 10, scale: 2, nullable: true })
  width!: number;

  @Column({ name: 'height', type: 'numeric', precision: 10, scale: 2, nullable: true })
  height!: number;

  @Column({ name: 'orientation', length: 10, default: 'portrait' })
  orientation!: 'portrait' | 'landscape';

  @Column({ name: 'status', length: 20, default: 'active' })
  status!: 'active' | 'inactive';

  @Column({ name: 'remark', type: 'text', nullable: true })
  remark!: string;

  @Column({ name: 'created_by', nullable: true })
  createdBy!: string;

  @ManyToOne(() => UserEntity, { nullable: true })
  @JoinColumn({ name: 'created_by' })
  creator!: UserEntity;

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt!: Date;

  @DeleteDateColumn({ name: 'deleted_at', nullable: true })
  deletedAt!: Date;

  @OneToMany(() => LabelItemEntity, (item) => item.label)
  items!: LabelItemEntity[];
}