import { Injectable, BadRequestException } from '@nestjs/common';
import ExcelJS from 'exceljs';
import PDFDocument from 'pdfkit';
import { PassThrough, Readable } from 'stream';
import { ReportService } from './report.service';
import { ExportQueryDto } from './dto/export-query.dto';

const MAX_ROWS = 100000;

interface ColumnDef {
  label: string;
  key: string;
  width: number;
}

const REPORT_COLUMNS: Record<string, ColumnDef[]> = {
  'sales-detail': [
    { label: '销售单号', key: 'saleNo', width: 18 },
    { label: '日期', key: 'createdAt', width: 14 },
    { label: '客户', key: 'customerName', width: 16 },
    { label: '饰品编码', key: 'materialCode', width: 16 },
    { label: '饰品名称', key: 'materialName', width: 20 },
    { label: '分类', key: 'categoryName', width: 14 },
    { label: '数量', key: 'quantity', width: 8 },
    { label: '单价', key: 'unitPrice', width: 12 },
    { label: '折扣', key: 'discount', width: 10 },
    { label: '实价', key: 'actualPrice', width: 12 },
    { label: '总金额', key: 'totalAmount', width: 12 },
    { label: '付款状态', key: 'paymentStatus', width: 12 },
    { label: '销售员', key: 'salesPerson', width: 14 },
  ],
  'monthly-sales': [
    { label: '年份', key: 'year', width: 10 },
    { label: '月份', key: 'month', width: 10 },
    { label: '总金额', key: 'totalAmount', width: 14 },
    { label: '订单数', key: 'orderCount', width: 10 },
    { label: '同比增长率(%)', key: '同比', width: 16 },
  ],
  'sales-category': [
    { label: '分类', key: 'categoryName', width: 18 },
    { label: '销售额', key: 'totalAmount', width: 14 },
    { label: '占比(%)', key: 'percentage', width: 12 },
    { label: '订单数', key: 'orderCount', width: 10 },
  ],
  'inventory-detail': [
    { label: '饰品编码', key: 'materialCode', width: 16 },
    { label: '条码', key: 'barcode', width: 16 },
    { label: '名称', key: 'name', width: 20 },
    { label: '分类', key: 'categoryName', width: 14 },
    { label: '款式', key: 'styleName', width: 14 },
    { label: '仓库', key: 'warehouseName', width: 14 },
    { label: '状态', key: 'status', width: 10 },
    { label: '成本价', key: 'costPrice', width: 12 },
    { label: '销售价', key: 'salePrice', width: 12 },
    { label: '重量', key: 'weight', width: 10 },
    { label: '材质', key: 'material', width: 12 },
    { label: '颜色', key: 'color', width: 10 },
    { label: '净度', key: 'clarity', width: 10 },
    { label: '证书号', key: 'certNo', width: 16 },
    { label: '位置', key: 'location', width: 14 },
    { label: '数量', key: 'quantity', width: 8 },
    { label: '标价', key: 'tagPrice', width: 12 },
    { label: '创建时间', key: 'createdAt', width: 14 },
  ],
  'stock-summary': [
    { label: '分类', key: 'categoryName', width: 18 },
    { label: '仓库', key: 'warehouseName', width: 14 },
    { label: '总数量', key: 'totalCount', width: 10 },
    { label: '总成本', key: 'totalCost', width: 14 },
    { label: '总价值', key: 'totalValue', width: 14 },
  ],
  'flow-records': [
    { label: '日期', key: 'createdAt', width: 16 },
    { label: '饰品名称', key: 'materialName', width: 20 },
    { label: '条码', key: 'barcode', width: 16 },
    { label: '类型', key: 'type', width: 12 },
    { label: '数量', key: 'quantity', width: 8 },
    { label: '单号', key: 'referenceNo', width: 20 },
    { label: '操作人', key: 'operator', width: 14 },
    { label: '备注', key: 'remark', width: 24 },
  ],
  'receivables-analysis': [
    { label: '客户', key: 'customerName', width: 18 },
    { label: '总应收', key: 'totalReceivable', width: 14 },
    { label: '30天内应收', key: 'within30Days', width: 14 },
    { label: '30-60天', key: 'within60Days', width: 14 },
    { label: '60天以上', key: 'over60Days', width: 14 },
    { label: '逾期金额', key: 'overdueAmount', width: 14 },
    { label: '已收款', key: 'totalReceived', width: 14 },
  ],
  'cash-flow': [
    { label: '日期', key: 'date', width: 14 },
    { label: '收入金额', key: 'incomeAmount', width: 14 },
    { label: '支出金额', key: 'expenseAmount', width: 14 },
    { label: '净额', key: 'netAmount', width: 14 },
    { label: '收入笔数', key: 'incomeCount', width: 10 },
    { label: '支出笔数', key: 'expenseCount', width: 10 },
  ],
};

