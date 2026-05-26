import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConfigEntity } from '../base/config/entities/config.entity';
import { WechatConfigService } from '../../config/wechat.config';
import { WechatController } from './wechat.controller';
import { WechatService } from './wechat.service';
import { WxExchangeModule } from './exchange/wx-exchange.module';
import { WxPolicyModule } from './policy/wx-policy.module';
import { MobileBindEntity } from './entities/mobile-bind.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([ConfigEntity, MobileBindEntity]),
    WxExchangeModule,
    WxPolicyModule,
  ],
  controllers: [WechatController],
  providers: [WechatService, WechatConfigService],
  exports: [WechatService],
})
export class WechatModule {}
