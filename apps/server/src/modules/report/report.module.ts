import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SaleEntity } from '../sale/entities/sale.entity';
import { SaleItemEntity } from '../sale/entities/sale-item.entity';
import { MaterialEntity, StockLogEntity } from '../inventory/material/entities/material.entity';
import { ReceivableEntity } from '../finance/receivable/entities/receivable.entity';
import { TransactionEntity } from '../finance/transaction/entities/transaction.entity';
import { VendorEntity } from '../base/vendor/entities/vendor.entity';
import { CategoryEntity } from '../base/category/entities/category.entity';
import { StyleEntity } from '../base/style/entities/style.entity';
import { WarehouseEntity } from '../base/warehouse/entities/warehouse.entity';
import { ReportController } from './report.controller';
import { ReportService } from './report.service';
import { ExportService } from './export.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      SaleEntity,
      SaleItemEntity,
      MaterialEntity,
      StockLogEntity,
      ReceivableEntity,
      TransactionEntity,
      VendorEntity,
      CategoryEntity,
      StyleEntity,
      WarehouseEntity,
    ]),
  ],
  controllers: [ReportController],
  providers: [ReportService, ExportService],
  exports: [ReportService, ExportService],
})
export class ReportModule {}
