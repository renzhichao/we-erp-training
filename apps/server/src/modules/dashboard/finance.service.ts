import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, In } from 'typeorm';
import { SalePaymentEntity } from '../sale/entities/sale-payment.entity';
import { ReceivableEntity } from '../finance/receivable/entities/receivable.entity';
import { PayableEntity } from '../finance/payable/entities/payable.entity';
import { TransactionEntity } from '../finance/transaction/entities/transaction.entity';
import { ChargeEntity } from '../finance/charge/entities/charge.entity';

@Injectable()
export class FinanceDashboardService {
  constructor(
    @InjectRepository(SalePaymentEntity)
    private readonly salePaymentRepo: Repository<SalePaymentEntity>,
    @InjectRepository(ReceivableEntity)
    private readonly receivableRepo: Repository<ReceivableEntity>,
    @InjectRepository(PayableEntity)
    private readonly payableRepo: Repository<PayableEntity>,
    @InjectRepository(TransactionEntity)
    private readonly transactionRepo: Repository<TransactionEntity>,
    @InjectRepository(ChargeEntity)
    private readonly chargeRepo: Repository<ChargeEntity>,
  ) {}

  async getFinanceKPI(startDate: Date, endDate: Date) {
    const [totalReceivable, totalPayable, totalIncome, totalExpense, netCashFlow] = await Promise.all([
      this.receivableRepo
        .createQueryBuilder('r')
        .select('COALESCE(SUM(r.totalAmount - r.receivedAmount), 0)', 'total')
        .where('r.status IN (:...statuses)', { statuses: ['PENDING', 'PARTIAL'] })
        .getRawOne(),
      this.payableRepo
        .createQueryBuilder('p')
        .select('COALESCE(SUM(p.totalAmount - p.paidAmount), 0)', 'total')
        .where('p.status IN (:...statuses)', { statuses: ['PENDING', 'PARTIAL'] })
        .getRawOne(),
      this.salePaymentRepo
        .createQueryBuilder('sp')
        .select('COALESCE(SUM(sp.amount), 0)', 'total')
        .where('sp.createdAt BETWEEN :start AND :end', { start: startDate, end: endDate })
        .getRawOne(),
      this.chargeRepo
        .createQueryBuilder('c')
        .select('COALESCE(SUM(c.amount), 0)', 'total')
        .where('c.status = :status', { status: 'APPROVED' })
        .andWhere('c.createdAt BETWEEN :start AND :end', { start: startDate, end: endDate })
        .getRawOne(),
      this.transactionRepo
        .createQueryBuilder('t')
        .select('COALESCE(SUM(t.amount), 0)', 'total')
        .where('t.createdAt BETWEEN :start AND :end', { start: startDate, end: endDate })
        .getRawOne(),
    ]);

    return {
      totalReceivable: Number(totalReceivable.total),
      totalPayable: Number(totalPayable.total),
      totalIncome: Number(totalIncome.total),
      totalExpense: Number(totalExpense.total),
      netCashFlow: Number(netCashFlow.total),
    };
  }

