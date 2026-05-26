/**
 * 回滚脚本
 *
 * 切换失败时可快速回退到老系统
 */

import { DataSource } from 'typeorm';
import { MigrationFramework } from '../migration-framework';

export interface RollbackConfig {
  action: 'backup' | 'restore' | 'check';
  backupPath?: string;
  restorePath?: string;
  oldSystemDbConfig?: {
    host: string;
    port: number;
    database: string;
    username: string;
    password: string;
    schema?: string;
  };
}

export async function executeRollback(
  config: RollbackConfig,
  framework?: MigrationFramework,
): Promise<void> {
  const { action, backupPath, restorePath, oldSystemDbConfig } = config;

  console.log(`\n${'='.repeat(60)}`);
  console.log(`系统回滚`);
  console.log(`${'='.repeat(60)}\n`);

  console.log(`操作: ${action === 'backup' ? '备份' : action === 'restore' ? '恢复' : '检查'}数据\n`);

  try {
    switch (action) {
      case 'backup':
        await performBackup(backupPath);
        console.log('\n✅ 备份完成');
        break;

      case 'restore':
        await performRestore(restorePath, oldSystemDbConfig);
        console.log('\n✅ 数据恢复完成');
        break;

      case 'check':
        await checkBackup(backupPath);
        break;

      default:
        throw new Error(`未知操作: ${action}`);
    }

    console.log(`\n✅ 回滚操作成功`);
  } catch (error) {
    console.error(`\n❌ 回滚失败:`, error.message);
    throw error;
  }
}

