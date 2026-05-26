import { ConfigService } from '@nestjs/config';
import { TypeOrmModuleOptions } from '@nestjs/typeorm';
import { DataSource, DataSourceOptions } from 'typeorm';
import { Migration1700000000001 } from '../migrations/001-enable-extensions';
import { Migration1700000000002 } from '../migrations/002-organizations';
import { Migration1700000000003 } from '../migrations/003-roles';
import { Migration1700000000004 } from '../migrations/004-permissions';
import { Migration1700000000005 } from '../migrations/005-users';
import { Migration1700000000006 } from '../migrations/006-audit-logs';
import { Migration1700000000007 } from '../migrations/007-login-logs';
import { Migration1700000000008 } from '../migrations/008-categories';
import { Migration1700000000009 } from '../migrations/009-styles';
import { Migration1700000000010 } from '../migrations/010-vendors';
import { Migration1700000000011 } from '../migrations/011-configs';
import { Migration1700000000012 } from '../migrations/012-warehouses';
import { Migration1700000000013 } from '../migrations/013-purchase-orders';
import { Migration1700000000014 } from '../migrations/014-inbound-orders';
import { Migration1700000000015 } from '../migrations/015-materials-stock-logs';
import { Migration1700000000016 } from '../migrations/016-sales';
import { Migration1700000000017 } from '../migrations/017-point-events';
import { Migration1700000000019 } from '../migrations/019-finance-outbound';
import { Migration1700000000020 } from '../migrations/020-finance-seeds';

export const getDatabaseConfig = (
  configService: ConfigService,
): TypeOrmModuleOptions => {
  return {
    type: 'postgres',
    host: configService.get<string>('DB_HOST', 'localhost'),
    port: configService.get<number>('DB_PORT', 5432),
    username: configService.get<string>('DB_USERNAME', 'postgres'),
    password: configService.get<string>('DB_PASSWORD', 'postgres'),
    database: configService.get<string>('DB_DATABASE', 'we_erp'),
    entities: [__dirname + '/../modules/**/*.entity{.ts,.js}'],
    migrations: [
      Migration1700000000001,
      Migration1700000000002,
      Migration1700000000003,
      Migration1700000000004,
      Migration1700000000005,
      Migration1700000000006,
      Migration1700000000007,
      Migration1700000000008,
      Migration1700000000009,
      Migration1700000000010,
      Migration1700000000011,
      Migration1700000000012,
      Migration1700000000013,
      Migration1700000000014,
      Migration1700000000015,
      Migration1700000000016,
      Migration1700000000017,
      Migration1700000000019,
      Migration1700000000020,
    ],
    synchronize: false,
    logging: configService.get<string>('DB_LOGGING', 'false') === 'true',
  };
};

export const dataSourceOptions: DataSourceOptions = {
  type: 'postgres',
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT || '5432', 10),
  username: process.env.DB_USERNAME || 'postgres',
  password: process.env.DB_PASSWORD || 'postgres',
  database: process.env.DB_DATABASE || 'we_erp',
  entities: [__dirname + '/../modules/**/*.entity{.ts,.js}'],
  migrations: [
    Migration1700000000001,
    Migration1700000000002,
    Migration1700000000003,
    Migration1700000000004,
    Migration1700000000005,
    Migration1700000000006,
    Migration1700000000007,
    Migration1700000000008,
    Migration1700000000009,
    Migration1700000000010,
    Migration1700000000011,
    Migration1700000000012,
    Migration1700000000013,
    Migration1700000000014,
    Migration1700000000015,
    Migration1700000000016,
      Migration1700000000017,
      Migration1700000000019,
      Migration1700000000020,
  ],
  synchronize: false,
};

export default new DataSource(dataSourceOptions);
