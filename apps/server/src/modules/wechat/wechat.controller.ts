import { Controller, Post, Body } from '@nestjs/common';
import { Public } from '../../common/decorators/public.decorator';
import { WechatService } from './wechat.service';
import { WechatLoginDto } from './dto/wechat-login.dto';

@Controller('api/v1/wechat')
export class WechatController {
  constructor(private readonly wechatService: WechatService) {}

  @Public()
  @Post('auth/login')
  async login(@Body() dto: WechatLoginDto) {
    const session = await this.wechatService.codeToSession(dto.code);
    return { openid: session.openid, sessionKey: session.session_key };
  }
}
