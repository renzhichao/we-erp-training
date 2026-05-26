import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Query,
  Param,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { InboundOrderService } from './inbound-order.service';
import { CreateInboundOrderDto, UpdateInboundOrderDto } from './dto/create-inbound-order.dto';
import { InboundOrderQueryDto } from './dto/inbound-order-query.dto';

@UseGuards(JwtAuthGuard)
@Controller('api/v1/inbound/orders')
export class InboundOrderController {
  constructor(private readonly inboundOrderService: InboundOrderService) {}

  @Get()
  findAll(@Query() query: InboundOrderQueryDto) {
    return this.inboundOrderService.findAll(query);
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.inboundOrderService.findOne(id);
  }

  @Post()
  create(@Body() dto: CreateInboundOrderDto) {
    return this.inboundOrderService.create(dto);
  }

  @Put(':id')
  update(@Param('id') id: string, @Body() dto: UpdateInboundOrderDto) {
    return this.inboundOrderService.update(id, dto);
  }

  @Post(':id/confirm')
  confirm(@Param('id') id: string) {
    return this.inboundOrderService.confirm(id);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.inboundOrderService.remove(id);
  }
}
