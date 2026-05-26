import {
  Controller,
  Get,
  Param,
  Query,
  Res,
  UseGuards,
} from '@nestjs/common';
import { Response } from 'express';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { ReportService } from './report.service';
import { ExportService } from './export.service';
import { ReportQueryDto, YearQueryDto } from './dto/report-query.dto';
import { ExportQueryDto } from './dto/export-query.dto';

@UseGuards(JwtAuthGuard)
@Controller('api/v1/reports')
export class ReportController {
  constructor(
    private readonly reportService: ReportService,
    private readonly exportService: ExportService,
  ) {}

  @Get('sales-detail')
  getSalesDetail(@Query() query: ReportQueryDto) {
    return this.reportService.getSalesDetail(query);
  }

  @Get('monthly-sales')
  getMonthlySales(@Query() query: YearQueryDto) {
    return this.reportService.getMonthlySales(query);
  }

  @Get('sales-category')
  getSalesCategory(@Query() query: ReportQueryDto) {
    return this.reportService.getSalesCategory(query);
  }

  @Get('inventory-detail')
  getInventoryDetail(@Query() query: ReportQueryDto) {
    return this.reportService.getInventoryDetail(query);
  }

  @Get('stock-summary')
  getStockSummary() {
    return this.reportService.getStockSummary();
  }

  @Get('flow-records')
  getFlowRecords(@Query() query: ReportQueryDto) {
    return this.reportService.getFlowRecords(query);
  }

  @Get('receivables-analysis')
  getReceivablesAnalysis() {
    return this.reportService.getReceivablesAnalysis();
  }

  @Get('cash-flow')
  getCashFlow(@Query() query: ReportQueryDto) {
    return this.reportService.getCashFlow(query);
  }

  @Get('export/:type')
  async export(
    @Param('type') type: string,
    @Query() query: ExportQueryDto,
    @Res() res: Response,
  ) {
    const { stream, filename } = await this.exportService.export(type, query);

    const ext = query.format === 'pdf' ? 'pdf' : 'xlsx';
    res.setHeader('Content-Type', ext === 'pdf' ? 'application/pdf' : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);

    stream.pipe(res);
  }
}
