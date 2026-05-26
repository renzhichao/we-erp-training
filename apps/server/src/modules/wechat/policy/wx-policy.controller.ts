import {
  Controller,
  Get,
  Post,
  Param,
  Query,
  Body,
  Req,
} from '@nestjs/common';
import { WxPolicyService } from './wx-policy.service';
import { PolicyQueryDto } from './dto/policy-query.dto';
import { VoidPolicyDto } from './dto/void-policy.dto';
import { Public } from '../../../common/decorators/public.decorator';

@Controller('api/v1/wechat/policy')
export class WxPolicyController {
  constructor(private readonly policyService: WxPolicyService) {}

  @Post('generate/:saleOrderId')
  async generate(@Param('saleOrderId') saleOrderId: string) {
    const policy = await this.policyService.generatePolicy(saleOrderId);
    return policy;
  }

  @Get()
  async findAll(@Query() query: PolicyQueryDto) {
    return this.policyService.queryPolicies(query);
  }

  @Get(':id')
  async findOne(@Param('id') id: string) {
    return this.policyService.getPolicyById(id);
  }

  @Public()
  @Get('verify/:policyNo')
  async verify(@Param('policyNo') policyNo: string) {
    return this.policyService.getPolicyByNo(policyNo);
  }

  @Post(':id/void')
  async void(
    @Param('id') id: string,
    @Body() dto: VoidPolicyDto,
    @Req() req: any,
  ) {
    const userId = req.user?.id;
    return this.policyService.voidPolicy(id, dto, userId);
  }
}
