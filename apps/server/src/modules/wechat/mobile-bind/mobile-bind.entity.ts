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

  @Column({ length: 100 })
  openid!: string;

  @Column({ length: 20 })
  phone!: string;

  @Column({ name: 'vendor_id', type: 'uuid', nullable: true })
  vendorId!: string;

  @Column({ length: 20, default: 'ACTIVE' })
  status!: string;

  @Column({ name: 'bind_at', type: 'timestamp', default: () => 'NOW()' })
  bindAt!: Date;

  @Column({ name: 'unbind_at', type: 'timestamp', nullable: true })
  unbindAt!: Date;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;
}
