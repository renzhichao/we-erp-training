import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity('mobile_binds')
export class MobileBindEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'openid', length: 100 })
  openid!: string;

  @Column({ name: 'phone', length: 20 })
  phone!: string;

  @Column({ name: 'vendor_id', type: 'uuid', nullable: true })
  vendorId!: string;

  @Column({ name: 'status', length: 20, default: 'ACTIVE' })
  status!: string;

  @Column({ name: 'bind_at', type: 'timestamp', default: () => 'NOW()' })
  bindAt!: Date;

  @Column({ name: 'unbind_at', type: 'timestamp', nullable: true })
  unbindAt!: Date;

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt!: Date;
}
