import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { OrderNoGenerator } from '../../../common/services/order-no-generator';
import { MaterialEntity, StockLogEntity } from '../../inventory/material/entities/material.entity';
import { ModifyOrderEntity } from './entities/modify-order.entity';
import { ModifyOrderController } from './modify-order.controller';
import { ModifyOrderService } from './modify-order.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      ModifyOrderEntity,
      MaterialEntity,
      StockLogEntity,
    ]),
  ],
  controllers: [ModifyOrderController],
  providers: [ModifyOrderService, OrderNoGenerator],
  exports: [ModifyOrderService],
})
export class ModifyOrderModule {}
