import { Global, Module } from '@nestjs/common';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { ReceivableModule } from '../../modules/finance/receivable/receivable.module';
import { PayableModule } from '../../modules/finance/payable/payable.module';
import { TransactionModule } from '../../modules/finance/transaction/transaction.module';
import { PayableListener } from './listeners/payable.listener';
import { ReceivableListener } from './listeners/receivable.listener';
import { ChargeEventHandler } from '../../modules/finance/event-handlers/charge-event.handler';
import { PaymentEventHandler } from '../../modules/finance/event-handlers/payment-event.handler';
import { EventRetryService } from './event-retry.service';

@Global()
@Module({
  imports: [
    EventEmitterModule.forRoot({
      wildcard: true,
      delimiter: '.',
    }),
    ReceivableModule,
    PayableModule,
    TransactionModule,
  ],
  providers: [
    PayableListener,
    ReceivableListener,
    ChargeEventHandler,
    PaymentEventHandler,
    EventRetryService,
  ],
  exports: [EventEmitterModule, EventRetryService],
})
export class EventModule {}
