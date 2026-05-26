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

  @Column({ type: 'uuid', nullable: true })
  userId!: string;

  @Column({ length: 50, nullable: true })
  username!: string;

  @Column({ type: 'timestamp', default: () => 'NOW()' })
  loginTime!: Date;

  @Column({ length: 50, nullable: true })
  ip!: string;

  @Column({ type: 'text', nullable: true })
  userAgent!: string;

  @Column({ length: 20 })
  status!: string;

  @Column({ length: 200, nullable: true })
  failReason!: string;

  @CreateDateColumn()
  createdAt!: Date;
}
