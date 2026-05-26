import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  CreateDateColumn,
} from 'typeorm';
import { WxExchangeEntity } from './wx-exchange.entity';

@Entity('wx_exchange_items')
export class WxExchangeItemEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'exchange_id', type: 'uuid' })
  exchangeId!: string;

  @ManyToOne(() => WxExchangeEntity, (exchange) => exchange.items)
  @JoinColumn({ name: 'exchange_id' })
  exchange!: WxExchangeEntity;

  @Column({ name: 'material_id', type: 'uuid', nullable: true })
  materialId!: string;

  @Column({ name: 'product_name', length: 200 })
  productName!: string;

  @Column({ name: 'points', type: 'int' })
  points!: number;

  @Column({ name: 'quantity', type: 'int', default: 1 })
  quantity!: number;

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;
}
