import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { MaterialEntity, StockLogEntity } from './material/entities/material.entity';
import { MaterialController } from './material/material.controller';
import { MaterialService } from './material/material.service';
import { StockLogService } from './material/stock-log.service';
import { StockCheckModule } from './stock-check/stock-check.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([MaterialEntity, StockLogEntity]),
    StockCheckModule,
  ],
  controllers: [MaterialController],
  providers: [MaterialService, StockLogService],
  exports: [MaterialService, StockLogService],
})
export class InventoryModule {}
