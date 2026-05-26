import { Injectable, Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { TransactionService } from '../transaction/transaction.service';
import { CHARGE_APPROVED } from '../../../common/events/event.constants';

@Injectable()
export class ChargeEventHandler {
  private readonly logger = new Logger(ChargeEventHandler.name);

  constructor(
    private readonly transactionService: TransactionService,
  ) {}

  @OnEvent(CHARGE_APPROVED)
  async handleChargeApproved(payload: {
    chargeId: string;
    chargeNo: string;
    amount: number;
    vendorId?: string;
    description?: string;
  }) {
    this.logger.log(
      `[ChargeEventHandler] CHARGE_APPROVED received - chargeNo: ${payload.chargeNo}, amount: ${payload.amount}`,
    );
    try {
      await this.transactionService.create({
        type: 'EXPENSE',
        amount: payload.amount,
        direction: 'OUT',
        vendorId: payload.vendorId,
        relatedType: 'charge',
        relatedId: payload.chargeId,
        description: `费用审批支出: ${payload.chargeNo}${payload.description ? ' - ' + payload.description : ''}`,
      });
      this.logger.log(
        `[ChargeEventHandler] Transaction created for charge ${payload.chargeNo}`,
      );
    } catch (error) {
      this.logger.error(
        `[ChargeEventHandler] Failed to create transaction for charge ${payload.chargeNo}: ${(error as Error).message}`,
        (error as Error).stack,
      );
    }
  }
}
