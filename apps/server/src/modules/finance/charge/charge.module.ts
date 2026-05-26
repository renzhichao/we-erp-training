import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { OrderNoGenerator } from '../../../common/services/order-no-generator';
import { ChargeEntity } from './entities/charge.entity';
import { ChargeController } from './charge.controller';
import { ChargeService } from './charge.service';

@Module({
  imports: [TypeOrmModule.forFeature([ChargeEntity])],
  controllers: [ChargeController],
  providers: [ChargeService, OrderNoGenerator],
  exports: [ChargeService],
})
export class ChargeModule {}
