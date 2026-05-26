import { Injectable, Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { SALE_CONFIRMED, SALE_CANCELLED } from '../event.constants';
import { ReceivableService } from '../../../modules/finance/receivable/receivable.service';
import { EventRetryService } from '../event-retry.service';

@Injectable()
export class ReceivableListener {
  private readonly logger = new Logger(ReceivableListener.name);

  constructor(
    private readonly receivableService: ReceivableService,
    private readonly eventRetryService: EventRetryService,
  ) {}

  @OnEvent(SALE_CONFIRMED)
  async handleSaleConfirmed(payload: {
    orderId: string;
    orderNo: string;
    amount: number;
    customerId: string;
  }) {
    this.logger.log(
      `[Receivable] sale.confirmed received - orderId: ${payload.orderId}, orderNo: ${payload.orderNo}, amount: ${payload.amount}, customerId: ${payload.customerId}`,
    );
    await this.eventRetryService.withRetry(
      () => this.receivableService.createFromSale(payload),
      `createFromSale(${payload.orderNo})`,
    );
  }

  @OnEvent(SALE_CANCELLED)
  async handleSaleCancelled(payload: {
    orderId: string;
    orderNo: string;
    amount: number;
    customerId: string;
  }) {
    this.logger.log(
      `[Receivable] sale.cancelled received - orderId: ${payload.orderId}, orderNo: ${payload.orderNo}, amount: ${payload.amount}, customerId: ${payload.customerId}`,
    );
    await this.eventRetryService.withRetry(
      () => this.receivableService.cancelBySale(payload.orderId),
      `cancelBySale(${payload.orderNo})`,
    );
  }
}
