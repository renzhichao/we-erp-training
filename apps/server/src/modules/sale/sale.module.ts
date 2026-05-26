import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { VendorEntity } from '../base/vendor/entities/vendor.entity';
import { MaterialEntity, StockLogEntity } from '../inventory/material/entities/material.entity';
import { PointEventEntity } from './entities/point-event.entity';
import { SaleItemEntity } from './entities/sale-item.entity';
import { SalePaymentEntity } from './entities/sale-payment.entity';
import { SaleEntity } from './entities/sale.entity';
import { SaleController } from './sale.controller';
import { SaleService } from './sale.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      SaleEntity,
      SaleItemEntity,
      SalePaymentEntity,
      PointEventEntity,
      MaterialEntity,
      StockLogEntity,
      VendorEntity,
    ]),
  ],
  controllers: [SaleController],
  providers: [SaleService],
  exports: [SaleService],
})
export class SaleModule {}
