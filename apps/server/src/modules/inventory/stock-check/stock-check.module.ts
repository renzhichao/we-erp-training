import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { StockCheckEntity } from './entities/stock-check.entity';
import { StockCheckItemEntity } from './entities/stock-check-item.entity';
import { MaterialEntity, StockLogEntity } from '../material/entities/material.entity';
import { StockCheckController } from './stock-check.controller';
import { StockCheckService } from './stock-check.service';
import { OrderNoGenerator } from '../../../common/services/order-no-generator';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      StockCheckEntity,
      StockCheckItemEntity,
      MaterialEntity,
      StockLogEntity,
    ]),
  ],
  controllers: [StockCheckController],
  providers: [StockCheckService, OrderNoGenerator],
  exports: [StockCheckService],
})
export class StockCheckModule {}
