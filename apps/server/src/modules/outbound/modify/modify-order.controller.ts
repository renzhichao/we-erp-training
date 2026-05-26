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
import { ModifyOrderService } from './modify-order.service';
import { CreateModifyOrderDto } from './dto/create-modify-order.dto';
import { UpdateModifyOrderDto } from './dto/update-modify-order.dto';
import { ModifyOrderQueryDto } from './dto/modify-order-query.dto';
import { CompleteModifyDto } from './dto/complete-modify.dto';

@UseGuards(JwtAuthGuard)
@Controller('api/v1/outbound/modify')
export class ModifyOrderController {
  constructor(private readonly modifyOrderService: ModifyOrderService) {}

  @Get()
  findAll(@Query() query: ModifyOrderQueryDto) {
    return this.modifyOrderService.findAll(query);
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.modifyOrderService.findOne(id);
  }

  @Post()
  create(@Body() dto: CreateModifyOrderDto) {
    return this.modifyOrderService.create(dto);
  }

  @Put(':id')
  update(@Param('id') id: string, @Body() dto: UpdateModifyOrderDto) {
    return this.modifyOrderService.update(id, dto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.modifyOrderService.remove(id);
  }

  @Post(':id/start')
  startModify(@Param('id') id: string) {
    return this.modifyOrderService.startModify(id);
  }

  @Post(':id/complete')
  completeModify(@Param('id') id: string, @Body() dto: CompleteModifyDto) {
    return this.modifyOrderService.completeModify(id, dto);
  }
}
