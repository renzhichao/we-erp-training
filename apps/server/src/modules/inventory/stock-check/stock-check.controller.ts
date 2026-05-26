import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Param,
  Query,
  Body,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { StockCheckService } from './stock-check.service';
import { CreateStockCheckDto } from './dto/create-stock-check.dto';
import { UpdateStockCheckDto } from './dto/update-stock-check.dto';
import { StockCheckQueryDto } from './dto/stock-check-query.dto';
import { ScanItemDto } from './dto/scan-item.dto';

@UseGuards(JwtAuthGuard)
@Controller('api/v1/inventory/stock-checks')
export class StockCheckController {
  constructor(private readonly stockCheckService: StockCheckService) {}

  @Get()
  findAll(@Query() query: StockCheckQueryDto) {
    return this.stockCheckService.findAll(query);
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.stockCheckService.findOne(id);
  }

  @Post()
  create(@Body() dto: CreateStockCheckDto) {
    return this.stockCheckService.create(dto);
  }

  @Put(':id')
  update(@Param('id') id: string, @Body() dto: UpdateStockCheckDto) {
    return this.stockCheckService.update(id, dto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.stockCheckService.remove(id);
  }

  @Post(':id/start')
  startCounting(@Param('id') id: string) {
    return this.stockCheckService.startCounting(id);
  }

  @Post(':id/scan')
  scanItem(@Param('id') id: string, @Body() dto: ScanItemDto) {
    return this.stockCheckService.scanItem(id, dto);
  }

  @Post(':id/compare')
  compare(@Param('id') id: string) {
    return this.stockCheckService.compare(id);
  }

  @Post(':id/complete')
  complete(@Param('id') id: string) {
    return this.stockCheckService.complete(id);
  }
}
