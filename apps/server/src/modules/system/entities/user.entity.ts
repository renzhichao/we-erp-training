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

  @Column({ length: 50, unique: true })
  username!: string;

  @Column({ length: 255 })
  password!: string;

  @Column({ length: 50, nullable: true })
  realName!: string;

  @Column({ length: 20, nullable: true })
  phone!: string;

  @Column({ length: 100, nullable: true })
  email!: string;

  @Column({ length: 500, nullable: true })
  avatar!: string;

  @Column({ type: 'uuid', nullable: true })
  orgId!: string;

  @ManyToOne(() => OrganizationEntity, { nullable: true })
  @JoinColumn({ name: 'org_id' })
  organization!: OrganizationEntity;

  @Column({ length: 20, default: 'active' })
  status!: string;

  @Column({ type: 'timestamp', nullable: true })
  lastLoginAt!: Date;

  @Column({ length: 50, nullable: true })
  lastLoginIp!: string;

  @Column({ default: 0 })
  loginFailCount!: number;

  @Column({ type: 'timestamp', nullable: true })
  lockedUntil!: Date;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;

  @DeleteDateColumn()
  deletedAt!: Date;

  @ManyToMany(() => RoleEntity)
  @JoinTable({
    name: 'user_roles',
    joinColumn: { name: 'user_id', referencedColumnName: 'id' },
    inverseJoinColumn: { name: 'role_id' },
  })
  roles!: RoleEntity[];
}
