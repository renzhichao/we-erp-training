import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { WxPolicyEntity } from './wx-policy.entity';
import { WxPolicyService } from './wx-policy.service';
import { WxPolicyController } from './wx-policy.controller';
import { MobileBindEntity } from '../entities/mobile-bind.entity';

@Module({
  imports: [TypeOrmModule.forFeature([WxPolicyEntity, MobileBindEntity])],
  controllers: [WxPolicyController],
  providers: [WxPolicyService],
  exports: [WxPolicyService],
})
export class WxPolicyModule {}
