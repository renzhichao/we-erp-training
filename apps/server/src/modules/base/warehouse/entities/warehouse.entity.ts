import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  DeleteDateColumn,
} from 'typeorm';

@Entity('warehouses')
export class WarehouseEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'name', length: 100 })
  name!: string;

  @Column({ name: 'code', length: 50, unique: true })
  code!: string;

  @Column({ name: 'address', type: 'text', nullable: true })
  address!: string;

  @Column({ name: 'manager', length: 50, nullable: true })
  manager!: string;

  @Column({ name: 'phone', length: 20, nullable: true })
  phone!: string;

  @Column({ name: 'status', length: 20, default: 'active' })
  status!: string;

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt!: Date;

  @DeleteDateColumn({ name: 'deleted_at', nullable: true })
  deletedAt!: Date;
}
