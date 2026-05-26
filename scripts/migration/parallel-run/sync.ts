/**
 * 增量同步机制
 *
 * 在迁移窗口期间，将老系统产生的新数据同步到新系统
 */

import { DataSource } from 'typeorm';
import { MigrationFramework } from '../migration-framework';
import { OrganizationEntity } from '../../../apps/server/src/modules/system/entities/organization.entity';
import { RoleEntity } from '../../../apps/server/src/modules/system/entities/role.entity';
import { PermissionEntity } from '../../../apps/server/src/modules/system/entities/permission.entity';
import { UserEntity } from '../../../apps/server/src/modules/system/entities/user.entity';
import { CategoryEntity } from '../../../apps/server/src/modules/base/category/entities/category.entity';
import { StyleEntity } from '../../../apps/server/src/modules/base/style/entities/style.entity';
import { VendorEntity } from '../../../apps/server/src/modules/base/vendor/entities/vendor.entity';
import { ConfigEntity } from '../../../apps/server/src/modules/base/config/entities/config.entity';

export interface SyncConfig {
  oldSystemDbConfig: {
    host: string;
    port: number;
    database: string;
    username: string;
    password: string;
    schema?: string;
  };
  syncWindow: {
    startTime: Date;
    endTime: Date;
  };
}

export async function incrementalSync(
  dataSource: DataSource,
  framework: MigrationFramework,
  config: SyncConfig,
): Promise<void> {
  const { oldSystemDbConfig, syncWindow } = config;

  console.log(`\n${'='.repeat(60)}`);
  console.log(`增量数据同步`);
  console.log(`${'='.repeat(60)}\n`);

  console.log(`同步窗口: ${syncWindow.startTime.toISOString()} ~ ${syncWindow.endTime.toISOString()}`);
  console.log(`源数据库: ${oldSystemDbConfig.host}:${oldSystemDbConfig.port}/${oldSystemDbConfig.database}`);
  console.log();

  let totalSynced = 0;
  let totalFailed = 0;

  try {
    const oldDataSource = new DataSource({
      type: 'postgres',
      host: oldSystemDbConfig.host,
      port: oldSystemConfig.port,
      username: oldSystemConfig.username,
      password: oldSystemConfig.password,
      database: oldSystemDbConfig.database,
      schema: oldSystemConfig.schema || 'public',
      synchronize: false,
    });

    await oldDataSource.initialize();
    console.log('✓ 已连接到老系统数据库\n');

    // 同步各个表的数据
    const syncOperations = [
      { name: 'organizations', oldRepo: 'organizations', newRepo: OrganizationEntity, key: 'id' },
      { name: 'roles', oldRepo: 'roles', newRepo: RoleEntity, key: 'id' },
      { name: 'permissions', oldRepo: 'permissions', newRepo: PermissionEntity, key: 'id' },
      { name: 'users', oldRepo: 'users', newRepo: UserEntity, key: 'id' },
      { name: 'categories', oldRepo: 'categories', newRepo: CategoryEntity, key: 'id' },
      { name: 'styles', oldRepo: 'styles', newRepo: StyleEntity, key: 'id' },
      { name: 'vendors', oldRepo: 'vendors', newRepo: VendorEntity, key: 'id' },
      { name: 'configs', oldRepo: 'configs', newRepo: ConfigEntity, key: 'key' },
    ];

    for (const operation of syncOperations) {
      console.log(`\n同步 ${operation.name}...`);

      try {
        const synced = await syncTable(
          oldDataSource,
          dataSource,
          framework,
          operation,
          syncWindow,
        );

        totalSynced += synced.success;
        totalFailed += synced.failed;
        console.log(`✓ ${operation.name}: ${synced.success} 成功, ${synced.failed} 失败`);
      } catch (error) {
        totalFailed++;
        console.error(`✗ ${operation.name}: ${error.message}`);
        await framework.logError('incremental_sync', null, error.message, error.stack, { table: operation.name }, 'incremental-sync');
      }
    }

    await oldDataSource.destroy();

    console.log(`\n✅ 增量同步完成: ${totalSynced} 成功, ${totalFailed} 失败`);

    // 记录同步结果
    await framework.logError('incremental_sync', null, 'Sync completed', null, { totalSynced, totalFailed }, 'incremental-sync');
  } catch (error) {
    console.error('\n❌ 增量同步失败:', error.message);
    throw error;
  }
}

