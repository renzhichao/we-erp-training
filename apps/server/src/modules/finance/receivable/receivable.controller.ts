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
import { ReceivableService } from './receivable.service';
import { ReceivableQueryDto } from './dto/receivable-query.dto';
import { ReceivePaymentDto } from './dto/receive-payment.dto';

@UseGuards(JwtAuthGuard)
@Controller('api/v1/finance/receivables')
export class ReceivableController {
  constructor(private readonly receivableService: ReceivableService) {}

  @Get()
  findAll(@Query() query: ReceivableQueryDto) {
    return this.receivableService.findAll(query);
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.receivableService.findOne(id);
  }

  @Post(':id/receive')
  receivePayment(
    @Param('id') id: string,
    @Body() dto: ReceivePaymentDto,
  ) {
    return this.receivableService.receivePayment(id, dto);
  }
}
