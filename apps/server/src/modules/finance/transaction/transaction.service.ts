import {
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { OrderNoGenerator } from '../../../common/services/order-no-generator';
import { TransactionEntity } from './entities/transaction.entity';
import { CreateTransactionDto } from './dto/create-transaction.dto';
import { TransactionQueryDto } from './dto/transaction-query.dto';

@Injectable()
export class TransactionService {
  constructor(
    @InjectRepository(TransactionEntity)
    private readonly transactionRepo: Repository<TransactionEntity>,
    private readonly orderNoGenerator: OrderNoGenerator,
  ) {}

  async create(dto: CreateTransactionDto): Promise<TransactionEntity> {
    const transactionNo = await this.orderNoGenerator.generate(
      'LS', 'yyyyMMdd', 4, 'transactions', 'transaction_no',
    );

    const entity = this.transactionRepo.create({
      ...dto,
      transactionNo,
      transactionDate: new Date(),
    });

    return this.transactionRepo.save(entity);
  }

  async findAll(query: TransactionQueryDto) {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 10;

    const qb = this.transactionRepo
      .createQueryBuilder('t')
      .leftJoinAndSelect('t.vendor', 'vendor');

    if (query.type) {
      qb.andWhere('t.type = :type', { type: query.type });
    }
    if (query.direction) {
      qb.andWhere('t.direction = :direction', { direction: query.direction });
    }
    if (query.vendorId) {
      qb.andWhere('t.vendorId = :vendorId', { vendorId: query.vendorId });
    }
    if (query.startDate) {
      qb.andWhere('t.transactionDate >= :startDate', { startDate: query.startDate });
    }
    if (query.endDate) {
      qb.andWhere('t.transactionDate <= :endDate', { endDate: query.endDate });
    }

    const total = await qb.getCount();
    const items = await qb
      .orderBy('t.transactionDate', 'DESC')
      .skip((page - 1) * pageSize)
      .take(pageSize)
      .getMany();

    return { items, total, page, pageSize };
  }

  async findOne(id: string): Promise<TransactionEntity> {
    const entity = await this.transactionRepo.findOne({
      where: { id },
      relations: ['vendor'],
    });

    if (!entity) {
      throw new NotFoundException('流水记录不存在');
    }

    return entity;
  }
}
