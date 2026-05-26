import {
  Controller,
  Post,
  Get,
  Body,
  UseGuards,
  Req,
  BadRequestException,
} from '@nestjs/common';
import { Public } from '../../../common/decorators/public.decorator';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { MobileBindService } from './mobile-bind.service';
import { SendSmsDto } from './dto/send-sms.dto';
import { BindPhoneDto } from './dto/bind-phone.dto';
import { UnbindDto } from './dto/unbind.dto';

@Controller('api/v1/wechat/bind')
export class MobileBindController {
  constructor(private readonly bindService: MobileBindService) {}

  @Public()
  @Post('send-sms')
  sendSms(@Body() dto: SendSmsDto) {
    return this.bindService.sendSmsCode(dto);
  }

  @Public()
  @Post('bind')
  bind(@Body() dto: BindPhoneDto, @Req() req: any) {
    const openid = dto.openid ?? req.user?.openid;
    if (!openid) {
      throw new BadRequestException('缺少 openid');
    }
    return this.bindService.bindPhone(openid, dto);
  }

  @UseGuards(JwtAuthGuard)
  @Post('unbind')
  unbind(@Body() dto: UnbindDto, @Req() req: any) {
    const openid = req.user.openid;
    return this.bindService.unbindPhone(openid, dto);
  }

  @UseGuards(JwtAuthGuard)
  @Get('info')
  info(@Req() req: any) {
    const openid = req.user.openid;
    return this.bindService.getBindInfo(openid);
  }
}
