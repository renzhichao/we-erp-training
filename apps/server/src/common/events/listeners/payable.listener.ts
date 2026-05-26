import { Injectable, Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { INBOUND_CONFIRMED } from '../event.constants';
import { PayableService } from '../../../modules/finance/payable/payable.service';
import { EventRetryService } from '../event-retry.service';

@Injectable()
export class PayableListener {
  private readonly logger = new Logger(PayableListener.name);

  constructor(
    private readonly payableService: PayableService,
    private readonly eventRetryService: EventRetryService,
  ) {}

  @OnEvent(INBOUND_CONFIRMED)
  async handleInboundConfirmed(payload: {
    orderId: string;
    orderNo: string;
    amount: number;
    vendorId: string;
  }) {
    this.logger.log(
      `[Payable] inbound.confirmed received - orderId: ${payload.orderId}, orderNo: ${payload.orderNo}, amount: ${payload.amount}, vendorId: ${payload.vendorId}`,
    );
    await this.eventRetryService.withRetry(
      () => this.payableService.createFromInbound(payload),
      `createFromInbound(${payload.orderNo})`,
    );
  }
}