async function performBackup(backupPath: string): Promise<void> {
  const fs = require('fs');
  const path = require('path');

  const backupDir = path.dirname(backupPath);
  const backupFile = path.basename(backupPath);

  console.log(`备份路径: ${backupPath}`);

  if (!fs.existsSync(backupDir)) {
    fs.mkdirSync(backupDir, { recursive: true });
  }

  // 备份数据库
  console.log('正在备份数据库...');
  const { execSync } = require('child_process');
  const dbPassword = process.env.DB_PASSWORD || 'postgres';

  const dbBackupPath = path.join(backupDir, `database_${Date.now()}.sql`);
  const dbContainerId = process.env.DB_CONTAINER || 'we-erp-db-1';

  execSync(
    `docker exec ${dbBackupContainerId} pg_dump -U postgres -d we_erp > ${dbBackupPath}`,
    (error: Error, stdout, stderr) => {
      if (error) {
        console.error(stderr);
        throw error;
      }
    },
  );

  console.log(`✓ 数据库备份: ${dbBackupPath}`);

  // 备份应用配置
  const configBackupPath = path.join(backupDir, `configs_${Date.now()}.json`);
  const configs = require(path.join(process.cwd(), 'apps/server/src/seeds/config.seeds.ts'));

  fs.writeFileSync(configBackupPath, JSON.stringify(configs, null, 2), 'utf-8');
  console.log(`✓ 配置备份: ${configBackupPath}`);

  // 备份迁移映射
  const fs = require('fs');
  const mapBackupPath = path.join(backupDir, `id-map_${Date.now()}.json`);
  const idMapQuery = 'SELECT * FROM migration_id_map';

  const dataSource = new DataSource({
    type: 'postgres',
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '5432', 10),
    username: process.env.DB_USERNAME || 'postgres',
    password: process.env.DB_PASSWORD || 'postgres',
    database: process.env.DB_DATABASE || 'we_erp',
    synchronize: false,
  });

  await dataSource.initialize();
  const idMaps = await dataSource.query(idMapQuery);
  await dataSource.destroy();

  fs.writeFileSync(mapBackupPath, JSON.stringify(idMaps, null, 2), 'utf-8');
  console.log(`✓ ID映射备份: ${mapBackupPath}`);

  // 生成回滚脚本
  const rollbackScriptPath = path.join(backupDir, 'rollback-restore.sh');
  const rollbackScript = `#!/bin/bash
# 自动生成的回滚恢复脚本
# 生成时间: ${new Date().toISOString()}

set -e

echo "=========================================="
echo "开始回滚到老系统"
echo "=========================================="

echo "停止新系统服务..."
docker compose -f docker/docker-compose.yml down

echo "恢复老系统只读模式禁用..."
node scripts/migration/cutover.ts disable

echo "恢复老系统写权限..."
node scripts/migration/cutover.ts disable

echo "恢复数据库（从备份）..."
docker exec -i ${process.env.DB_CONTAINER_ID} psql -U postgres -d we_erp < ${dbBackupPath}

echo "回滚脚本生成完成"
`;

  fs.writeFileSync(rollbackScriptPath, rollbackScript, { mode: 0o755' });
  console.log(`✓ 回滚脚本: ${rollbackScriptPath}`);

  console.log(`\n✅ 备份完成: ${backupPath}`);
}

async function performRestore(
  restorePath: string,
  oldSystemDbConfig?: RollbackConfig['oldSystemDbConfig'],
): Promise<void> {
  const fs = require('fs');
  const path = require('path');

  console.log(`恢复路径: ${restorePath}`);

  // 检查备份文件
  if (!fs.existsSync(restorePath)) {
    throw new Error(`备份文件不存在: ${restorePath}`);
  }

  // 恢复数据库
  console.log('正在恢复数据库...');
  const { execSync } = require('child_process');
  const dbContainerId = process.env.DB_CONTAINER_ID || 'we-erp-db-1';

  execSync(
    `docker exec -i ${dbContainerId} psql -U postgres -d we_erp < ${restorePath}`,
    (error: Error, stdout, stderr) => {
      if (error) {
        console.error(stderr);
        throw error;
      }
    },
  );

  console.log('✓ 数据库恢复完成');

  // 恢复配置
  const configRestorePath = path.join(path.dirname(restorePath), 'configs_restore.json');
  const fs = require('fs');

  if (fs.existsSync(configRestorePath)) {
    const fs = require('fs');
    const configs = JSON.parse(fs.readFileSync(configRestorePath, 'utf-8'));

    const dataSource = new DataSource({
      type: 'postgres',
      host: process.env.DB_HOST || 'localhost',
      port: parseInt(process.env.DB_PORT || '5432', 10),
      username: process.env.DB_USERNAME || 'postgres',
      password: process.env.DB_PASSWORD || 'postgres',
      database: process.env.DB_DATABASE || 'we_erp',
      synchronize: false,
    });

    await dataSource.initialize();

    const configRepo = dataSource.getRepository('ConfigEntity');
    for (const config of configs) {
      await configRepo.save(configRepo.create(config));
      console.log(`  ✓ 恢复配置: ${config.key}`);
    }

    await dataSource.destroy();
    console.log('✓ 配置恢复完成');
  }

  // 恢复ID映射（如果存在）
  const mapRestorePath = path.join(path.dirname(restorePath), 'id-map_restore.json');
  if (fs.existsSync(mapRestorePath)) {
    const fs = require('fs');
    const idMaps = JSON.parse(fs.readFileSync(mapRestorePath, 'utf-8'));

    const dataSource = new DataSource({
      type: 'postgres',
      host: process.env.DB_HOST || 'localhost',
      port: parseInt(process.env.DB_PORT || '5432', 10),
      username: process.env.DB_USERNAME || 'postgres',
      password: process.env.DB_PASSWORD || 'postgres',
      database: process.env.DB_DATABASE || 'we_erp',
      synchronize: false,
    });

    await dataSource.initialize();
    const idMapRepo = dataSource.getRepository('MigrationIdMapEntity');

    for (const map of idMaps) {
      await idMapRepo.save(idMapRepo.create(map));
      console.log(`  ✓ 恢复ID映射: ${map.oldId} → ${map.newId}`);
    }

    await dataSource.destroy();
    console.log('✓ ID映射恢复完成');
  }

  console.log(`\n✅ 恢复完成: ${restorePath}`);
}

async function checkBackup(backupPath: string): Promise<void> {
  const fs = require('fs');
  const path = require('path');

  if (!fs.existsSync(backupPath)) {
    throw new Error(`备份文件不存在: ${backupPath}`);
  }

  const stats = fs.statSync(backupPath);
  const ageHours = (Date.now() - stats.mtimeMs) / (1000 * 60 * 60);
  const sizeMB = stats.size / (1024 * 1024);

  console.log(`备份文件: ${path.basename(backupPath)}`);
  console.log(`  大小: ${sizeMB.toFixed(2)}MB`);
  console.log(`  创建时间: ${new Date(stats.mtimeMs).toISOString()}`);
  console.log(`  年龄: ${ageHours.toFixed(1)} 小时`);

  if (ageHours > 24) {
    console.warn(`⚠️ 备份文件超过24小时，可能已过期`);
  }

  console.log('✓ 备份文件有效');
}

// CLI入口
if (require.main === module) {
  const backupPath = process.env.BACKUP_PATH || `./backups/backup_${Date.now()}`;
  const restorePath = process.env.RESTORE_PATH;
  const oldDbHost = process.env.OLD_DB_HOST || 'localhost';
  const oldDbPort = parseInt(process.env.OLD_DB_PORT || '5432', 10);
  const oldDbName = process.env.OLD_DB_NAME || 'old_erp';
  const oldDbUser = process.env.OLD_DB_USER || 'postgres';
  const oldDbPassword = process.env.OLD_DB_PASSWORD || 'postgres';

  const config: RollbackConfig = {
    action: process.argv[2] as 'backup' | 'restore' | 'check',
    backupPath,
    restorePath,
    oldSystemDbConfig: {
      host: oldDbHost,
      port: oldDbPort,
      database: oldDbName,
      username: oldDbUser,
      password: oldDbPassword,
    },
  };

  executeRollback(config)
    .then(() => process.exit(0))
    .catch((error) => {
      console.error(error);
      process.exit(1);
    });
}