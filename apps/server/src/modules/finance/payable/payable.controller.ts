import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Query,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { PayableService } from './payable.service';
import { PayableQueryDto } from './dto/payable-query.dto';
import { MakePaymentDto } from './dto/make-payment.dto';

@UseGuards(JwtAuthGuard)
@Controller('api/v1/finance/payables')
export class PayableController {
  constructor(private readonly payableService: PayableService) {}

  @Get()
  findAll(@Query() query: PayableQueryDto) {
    return this.payableService.findAll(query);
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.payableService.findOne(id);
  }

  @Post(':id/pay')
  makePayment(
    @Param('id') id: string,
    @Body() dto: MakePaymentDto,
  ) {
    return this.payableService.makePayment(id, dto);
  }
}
