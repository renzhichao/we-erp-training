import {
  Controller,
  Post,
  Get,
  Body,
  Param,
  Query,
  ParseUUIDPipe,
} from '@nestjs/common';
import { WxExchangeService } from './wx-exchange.service';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { CreateExchangeDto } from './dto/create-exchange.dto';
import { ExchangeQueryDto, PointsHistoryQueryDto } from './dto/exchange-query.dto';

@Controller('api/v1/wechat/exchange')
export class WxExchangeController {
  constructor(private readonly exchangeService: WxExchangeService) {}

  @Post()
  async create(
    @CurrentUser('userId') userId: string,
    @Body() dto: CreateExchangeDto,
  ) {
    return this.exchangeService.createExchange(dto.vendorId, dto, userId);
  }

  @Get('points/history')
  async pointsHistory(
    @Query('vendorId', ParseUUIDPipe) vendorId: string,
    @Query() query: PointsHistoryQueryDto,
  ) {
    return this.exchangeService.getPointsHistory(vendorId, query);
  }

  @Get()
  async findAll(@Query() query: ExchangeQueryDto) {
    return this.exchangeService.queryExchanges(query);
  }

  @Get(':id')
  async findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.exchangeService.getExchangeById(id);
  }

  @Post(':id/cancel')
  async cancel(
    @CurrentUser('userId') userId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body('reason') reason: string,
  ) {
    return this.exchangeService.cancelExchange(id, reason, userId);
  }
}
