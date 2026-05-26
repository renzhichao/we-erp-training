import { Module } from '@nestjs/common';
import { ScheduleModule } from '@nestjs/schedule';
import { ChargeModule } from './charge/charge.module';
import { ReceivableModule } from './receivable/receivable.module';
import { PayableModule } from './payable/payable.module';
import { TransactionModule } from './transaction/transaction.module';

@Module({
  imports: [
    ScheduleModule.forRoot(),
    ChargeModule,
    ReceivableModule,
    PayableModule,
    TransactionModule,
  ],
  exports: [ChargeModule, ReceivableModule, PayableModule, TransactionModule],
})
export class FinanceModule {}
