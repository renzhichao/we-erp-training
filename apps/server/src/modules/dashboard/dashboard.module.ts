import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SaleEntity } from '../sale/entities/sale.entity';
import { SaleItemEntity } from '../sale/entities/sale-item.entity';
import { MaterialEntity, StockLogEntity } from '../inventory/material/entities/material.entity';
import { PurchaseOrderEntity } from '../purchase/purchase-order/entities/purchase-order.entity';
import { InboundOrderEntity } from '../purchase/inbound-order/entities/inbound-order.entity';
import { CategoryEntity } from '../base/category/entities/category.entity';
import { DashboardController } from './dashboard.controller';
import { DashboardService } from './dashboard.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      SaleEntity,
      SaleItemEntity,
      MaterialEntity,
      StockLogEntity,
      PurchaseOrderEntity,
      InboundOrderEntity,
      CategoryEntity,
    ]),
  ],
  controllers: [DashboardController],
  providers: [DashboardService],
})
export class DashboardModule {}
