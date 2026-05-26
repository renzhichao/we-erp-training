import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { VendorEntity } from '../../base/vendor/entities/vendor.entity';
import { ConfigEntity } from '../../base/config/entities/config.entity';
import { MobileBindEntity } from './mobile-bind.entity';
import { MobileBindController } from './mobile-bind.controller';
import { MobileBindService } from './mobile-bind.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([MobileBindEntity, VendorEntity, ConfigEntity]),
  ],
  controllers: [MobileBindController],
  providers: [MobileBindService],
  exports: [MobileBindService],
})
export class MobileBindModule {}
