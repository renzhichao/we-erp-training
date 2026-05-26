import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConfigEntity } from '../base/config/entities/config.entity';
import { WechatConfigService } from '../../config/wechat.config';
import { WechatController } from './wechat.controller';
import { WechatService } from './wechat.service';
import { WxExchangeModule } from './exchange/wx-exchange.module';
import { WxPolicyModule } from './policy/wx-policy.module';
import { MobileBindModule } from './mobile-bind/mobile-bind.module';
import { CustomerModule } from './customer/customer.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([ConfigEntity]),
    WxExchangeModule,
    WxPolicyModule,
    MobileBindModule,
    CustomerModule,
  ],
  controllers: [WechatController],
  providers: [WechatService, WechatConfigService],
  exports: [WechatService],
})
export class WechatModule {}
