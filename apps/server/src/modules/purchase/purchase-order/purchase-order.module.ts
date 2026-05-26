import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { OrderNoGenerator } from '../../../common/services/order-no-generator';
import { PurchaseOrderEntity } from './entities/purchase-order.entity';
import { PurchaseOrderItemEntity } from './entities/purchase-order-item.entity';
import { PurchaseOrderController } from './purchase-order.controller';
import { PurchaseOrderService } from './purchase-order.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([PurchaseOrderEntity, PurchaseOrderItemEntity]),
  ],
  controllers: [PurchaseOrderController],
  providers: [PurchaseOrderService, OrderNoGenerator],
  exports: [PurchaseOrderService],
})
export class PurchaseOrderModule {}
