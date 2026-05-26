import {
  Controller,
  Get,
  Query,
  UseGuards,
  Req,
} from '@nestjs/common';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { CustomerService } from './customer.service';
import { CustomerQueryDto } from './dto/customer-query.dto';

@UseGuards(JwtAuthGuard)
@Controller('api/v1/wechat/customer')
export class CustomerController {
  constructor(private readonly customerService: CustomerService) {}

  @Get('points')
  getPoints(@Req() req: any) {
    return this.customerService.getPoints(req.user.openid);
  }

  @Get('policies')
  getPolicies(@Req() req: any, @Query() query: CustomerQueryDto) {
    return this.customerService.getPolicies(req.user.openid, query);
  }

  @Get('orders')
  getOrders(@Req() req: any, @Query() query: CustomerQueryDto) {
    return this.customerService.getOrders(req.user.openid, query);
  }
}
