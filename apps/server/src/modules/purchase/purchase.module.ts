import { Module } from '@nestjs/common';
import { PurchaseOrderModule } from './purchase-order/purchase-order.module';
import { InboundOrderModule } from './inbound-order/inbound-order.module';

@Module({
  imports: [PurchaseOrderModule, InboundOrderModule],
  exports: [PurchaseOrderModule, InboundOrderModule],
})
export class PurchaseModule {}
