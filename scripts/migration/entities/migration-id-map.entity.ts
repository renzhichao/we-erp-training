import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  Index,
} from 'typeorm';

@Entity('migration_id_map')
@Index(['oldId', 'tableName'], { unique: true })
@Index(['tableName'])
export class MigrationIdMapEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'old_id', length: 100 })
  oldId!: string;

  @Column({ name: 'new_id' })
  newId!: string;

  @Column({ name: 'table_name', length: 100 })
  tableName!: string;

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;
}