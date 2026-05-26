import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  DeleteDateColumn,
  ManyToOne,
  JoinColumn,
  ManyToMany,
  JoinTable,
} from 'typeorm';
import { OrganizationEntity } from './organization.entity';
import { RoleEntity } from './role.entity';

@Entity('users')
export class UserEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'username', length: 50, unique: true })
  username!: string;

  @Column({ name: 'password', length: 255 })
  password!: string;

  @Column({ name: 'real_name', length: 50, nullable: true })
  realName!: string;

  @Column({ name: 'phone', length: 20, nullable: true })
  phone!: string;

  @Column({ name: 'email', length: 100, nullable: true })
  email!: string;

  @Column({ name: 'avatar', length: 500, nullable: true })
  avatar!: string;

  @Column({ name: 'org_id', type: 'uuid', nullable: true })
  orgId!: string;

  @ManyToOne(() => OrganizationEntity, { nullable: true })
  @JoinColumn({ name: 'org_id' })
  organization!: OrganizationEntity;

  @Column({ name: 'status', length: 20, default: 'active' })
  status!: string;

  @Column({ name: 'last_login_at', type: 'timestamp', nullable: true })
  lastLoginAt!: Date;

  @Column({ name: 'last_login_ip', length: 50, nullable: true })
  lastLoginIp!: string;

  @Column({ name: 'login_fail_count', default: 0 })
  loginFailCount!: number;

  @Column({ name: 'locked_until', type: 'timestamp', nullable: true })
  lockedUntil!: Date;

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt!: Date;

  @DeleteDateColumn({ name: 'deleted_at', nullable: true })
  deletedAt!: Date;

  @ManyToMany(() => RoleEntity)
  @JoinTable({
    name: 'user_roles',
    joinColumn: { name: 'user_id', referencedColumnName: 'id' },
    inverseJoinColumn: { name: 'role_id' },
  })
  roles!: RoleEntity[];
}
