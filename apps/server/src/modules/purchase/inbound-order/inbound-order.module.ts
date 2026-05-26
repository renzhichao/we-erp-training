import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { OrderNoGenerator } from '../../../common/services/order-no-generator';
import { InboundOrderEntity, InboundOrderItemEntity } from './entities/inbound-order.entity';
import { PurchaseOrderEntity } from '../purchase-order/entities/purchase-order.entity';
import { PurchaseOrderItemEntity } from '../purchase-order/entities/purchase-order-item.entity';
import { InboundOrderController } from './inbound-order.controller';
import { InboundOrderService } from './inbound-order.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      InboundOrderEntity,
      InboundOrderItemEntity,
      PurchaseOrderEntity,
      PurchaseOrderItemEntity,
    ]),
  ],
  controllers: [InboundOrderController],
  providers: [InboundOrderService, OrderNoGenerator],
  exports: [InboundOrderService],
})
export class InboundOrderModule {}
