import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { LabelEntity } from '../../base/label/entities/label.entity';
import { LabelItemEntity } from '../../base/label/entities/label-item.entity';
import { MaterialEntity, StockLogEntity } from '../../inventory/material/entities/material.entity';
import { SaleEntity } from '../../sale/entities/sale.entity';
import { SaleItemEntity } from '../../sale/entities/sale-item.entity';
import { SalePaymentEntity } from '../../sale/entities/sale-payment.entity';
import { PrintController } from './print.controller';
import { PrintService } from './print.service';
import { LabelModule } from '../../base/label/label.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      LabelEntity,
      LabelItemEntity,
      MaterialEntity,
      StockLogEntity,
      SaleEntity,
      SaleItemEntity,
      SalePaymentEntity,
    ]),
    LabelModule,
  ],
  controllers: [PrintController],
  providers: [PrintService],
})
export class PrintModule {}