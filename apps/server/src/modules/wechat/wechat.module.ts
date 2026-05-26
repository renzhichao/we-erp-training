import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConfigEntity } from '../base/config/entities/config.entity';
import { WechatConfigService } from '../../config/wechat.config';
import { WechatController } from './wechat.controller';
import { WechatService } from './wechat.service';

@Module({
  imports: [TypeOrmModule.forFeature([ConfigEntity])],
  controllers: [WechatController],
  providers: [WechatService, WechatConfigService],
  exports: [WechatService],
})
export class WechatModule {}