@Injectable()
export class ExportService {
  constructor(
    private readonly reportService: ReportService,
  ) {}

  async export(type: string, query: ExportQueryDto): Promise<{ stream: Readable; filename: string }> {
    const format = query.format || 'excel';
    const data = await this.getReportData(type, query);

    if (data.length > MAX_ROWS) {
      throw new BadRequestException(`导出数据超过 ${MAX_ROWS} 行限制，请缩小查询范围`);
    }

    if (format === 'pdf') {
      return this.exportToPdf(type, data);
    }
    return this.exportToExcel(type, data);
  }

  private async exportToExcel(type: string, data: any[]): Promise<{ stream: Readable; filename: string }> {
    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet('报表');

    const columns = REPORT_COLUMNS[type] || [];
    worksheet.columns = columns.map((c) => ({ header: c.label, key: c.key, width: c.width }));

    worksheet.getRow(1).font = { bold: true };

    for (const row of data) {
      worksheet.addRow(row);
    }

    const buffer = await workbook.xlsx.writeBuffer();
    const stream = new Readable();
    stream.push(buffer);
    stream.push(null);

    return { stream, filename: `${type}_${Date.now()}.xlsx` };
  }

  private async exportToPdf(type: string, data: any[]): Promise<{ stream: Readable; filename: string }> {
    const doc = new PDFDocument({ margin: 20, size: 'A4', layout: 'landscape' });
    const stream = new PassThrough();
    doc.pipe(stream);

    const columns = REPORT_COLUMNS[type] || [];
    const pageWidth = doc.page.width - 40;
    const colWidth = pageWidth / Math.max(columns.length, 1);

    doc.fontSize(10).font('Helvetica-Bold');
    let y = 20;
    let x = 20;

    for (const col of columns) {
      doc.rect(x, y, colWidth, 18).stroke();
      doc.text(col.label, x + 2, y + 3, { width: colWidth - 4, align: 'left' });
      x += colWidth;
    }

    doc.font('Helvetica');
    y += 18;

    for (const row of data) {
      if (y > doc.page.height - 30) {
        doc.addPage();
        y = 20;
        x = 20;
        doc.fontSize(10).font('Helvetica-Bold');
        for (const col of columns) {
          doc.rect(x, y, colWidth, 18).stroke();
          doc.text(col.label, x + 2, y + 3, { width: colWidth - 4, align: 'left' });
          x += colWidth;
        }
        doc.font('Helvetica');
        y += 18;
      }

      x = 20;
      for (const col of columns) {
        const val = row[col.key];
        const text = val != null ? String(val) : '';
        doc.rect(x, y, colWidth, 16).stroke();
        doc.fontSize(8).text(text, x + 2, y + 3, { width: colWidth - 4, align: 'left' });
        x += colWidth;
      }
      y += 16;
    }

    doc.end();

    return { stream, filename: `${type}_${Date.now()}.pdf` };
  }

  private async getReportData(type: string, query: ExportQueryDto): Promise<any[]> {
    const reportQuery = {
      page: 1,
      pageSize: MAX_ROWS,
      startDate: query.startDate,
      endDate: query.endDate,
      categoryId: query.categoryId,
      vendorId: query.vendorId,
      warehouseId: query.warehouseId,
    };

    const yearQuery = { year: query.year ? parseInt(query.year, 10) : undefined };

    switch (type) {
      case 'sales-detail': {
        const result = await this.reportService.getSalesDetail(reportQuery);
        return result.items;
      }
      case 'monthly-sales': {
        return this.reportService.getMonthlySales(yearQuery);
      }
      case 'sales-category': {
        return this.reportService.getSalesCategory(reportQuery);
      }
      case 'inventory-detail': {
        const result = await this.reportService.getInventoryDetail(reportQuery);
        return result.items;
      }
      case 'stock-summary': {
        return this.reportService.getStockSummary();
      }
      case 'flow-records': {
        const result = await this.reportService.getFlowRecords(reportQuery);
        return result.items;
      }
      case 'receivables-analysis': {
        return this.reportService.getReceivablesAnalysis();
      }
      case 'cash-flow': {
        return this.reportService.getCashFlow(reportQuery);
      }
      default:
        throw new BadRequestException(`不支持的报表类型: ${type}`);
    }
  }
}
