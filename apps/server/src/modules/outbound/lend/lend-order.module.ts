import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { OrderNoGenerator } from '../../../common/services/order-no-generator';
import { MaterialEntity, StockLogEntity } from '../../inventory/material/entities/material.entity';
import { LendOrderEntity } from './entities/lend-order.entity';
import { LendOrderItemEntity } from './entities/lend-order-item.entity';
import { LendOrderController } from './lend-order.controller';
import { LendOrderService } from './lend-order.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      LendOrderEntity,
      LendOrderItemEntity,
      MaterialEntity,
      StockLogEntity,
    ]),
  ],
  controllers: [LendOrderController],
  providers: [LendOrderService, OrderNoGenerator],
  exports: [LendOrderService],
})
export class LendOrderModule {}