  async getCashFlowTrend(months: number = 12) {
    const now = new Date();
    const startDate = new Date(now.getFullYear(), now.getMonth() - months + 1, 1);

    const [incomeRows, expenseRows] = await Promise.all([
      this.salePaymentRepo
        .createQueryBuilder('sp')
        .select("EXTRACT(YEAR FROM sp.createdAt)", "year")
        .addSelect("EXTRACT(MONTH FROM sp.createdAt)", "month")
        .addSelect('COALESCE(SUM(sp.amount), 0)', 'amount')
        .where('sp.createdAt >= :start', { start: startDate })
        .groupBy("EXTRACT(YEAR FROM sp.createdAt), EXTRACT(MONTH FROM sp.createdAt)")
        .orderBy("EXTRACT(YEAR FROM sp.createdAt), EXTRACT(MONTH FROM sp.createdAt)", 'ASC')
        .getRawMany(),
      this.chargeRepo
        .createQueryBuilder('c')
        .select("EXTRACT(YEAR FROM c.createdAt)", "year")
        .addSelect("EXTRACT(MONTH FROM c.createdAt)", "month")
        .addSelect('COALESCE(SUM(c.amount), 0)', 'amount')
        .where('c.status = :status', { status: 'APPROVED' })
        .andWhere('c.createdAt >= :start', { start: startDate })
        .groupBy("EXTRACT(YEAR FROM c.createdAt), EXTRACT(MONTH FROM c.createdAt)")
        .orderBy("EXTRACT(YEAR FROM c.createdAt), EXTRACT(MONTH FROM c.createdAt)", 'ASC')
        .getRawMany(),
    ]);

    const incomeMap = new Map<string, number>();
    for (const row of incomeRows) {
      const key = `${row.year}-${String(row.month).padStart(2, '0')}`;
      incomeMap.set(key, Number(row.amount));
    }

    const expenseMap = new Map<string, number>();
    for (const row of expenseRows) {
      const key = `${row.year}-${String(row.month).padStart(2, '0')}`;
      expenseMap.set(key, Number(row.amount));
    }

    const result: Array<{ month: string; income: number; expense: number; net: number }> = [];
    for (let i = 0; i < months; i++) {
      const date = new Date(now.getFullYear(), now.getMonth() - months + 1 + i, 1);
      const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
      const income = incomeMap.get(key) ?? 0;
      const expense = expenseMap.get(key) ?? 0;
      result.push({
        month: key,
        income,
        expense,
        net: income - expense,
      });
    }

    return result;
  }

  async getReceivableAging() {
    const now = new Date();
    const ranges = [
      { label: '0-30天', days: 30 },
      { label: '31-60天', days: 60 },
      { label: '61-90天', days: 90 },
      { label: '91-180天', days: 180 },
      { label: '180天以上', days: 99999 },
    ];

    const results = await Promise.all(
      ranges.map(async (range, index) => {
        const minDays = index === 0 ? 0 : ranges[index - 1].days;
        const minDate = new Date(now.getTime() - range.days * 24 * 60 * 60 * 1000);
        const maxDate = new Date(now.getTime() - minDays * 24 * 60 * 60 * 1000);

        const [count, amount] = await Promise.all([
          this.receivableRepo
            .createQueryBuilder('r')
            .where('r.status IN (:...statuses)', { statuses: ['PENDING', 'PARTIAL'] })
            .andWhere('r.dueDate BETWEEN :minDate AND :maxDate', { minDate, maxDate })
            .getCount(),
          this.receivableRepo
            .createQueryBuilder('r')
            .select('COALESCE(SUM(r.totalAmount - r.receivedAmount), 0)', 'total')
            .where('r.status IN (:...statuses)', { statuses: ['PENDING', 'PARTIAL'] })
            .andWhere('r.dueDate BETWEEN :minDate AND :maxDate', { minDate, maxDate })
            .getRawOne(),
        ]);

        return {
          range: range.label,
          count,
          amount: Number(amount.total),
        };
      }),
    );

    return results;
  }

  async getPayableAging() {
    const now = new Date();
    const ranges = [
      { label: '0-30天', days: 30 },
      { label: '31-60天', days: 60 },
      { label: '61-90天', days: 90 },
      { label: '91-180天', days: 180 },
      { label: '180天以上', days: 99999 },
    ];

    const results = await Promise.all(
      ranges.map(async (range, index) => {
        const minDays = index === 0 ? 0 : ranges[index - 1].days;
        const minDate = new Date(now.getTime() - range.days * 24 * 60 * 60 * 1000);
        const maxDate = new Date(now.getTime() - minDays * 24 * 60 * 60 * 1000);

        const [count, amount] = await Promise.all([
          this.payableRepo
            .createQueryBuilder('p')
            .leftJoin('p.inboundOrder', 'io')
            .where('p.status IN (:...statuses)', { statuses: ['PENDING', 'PARTIAL'] })
            .andWhere('p.dueDate BETWEEN :minDate AND :maxDate', { minDate, maxDate })
            .getCount(),
          this.payableRepo
            .createQueryBuilder('p')
            .leftJoin('p.inboundOrder', 'io')
            .select('COALESCE(SUM(p.totalAmount - p.paidAmount), 0)', 'total')
            .where('p.status IN (:...statuses)', { statuses: ['PENDING', 'PARTIAL'] })
            .andWhere('p.dueDate BETWEEN :minDate AND :maxDate', { minDate, maxDate })
            .getRawOne(),
        ]);

        return {
          range: range.label,
          count,
          amount: Number(amount.total),
        };
      }),
    );

    return results;
  }

