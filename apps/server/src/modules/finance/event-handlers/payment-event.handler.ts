import { Injectable, Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { PAYMENT_RECEIVED, PAYMENT_MADE } from '../../../common/events/event.constants';

@Injectable()
export class PaymentEventHandler {
  private readonly logger = new Logger(PaymentEventHandler.name);

  @OnEvent(PAYMENT_RECEIVED)
  async handlePaymentReceived(payload: {
    receivableId: string;
    amount: number;
    customerId: string;
  }) {
    this.logger.log(
      `[PaymentEventHandler] Payment received - receivableId: ${payload.receivableId}, amount: ${payload.amount}`,
    );
  }

  @OnEvent(PAYMENT_MADE)
  async handlePaymentMade(payload: {
    payableId: string;
    amount: number;
    vendorId: string;
  }) {
    this.logger.log(
      `[PaymentEventHandler] Payment made - payableId: ${payload.payableId}, amount: ${payload.amount}`,
    );
  }
}
