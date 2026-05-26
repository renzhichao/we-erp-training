import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { OrderNoGenerator } from '../../../common/services/order-no-generator';
import { TransactionModule } from '../transaction/transaction.module';
import { ReceivableEntity } from './entities/receivable.entity';
import { ReceivableController } from './receivable.controller';
import { ReceivableService } from './receivable.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([ReceivableEntity]),
    TransactionModule,
  ],
  controllers: [ReceivableController],
  providers: [ReceivableService, OrderNoGenerator],
  exports: [ReceivableService],
})
export class ReceivableModule {}
