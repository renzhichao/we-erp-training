import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SaleEntity } from '../sale/entities/sale.entity';
import { SaleItemEntity } from '../sale/entities/sale-item.entity';
import { SalePaymentEntity } from '../sale/entities/sale-payment.entity';
import { MaterialEntity, StockLogEntity } from '../inventory/material/entities/material.entity';
import { PurchaseOrderEntity } from '../purchase/purchase-order/entities/purchase-order.entity';
import { InboundOrderEntity } from '../purchase/inbound-order/entities/inbound-order.entity';
import { CategoryEntity } from '../base/category/entities/category.entity';
import { VendorEntity } from '../base/vendor/entities/vendor.entity';
import { WarehouseEntity } from '../base/warehouse/entities/warehouse.entity';
import { ReceivableEntity } from '../finance/receivable/entities/receivable.entity';
import { PayableEntity } from '../finance/payable/entities/payable.entity';
import { TransactionEntity } from '../finance/transaction/entities/transaction.entity';
import { ChargeEntity } from '../finance/charge/entities/charge.entity';
import { UserEntity } from '../system/entities/user.entity';
import { DashboardController } from './dashboard.controller';
import { DashboardService } from './dashboard.service';
import { PurchaseDashboardService } from './purchase.service';
import { InventoryDashboardService } from './inventory.service';
import { FinanceDashboardService } from './finance.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      SaleEntity,
      SalePaymentEntity,
      SaleItemEntity,
      MaterialEntity,
      StockLogEntity,
      PurchaseOrderEntity,
      InboundOrderEntity,
      CategoryEntity,
      VendorEntity,
      WarehouseEntity,
      ReceivableEntity,
      PayableEntity,
      TransactionEntity,
      ChargeEntity,
      UserEntity,
    ]),
  ],
  controllers: [DashboardController],
  providers: [
    DashboardService,
    PurchaseDashboardService,
    InventoryDashboardService,
    FinanceDashboardService,
  ],
})
export class DashboardModule {}