import {
  Injectable,
  Logger,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { OrderNoGenerator } from '../../../common/services/order-no-generator';
import { TransactionService } from '../transaction/transaction.service';
import { PayableEntity } from './entities/payable.entity';
import { PayableQueryDto } from './dto/payable-query.dto';
import { MakePaymentDto } from './dto/make-payment.dto';

@Injectable()
export class PayableService {
  private readonly logger = new Logger(PayableService.name);

  constructor(
    @InjectRepository(PayableEntity)
    private readonly payableRepo: Repository<PayableEntity>,
    private readonly orderNoGenerator: OrderNoGenerator,
    private readonly transactionService: TransactionService,
  ) {}

  async createFromInbound(payload: {
    orderId: string;
    orderNo: string;
    amount: number;
    vendorId: string;
  }): Promise<PayableEntity> {
    const payableNo = await this.orderNoGenerator.generate(
      'YF', 'yyyyMMdd', 4, 'payables', 'payable_no',
    );

    const dueDate = new Date();
    dueDate.setDate(dueDate.getDate() + 30);

    const entity = this.payableRepo.create({
      payableNo,
      inboundOrderId: payload.orderId,
      vendorId: payload.vendorId,
      totalAmount: payload.amount,
      paidAmount: 0,
      status: 'PENDING',
      dueDate,
    });

    this.logger.log(`Created payable ${payableNo} from inbound ${payload.orderNo}`);
    return this.payableRepo.save(entity);
  }

  async findOne(id: string): Promise<PayableEntity> {
    const entity = await this.payableRepo.findOne({
      where: { id },
      relations: ['vendor', 'inboundOrder'],
    });

    if (!entity || entity.deletedAt) {
      throw new NotFoundException('应付记录不存在');
    }

    return entity;
  }

  async makePayment(id: string, dto: MakePaymentDto): Promise<PayableEntity> {
    const payable = await this.findOne(id);

    if (payable.status === 'PAID') {
      throw new BadRequestException('该应付记录已结清');
    }

    const newPaid = Number(payable.paidAmount) + dto.amount;

    if (newPaid > Number(payable.totalAmount)) {
      throw new BadRequestException('付款金额不能超过应付总额');
    }

    payable.paidAmount = newPaid;

    if (newPaid >= Number(payable.totalAmount)) {
      payable.status = 'PAID';
    } else if (newPaid > 0) {
      payable.status = 'PARTIAL';
    }

    const saved = await this.payableRepo.save(payable);

    await this.transactionService.create({
      type: 'EXPENSE',
      amount: dto.amount,
      direction: 'OUT',
      vendorId: payable.vendorId,
      relatedType: 'payable',
      relatedId: payable.id,
      description: dto.description || `付款: ${payable.payableNo}`,
    });

    return saved;
  }

  async findAll(query: PayableQueryDto) {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 10;

    const qb = this.payableRepo
      .createQueryBuilder('p')
      .leftJoinAndSelect('p.vendor', 'vendor')
      .leftJoinAndSelect('p.inboundOrder', 'inboundOrder')
      .where('p.deletedAt IS NULL');

    if (query.vendorId) {
      qb.andWhere('p.vendorId = :vendorId', { vendorId: query.vendorId });
    }
    if (query.status) {
      qb.andWhere('p.status = :status', { status: query.status });
    }
    if (query.startDate) {
      qb.andWhere('p.createdAt >= :startDate', { startDate: query.startDate });
    }
    if (query.endDate) {
      qb.andWhere('p.createdAt <= :endDate', { endDate: query.endDate });
    }

    const total = await qb.getCount();
    const items = await qb
      .orderBy('p.createdAt', 'DESC')
      .skip((page - 1) * pageSize)
      .take(pageSize)
      .getMany();

    return { items, total, page, pageSize };
  }

  async remove(id: string) {
    const entity = await this.findOne(id);

    if (entity.status === 'PAID') {
      throw new BadRequestException('已结清的应付记录不能删除');
    }

    await this.payableRepo.softRemove(entity);
    return { success: true };
  }
}
