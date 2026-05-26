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
import { CreateLendOrderDto } from './dto/create-lend-order.dto';
import { UpdateLendOrderDto } from './dto/update-lend-order.dto';
import { LendOrderQueryDto } from './dto/lend-order-query.dto';
import { ReturnItemsDto } from './dto/return-items.dto';
import { LendOrderService } from './lend-order.service';

@UseGuards(JwtAuthGuard)
@Controller('api/v1/outbound/lend')
export class LendOrderController {
  constructor(private readonly lendOrderService: LendOrderService) {}

  @Get()
  findAll(@Query() query: LendOrderQueryDto) {
    return this.lendOrderService.findAll(query);
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.lendOrderService.findOne(id);
  }

  @Post()
  create(@Body() dto: CreateLendOrderDto) {
    return this.lendOrderService.create(dto);
  }

  @Put(':id')
  update(
    @Param('id') id: string,
    @Body() dto: UpdateLendOrderDto,
  ) {
    return this.lendOrderService.update(id, dto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.lendOrderService.remove(id);
  }

  @Post(':id/lend')
  lend(@Param('id') id: string) {
    return this.lendOrderService.lend(id);
  }

  @Post(':id/return')
  returnItems(
    @Param('id') id: string,
    @Body() dto: ReturnItemsDto,
  ) {
    return this.lendOrderService.returnItems(id, dto);
  }
}
