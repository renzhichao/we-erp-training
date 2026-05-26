import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { DisposeOrderService } from './dispose-order.service';
import { CreateDisposeOrderDto } from './dto/create-dispose-order.dto';
import { UpdateDisposeOrderDto } from './dto/update-dispose-order.dto';
import { DisposeOrderQueryDto } from './dto/dispose-order-query.dto';

@UseGuards(JwtAuthGuard)
@Controller('api/v1/outbound/dispose')
export class DisposeOrderController {
  constructor(private readonly disposeOrderService: DisposeOrderService) {}

  @Get()
  findAll(@Query() query: DisposeOrderQueryDto) {
    return this.disposeOrderService.findAll(query);
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.disposeOrderService.findOne(id);
  }

  @Post()
  create(@Body() dto: CreateDisposeOrderDto) {
    return this.disposeOrderService.create(dto);
  }

  @Put(':id')
  update(@Param('id') id: string, @Body() dto: UpdateDisposeOrderDto) {
    return this.disposeOrderService.update(id, dto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.disposeOrderService.remove(id);
  }

  @Post(':id/confirm')
  confirm(@Param('id') id: string) {
    return this.disposeOrderService.confirm(id);
  }
}
