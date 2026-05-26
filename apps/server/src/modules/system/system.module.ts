import { Module } from '@nestjs/common';
import { AuditLogSubscriber } from '../../common/subscribers/audit-log.subscriber';
import { PermissionModule } from './permission/permission.module';
import { RoleModule } from './role/role.module';
import { UserModule } from './user/user.module';

@Module({
  imports: [RoleModule, PermissionModule, UserModule],
  providers: [AuditLogSubscriber],
  exports: [RoleModule, PermissionModule, UserModule],
})
export class SystemModule {}
