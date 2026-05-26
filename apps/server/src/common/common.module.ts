import { Global, Module } from '@nestjs/common';
import { ImportService } from './services/import.service';
import { ExportService } from './services/export.service';
import { OrderNoGenerator } from './services/order-no-generator';

@Global()
@Module({
  providers: [ImportService, ExportService, OrderNoGenerator],
  exports: [ImportService, ExportService, OrderNoGenerator],
})
export class CommonModule {}
