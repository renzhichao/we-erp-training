import {
  Controller,
  Get,
  Post,
  Param,
  Body,
  Query,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CreateSaleDto } from './dto/create-sale.dto';
import { SaleQueryDto } from './dto/sale-query.dto';
import { AddPaymentDto } from './dto/add-payment.dto';
import { SaleService } from './sale.service';

@UseGuards(JwtAuthGuard)
@Controller('api/v1/sale/orders')
export class SaleController {
  constructor(private readonly saleService: SaleService) {}

  @Get()
  findAll(@Query() query: SaleQueryDto) {
    return this.saleService.findAll(query);
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.saleService.findOne(id);
  }

  @Post()
  create(@Body() dto: CreateSaleDto) {
    return this.saleService.create(dto);
  }

  @Post(':id/confirm')
  confirm(@Param('id') id: string) {
    return this.saleService.confirm(id);
  }

  @Post(':id/cancel')
  cancel(@Param('id') id: string) {
    return this.saleService.cancel(id);
  }

  @Get(':id/payments')
  getPayments(@Param('id') id: string) {
    return this.saleService.getPayments(id);
  }

  @Post(':id/payments')
  addPayment(@Param('id') id: string, @Body() dto: AddPaymentDto) {
    return this.saleService.addPayment(id, dto);
  }
}
