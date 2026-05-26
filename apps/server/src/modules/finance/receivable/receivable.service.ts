import {
  Injectable,
  Logger,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Cron, CronExpression } from '@nestjs/schedule';
import { OrderNoGenerator } from '../../../common/services/order-no-generator';
import { TransactionService } from '../transaction/transaction.service';
import { ReceivableEntity } from './entities/receivable.entity';
import { ReceivableQueryDto } from './dto/receivable-query.dto';
import { ReceivePaymentDto } from './dto/receive-payment.dto';

@Injectable()
export class ReceivableService {
  private readonly logger = new Logger(ReceivableService.name);

  constructor(
    @InjectRepository(ReceivableEntity)
    private readonly receivableRepo: Repository<ReceivableEntity>,
    private readonly orderNoGenerator: OrderNoGenerator,
    private readonly transactionService: TransactionService,
  ) {}

  async createFromSale(payload: {
    orderId: string;
    orderNo: string;
    amount: number;
    customerId: string;
  }): Promise<ReceivableEntity> {
    const receivableNo = await this.orderNoGenerator.generate(
      'YS', 'yyyyMMdd', 4, 'receivables', 'receivable_no',
    );

    const dueDate = new Date();
    dueDate.setDate(dueDate.getDate() + 30);

    const entity = this.receivableRepo.create({
      receivableNo,
      saleOrderId: payload.orderId,
      vendorId: payload.customerId,
      totalAmount: payload.amount,
      receivedAmount: 0,
      status: 'PENDING',
      dueDate,
    });

    this.logger.log(`Created receivable ${receivableNo} from sale ${payload.orderNo}`);
    return this.receivableRepo.save(entity);
  }

  async cancelBySale(saleOrderId: string): Promise<void> {
    const receivable = await this.receivableRepo.findOne({
      where: { saleOrderId },
    });

    if (!receivable) {
      this.logger.warn(`No receivable found for sale ${saleOrderId}`);
      return;
    }

    if (receivable.status === 'PAID') {
      this.logger.warn(`Cannot cancel receivable ${receivable.receivableNo} - already paid`);
      return;
    }

    receivable.status = 'CANCELLED';
    await this.receivableRepo.save(receivable);
    this.logger.log(`Cancelled receivable ${receivable.receivableNo} due to sale cancellation`);
  }

  async findOne(id: string): Promise<ReceivableEntity> {
    const entity = await this.receivableRepo.findOne({
      where: { id },
      relations: ['vendor', 'saleOrder'],
    });

    if (!entity || entity.deletedAt) {
      throw new NotFoundException('应收记录不存在');
    }

    return entity;
  }

  async receivePayment(id: string, dto: ReceivePaymentDto): Promise<ReceivableEntity> {
    const receivable = await this.findOne(id);

    if (receivable.status === 'PAID') {
      throw new BadRequestException('该应收记录已结清');
    }

    const newReceived = Number(receivable.receivedAmount) + dto.amount;

    if (newReceived > Number(receivable.totalAmount)) {
      throw new BadRequestException('收款金额不能超过应收总额');
    }

    receivable.receivedAmount = newReceived;

    if (newReceived >= Number(receivable.totalAmount)) {
      receivable.status = 'PAID';
    } else if (newReceived > 0) {
      receivable.status = 'PARTIAL';
    }

    const saved = await this.receivableRepo.save(receivable);

    await this.transactionService.create({
      type: 'INCOME',
      amount: dto.amount,
      direction: 'IN',
      vendorId: receivable.vendorId,
      relatedType: 'receivable',
      relatedId: receivable.id,
      description: dto.description || `收款: ${receivable.receivableNo}`,
    });

    return saved;
  }

  async markOverdue(): Promise<number> {
    const result = await this.receivableRepo.createQueryBuilder()
      .update()
      .set({
        status: 'OVERDUE',
        overdueDays: () => "EXTRACT(DAY FROM NOW() - due_date::timestamp)::integer",
      })
      .where('status IN (:...statuses)', { statuses: ['PENDING', 'PARTIAL'] })
      .andWhere('due_date < NOW()')
      .execute();

    return result.affected || 0;
  }

  @Cron(CronExpression.EVERY_DAY_AT_2AM)
  async handleOverdueMarking(): Promise<void> {
    const count = await this.markOverdue();
    if (count > 0) {
      this.logger.log(`Marked ${count} receivables as overdue`);
    }
  }

  async findAll(query: ReceivableQueryDto) {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 10;

    const qb = this.receivableRepo
      .createQueryBuilder('r')
      .leftJoinAndSelect('r.vendor', 'vendor')
      .leftJoinAndSelect('r.saleOrder', 'saleOrder')
      .where('r.deletedAt IS NULL');

    if (query.vendorId) {
      qb.andWhere('r.vendorId = :vendorId', { vendorId: query.vendorId });
    }
    if (query.status) {
      qb.andWhere('r.status = :status', { status: query.status });
    }
    if (query.startDate) {
      qb.andWhere('r.createdAt >= :startDate', { startDate: query.startDate });
    }
    if (query.endDate) {
      qb.andWhere('r.createdAt <= :endDate', { endDate: query.endDate });
    }

    const total = await qb.getCount();
    const items = await qb
      .orderBy('r.createdAt', 'DESC')
      .skip((page - 1) * pageSize)
      .take(pageSize)
      .getMany();

    return { items, total, page, pageSize };
  }

  async remove(id: string) {
    const entity = await this.findOne(id);

    if (entity.status === 'PAID') {
      throw new BadRequestException('已结清的应收记录不能删除');
    }

    await this.receivableRepo.softRemove(entity);
    return { success: true };
  }
}
