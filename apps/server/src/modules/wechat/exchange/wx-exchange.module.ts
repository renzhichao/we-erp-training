import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { WxExchangeEntity } from './wx-exchange.entity';
import { WxExchangeItemEntity } from './wx-exchange-item.entity';
import { PointEventEntity } from '../../sale/entities/point-event.entity';
import { VendorEntity } from '../../base/vendor/entities/vendor.entity';
import { MaterialEntity } from '../../inventory/material/entities/material.entity';
import { WxExchangeService } from './wx-exchange.service';
import { WxExchangeController } from './wx-exchange.controller';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      WxExchangeEntity,
      WxExchangeItemEntity,
      PointEventEntity,
      VendorEntity,
      MaterialEntity,
    ]),
  ],
  controllers: [WxExchangeController],
  providers: [WxExchangeService],
  exports: [WxExchangeService],
})
export class WxExchangeModule {}
