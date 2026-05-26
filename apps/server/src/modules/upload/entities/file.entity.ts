import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  DeleteDateColumn,
} from 'typeorm';

@Entity('files')
export class FileEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ length: 255 })
  filename!: string;

  @Column({ length: 255 })
  originalName!: string;

  @Column({ length: 100 })
  mimeType!: string;

  @Column({ type: 'int' })
  size!: number;

  @Column({ length: 500 })
  path!: string;

  @Column({ length: 500 })
  url!: string;

  @Column({ length: 500, nullable: true })
  thumbnailUrl?: string;

  @Column({ length: 100 })
  bucket!: string;

  @CreateDateColumn()
  createdAt!: Date;

  @DeleteDateColumn()
  deletedAt?: Date;
}