  async getPaymentMethodDistribution(startDate: Date, endDate: Date) {
    const rows = await this.salePaymentRepo
      .createQueryBuilder('sp')
      .select('sp.paymentMethod', 'method')
      .addSelect('COUNT(sp.id)', 'count')
      .addSelect('COALESCE(SUM(sp.amount), 0)', 'amount')
      .where('sp.createdAt BETWEEN :start AND :end', { start: startDate, end: endDate })
      .groupBy('sp.paymentMethod')
      .orderBy('amount', 'DESC')
      .getRawMany();

    const methodLabels: Record<string, string> = {
      cash: '现金',
      bank_card: '银行卡',
      wechat: '微信支付',
      alipay: '支付宝',
      credit: '赊账',
      other: '其他',
    };

    return rows.map((r) => ({
      method: r.method,
      methodLabel: methodLabels[r.method] ?? r.method,
      count: Number(r.count),
      amount: Number(r.amount),
    }));
  }

  async getOverdueReceivables(thresholdDays: number = 30) {
    const now = new Date();
    const thresholdDate = new Date(now.getTime() - thresholdDays * 24 * 60 * 60 * 1000);

    const receivables = await this.receivableRepo.find({
      where: {
        status: In(['PENDING', 'PARTIAL']),
      },
    });

    const overdueReceivables = receivables.filter((r) => {
      const dueDate = r.dueDate;
      return dueDate && new Date(dueDate) < thresholdDate;
    });

    return overdueReceivables.map((r) => ({
      id: r.id,
      saleId: r.saleOrderId,
      saleNo: r.saleOrderId ?? '未知',
      totalAmount: r.totalAmount,
      paidAmount: r.receivedAmount,
      remainingAmount: r.totalAmount - r.receivedAmount,
      dueDate: r.dueDate,
      overdueDays: Math.floor(
        (now.getTime() - new Date(r.dueDate).getTime()) /
          (1000 * 60 * 60 * 24),
      ),
    })).sort((a, b) => b.overdueDays - a.overdueDays);
  }

  async getOverduePayables(thresholdDays: number = 30) {
    const now = new Date();
    const thresholdDate = new Date(now.getTime() - thresholdDays * 24 * 60 * 60 * 1000);

    const payables = await this.payableRepo.find({
      where: {
        status: In(['PENDING', 'PARTIAL']),
      },
      relations: ['inboundOrder', 'vendor'],
    });

    const overduePayables = payables.filter((p) => {
      const dueDate = p.dueDate;
      return dueDate && new Date(dueDate) < thresholdDate;
    });

    return overduePayables.map((p) => ({
      id: p.id,
      inboundOrderId: p.inboundOrderId,
      inboundOrderNo: p.inboundOrder?.orderNo ?? '未知',
      vendor: p.vendor?.name ?? '未知',
      totalAmount: p.totalAmount,
      paidAmount: p.paidAmount,
      remainingAmount: p.totalAmount - p.paidAmount,
      dueDate: p.dueDate,
      overdueDays: Math.floor(
        (now.getTime() - new Date(p.dueDate).getTime()) /
          (1000 * 60 * 60 * 24),
      ),
    })).sort((a, b) => b.overdueDays - a.overdueDays);
  }
}