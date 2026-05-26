import {
  Controller,
  Get,
  Post,
  Param,
  Query,
  Body,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { MaterialQueryDto } from './dto/material-query.dto';
import { StockLogQueryDto } from './dto/stock-log-query.dto';
import { BatchPriceAdjustDto } from './dto/batch-price-adjust.dto';
import { BatchTransferDto } from './dto/batch-transfer.dto';
import { BatchStatusChangeDto } from './dto/batch-status-change.dto';
import { MaterialService } from './material.service';
import { StockLogService } from './stock-log.service';

@UseGuards(JwtAuthGuard)
@Controller('api/v1/inventory/materials')
export class MaterialController {
  constructor(
    private readonly materialService: MaterialService,
    private readonly stockLogService: StockLogService,
  ) {}

  @Get()
  findAll(@Query() query: MaterialQueryDto) {
    return this.materialService.findAll(query);
  }

  @Get('search')
  search(@Query('keyword') keyword: string) {
    return this.materialService.search(keyword);
  }

  @Get('alerts')
  alerts() {
    return this.materialService.alerts();
  }

  @Get('category-summary')
  categorySummary() {
    return this.materialService.categorySummary();
  }

  @Get('warehouse-summary')
  warehouseSummary() {
    return this.materialService.warehouseSummary();
  }

  @Get('stock-logs')
  stockLogs(@Query() query: StockLogQueryDto) {
    return this.stockLogService.findAll(query);
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.materialService.findOne(id);
  }

  @Get(':id/trace')
  trace(@Param('id') id: string) {
    return this.materialService.trace(id);
  }

  @Post('batch/price-adjust')
  batchPriceAdjust(@Body() dto: BatchPriceAdjustDto) {
    return this.materialService.batchPriceAdjust(dto);
  }

  @Post('batch/transfer')
  batchTransfer(@Body() dto: BatchTransferDto) {
    return this.materialService.batchTransfer(dto);
  }

  @Post('batch/status-change')
  batchStatusChange(@Body() dto: BatchStatusChangeDto) {
    return this.materialService.batchStatusChange(dto);
  }
}
