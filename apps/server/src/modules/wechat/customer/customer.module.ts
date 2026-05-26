import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { VendorEntity } from '../../base/vendor/entities/vendor.entity';
import { WxPolicyEntity } from '../policy/wx-policy.entity';
import { SaleEntity } from '../../sale/entities/sale.entity';
import { MobileBindEntity } from '../mobile-bind/mobile-bind.entity';
import { CustomerController } from './customer.controller';
import { CustomerService } from './customer.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      MobileBindEntity,
      VendorEntity,
      WxPolicyEntity,
      SaleEntity,
    ]),
  ],
  controllers: [CustomerController],
  providers: [CustomerService],
  exports: [CustomerService],
})
export class CustomerModule {}