async function syncTable(
  oldDataSource: DataSource,
  newDataSource: DataSource,
  framework: MigrationFramework,
  operation: any,
  syncWindow: { startTime: Date; endTime: Date },
): Promise<{ success: number; failed: number }> {
  const oldRepo = oldDataSource.getRepository(operation.oldRepo as any);
  const newRepo = newDataSource.getRepository(operation.newRepo);

  // 查询同步窗口期间的新增/修改记录
  const oldData = await oldRepo
    .createQueryBuilder('t')
    .where('t.createdAt BETWEEN :start AND :end', {
      start: syncWindow.startTime,
      end: syncWindow.endTime,
    })
    .orderBy('t.createdAt', 'ASC')
    .getMany();

  if (oldData.length === 0) {
    console.log(`  (无新增/修改数据)`);
    return { success: 0, failed: 0 };
  }

  let success = 0;
  let failed = 0;

  for (const oldRecord of oldData) {
    try {
      // 检查是否已存在
      const existing = await newRepo.findOne({
        where: { [operation.key]: oldRecord[operation.key] },
      });

      if (existing) {
        // 更新现有记录
        Object.assign(existing, oldRecord);
        await newRepo.save(existing);
        console.log(`  更新: ${operation.key}=${oldRecord[operation.key]}`);
      } else {
        // 插入新记录
        const newRecord = newRepo.create(oldRecord);
        await newRepo.save(newRecord);
        console.log(`  新增: ${operation.key}=${oldRecord[operation.key]}`);
        await framework.saveIdMapping(operation.oldRepo, oldRecord[operation.key], newRecord.id);
      }

      success++;
    } catch (error) {
      failed++;
      console.error(`  失败: ${operation.key}=${oldRecord[operation.key]}: ${error.message}`);
      await framework.logError(
        'incremental_sync',
        `${operation.oldRepo}:${oldRecord[operation.key]}`,
        error.message,
        error.stack,
        oldRecord,
        'incremental-sync',
      );
    }
  }

  return { success, failed };
}

// CLI入口
if (require.main === module) {
  const oldDbHost = process.env.OLD_DB_HOST || 'localhost';
  const oldDbPort = parseInt(process.env.OLD_DB_PORT || '5432', 10);
  const oldDbName = process.env.OLD_DB_NAME || 'old_erp';
  const oldDbUser = process.env.OLD_DB_USER || 'postgres';
  const oldDbPassword = process.env.OLD_DB_PASSWORD || 'postgres';

  const startTimeStr = process.env.SYNC_START_TIME || new Date().toISOString();
  const endTimeStr = process.env.SYNC_END_TIME || new Date().toISOString();

  const config: SyncConfig = {
    oldSystemDbConfig: {
      host: oldDbHost,
      port: oldDbPort,
      database: oldDbName,
      username: oldDbUser,
      password: oldDbPassword,
    },
    syncWindow: {
      startTime: new Date(startTimeStr),
      endTime: new Date(endTimeStr),
    },
  };

  const dataSource = new DataSource({
    type: 'postgres',
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '5432', 10),
    username: process.env.DB_USERNAME || 'postgres',
    password: process.env.DB_PASSWORD || 'postgres',
    database: process.env.DB_DATABASE || 'we_erp',
    synchronize: false,
  });

  dataSource.initialize()
    .then((ds) => {
      const framework = new MigrationFramework(
        ds.getRepository('MigrationProgressEntity'),
        ds.getRepository('MigrationErrorEntity'),
        ds.getRepository('MigrationIdMapEntity'),
      );
      return incrementalSync(ds, framework, config);
    })
    .then(() => {
      dataSource.destroy();
      process.exit(0);
    })
    .catch((error) => {
      console.error(error);
      dataSource.destroy().finally(() => process.exit(1));
    });
}