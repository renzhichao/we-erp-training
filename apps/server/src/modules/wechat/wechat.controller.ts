import { Controller, Post, Body, Inject } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as jwt from 'jsonwebtoken';
import { Public } from '../../common/decorators/public.decorator';
import { WechatService } from './wechat.service';
import { WechatLoginDto } from './dto/wechat-login.dto';

@Controller('api/v1/wechat')
export class WechatController {
  constructor(
    private readonly wechatService: WechatService,
    @Inject(ConfigService)
    private readonly configService: ConfigService,
  ) {}

  @Public()
  @Post('auth/login')
  async login(@Body() dto: WechatLoginDto) {
    const session = await this.wechatService.codeToSession(dto.code);
    const jwtSecret = this.configService.get<string>(
      'JWT_SECRET',
      'your-jwt-secret-change-in-production',
    ) as string;
    const accessToken = jwt.sign(
      {
        openid: session.openid,
        type: 'wechat',
      },
      jwtSecret,
      { expiresIn: '7d' },
    );
    return { accessToken, openid: session.openid };
  }
}
