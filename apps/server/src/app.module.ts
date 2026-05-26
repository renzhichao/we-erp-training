import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { RedisModule } from './common/redis/redis.module';
import { EventModule } from './common/events/event.module';
import { CommonModule } from './common/common.module';
import { getDatabaseConfig } from './config/database.config';
import { AuthModule } from './modules/auth/auth.module';
import { BaseModule } from './modules/base/base.module';
import { PurchaseModule } from './modules/purchase/purchase.module';
import { InventoryModule } from './modules/inventory/inventory.module';
import { SystemModule } from './modules/system/system.module';
import { SaleModule } from './modules/sale/sale.module';
import { DashboardModule } from './modules/dashboard/dashboard.module';
import { FinanceModule } from './modules/finance/finance.module';
import { OutboundModule } from './modules/outbound/outbound.module';
import { ReportModule } from './modules/report/report.module';
import { UploadModule } from './modules/upload/upload.module';
import { WechatModule } from './modules/wechat/wechat.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env.local', '.env'],
    }),
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (configService: ConfigService) =>
        getDatabaseConfig(configService),
    }),
    RedisModule,
    EventModule,
    CommonModule,
    AuthModule,
    SystemModule,
    BaseModule,
    PurchaseModule,
    InventoryModule,
    SaleModule,
    DashboardModule,
    FinanceModule,
    OutboundModule,
    ReportModule,
    UploadModule,
    WechatModule,
  ],
  controllers: [],
  providers: [],
})
export class AppModule {}
