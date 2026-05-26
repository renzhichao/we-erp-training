import { Module } from '@nestjs/common';
import { CategoryModule } from './category/category.module';
import { ConfigModule } from './config/config.module';
import { StyleModule } from './style/style.module';
import { VendorModule } from './vendor/vendor.module';
import { WarehouseModule } from './warehouse/warehouse.module';
import { LabelModule } from './label/label.module';

@Module({
  imports: [CategoryModule, ConfigModule, StyleModule, VendorModule, WarehouseModule, LabelModule],
  exports: [CategoryModule, ConfigModule, StyleModule, VendorModule, WarehouseModule, LabelModule],
})
export class BaseModule {}
