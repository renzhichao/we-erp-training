import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
} from 'typeorm';

@Entity('login_logs')
export class LoginLogEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'user_id', type: 'uuid', nullable: true })
  userId!: string;

  @Column({ name: 'username', length: 50, nullable: true })
  username!: string;

  @Column({ name: 'login_time', type: 'timestamp', default: () => 'NOW()' })
  loginTime!: Date;

  @Column({ name: 'ip', length: 50, nullable: true })
  ip!: string;

  @Column({ name: 'user_agent', type: 'text', nullable: true })
  userAgent!: string;

  @Column({ name: 'status', length: 20 })
  status!: string;

  @Column({ name: 'fail_reason', length: 200, nullable: true })
  failReason!: string;

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;
}
