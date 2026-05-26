import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';

@Injectable()
export class OrderNoGenerator {
  constructor(
    @InjectDataSource()
    private readonly dataSource: DataSource,
  ) {}

  async generate(
    prefix: string,
    dateFormat: string = 'yyyyMMdd',
    seqLength: number = 4,
    tableName: string = 'purchase_orders',
    columnName: string = 'order_no',
  ): Promise<string> {
    const now = new Date();
    const dateStr = this.formatDate(now, dateFormat);

    const result = await this.dataSource.query(
      `SELECT ${columnName} FROM ${tableName} WHERE ${columnName} LIKE $1 ORDER BY ${columnName} DESC LIMIT 1`,
      [`${prefix}${dateStr}%`],
    );

    let seq = 1;
    if (result.length > 0) {
      const lastNo = result[0][columnName];
      const lastSeq = parseInt(lastNo.slice(-seqLength), 10);
      if (!isNaN(lastSeq)) {
        seq = lastSeq + 1;
      }
    }

    return `${prefix}${dateStr}${String(seq).padStart(seqLength, '0')}`;
  }

  async generateForInbound(): Promise<string> {
    return this.generate('IN', 'yyyyMMdd', 4, 'inbound_orders', 'order_no');
  }

  async generateForPurchase(): Promise<string> {
    return this.generate('PO', 'yyyyMMdd', 4, 'purchase_orders', 'order_no');
  }

  private formatDate(date: Date, format: string): string {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');

    switch (format) {
      case 'yyyyMMdd':
        return `${y}${m}${d}`;
      case 'yyyy-MM-dd':
        return `${y}-${m}-${d}`;
      default:
        return `${y}${m}${d}`;
    }
  }
}
