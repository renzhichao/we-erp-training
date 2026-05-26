import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { OrderNoGenerator } from '../../../common/services/order-no-generator';
import { MaterialEntity, StockLogEntity } from '../../inventory/material/entities/material.entity';
import { DisposeOrderEntity } from './entities/dispose-order.entity';
import { DisposeOrderItemEntity } from './entities/dispose-order-item.entity';
import { DisposeOrderController } from './dispose-order.controller';
import { DisposeOrderService } from './dispose-order.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      DisposeOrderEntity,
      DisposeOrderItemEntity,
      MaterialEntity,
      StockLogEntity,
    ]),
  ],
  controllers: [DisposeOrderController],
  providers: [DisposeOrderService, OrderNoGenerator],
  exports: [DisposeOrderService],
})
export class DisposeOrderModule {}
