import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { OrderNoGenerator } from '../../../common/services/order-no-generator';
import { TransactionModule } from '../transaction/transaction.module';
import { PayableEntity } from './entities/payable.entity';
import { PayableController } from './payable.controller';
import { PayableService } from './payable.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([PayableEntity]),
    TransactionModule,
  ],
  controllers: [PayableController],
  providers: [PayableService, OrderNoGenerator],
  exports: [PayableService],
})
export class PayableModule {}
