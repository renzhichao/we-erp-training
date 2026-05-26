import { Module } from '@nestjs/common';
import { LendOrderModule } from './lend/lend-order.module';
import { ModifyOrderModule } from './modify/modify-order.module';
import { DisposeOrderModule } from './dispose/dispose-order.module';

@Module({
  imports: [LendOrderModule, ModifyOrderModule, DisposeOrderModule],
  exports: [LendOrderModule, ModifyOrderModule, DisposeOrderModule],
})
export class OutboundModule {}
