import { Injectable, BadRequestException } from '@nestjs/common';
import * as ExcelJS from 'exceljs';
import { ExportColumn } from './dto/import-result.dto';

@Injectable()
export class ExportService {
  private readonly MAX_ROWS = 100000;

  async exportToExcel(
    data: Record<string, any>[],
    columns: ExportColumn[],
    sheetName: string = 'Sheet1',
  ): Promise<Buffer> {
    if (data.length > this.MAX_ROWS) {
      throw new BadRequestException(`导出数据超过 ${this.MAX_ROWS} 行限制，请缩小范围`);
    }

    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet(sheetName);

    worksheet.columns = columns.map((col) => ({
      header: col.label,
      key: col.key,
      width: col.width || 15,
    }));

    const headerRow = worksheet.getRow(1);
    headerRow.font = { bold: true };
    headerRow.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FFE0E0E0' },
    };
    headerRow.alignment = { horizontal: 'center' };

    for (const item of data) {
      const rowData: Record<string, any> = {};
      for (const col of columns) {
        const value = item[col.key];
        rowData[col.key] = this.formatValue(value);
      }
      worksheet.addRow(rowData);
    }

    const buffer = Buffer.from(await workbook.xlsx.writeBuffer());
    return buffer;
  }

  async exportToCsv(
    data: Record<string, any>[],
    columns: ExportColumn[],
  ): Promise<string> {
    const headers = columns.map((c) => this.escapeCsvField(c.label)).join(',');
    const rows = data.map((row) =>
      columns
        .map((c) => {
          const val = row[c.key];
          const formatted = this.formatValue(val);
          return this.escapeCsvField(formatted);
        })
        .join(','),
    );
    return [headers, ...rows].join('\n');
  }

  private formatValue(value: any): string {
    if (value === null || value === undefined) {
      return '';
    }
    if (value instanceof Date) {
      return value.toISOString().split('T')[0];
    }
    return String(value);
  }

  private escapeCsvField(value: string): string {
    if (value.includes(',') || value.includes('"') || value.includes('\n') || value.includes('\r')) {
      return `"${value.replace(/"/g, '""')}"`;
    }
    return value;
  }
}
