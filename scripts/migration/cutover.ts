/**
 * 老系统只读模式切换脚本
 *
 * 用于在迁移窗口期间将老系统设置为只读模式
 * 防止业务人员在切换窗口期间修改老系统数据
 */

import { DataSource } from 'typeorm';

interface ReadonlyModeConfig {
  oldSystemDbConfig: {
    host: string;
    port: number;
    database: string;
    username: string;
    password: string;
    schema?: string;
  };
  action: 'enable' | 'disable' | 'check';
}

export async function setReadonlyMode(config: ReadonlyModeConfig): Promise<void> {
  const { oldSystemDbConfig, action, check } = config;

  console.log(`\n${'='.repeat(60)}`);
  console.log(`老系统只读模式切换`);
  console.log(`${'='.repeat(60)}\n`);

  console.log(`操作: ${action === 'enable' ? '启用' : action === 'disable' ? '禁用' : '检查'}只读模式`);
  console.log(`数据库: ${oldSystemDbConfig.host}:${oldSystemConfig.port}/${oldSystemDbConfig.database}`);
  console.log();

  try {
    const dataSource = new DataSource({
      type: 'postgres',
      host: oldSystemDbConfig.host,
      port: oldSystemConfig.port,
      username: oldSystemConfig.username,
      password: oldSystemConfig.password,
      database: oldSystemConfig.database,
      schema: oldSystemConfig.schema || 'public',
      synchronize: false,
    });

    await dataSource.initialize();
    console.log('✓ 已连接到老系统数据库\n');

    if (action === 'check') {
      const status = await checkReadonlyStatus(dataSource);
      console.log(`\n当前状态: ${status}`);
    } else if (action === 'enable') {
      await enableReadonlyMode(dataSource);
      console.log('\n✅ 老系统已切换为只读模式');
    } else if (action === 'disable') {
      await disableReadonlyMode(dataSource);
      console.log('\n✅ 老系统只读模式已禁用');
    }

    await dataSource.destroy();
  } catch (error) {
    console.error('\n❌ 只读模式切换失败:', error.message);
    throw error;
  }
}

async function checkReadonlyStatus(dataSource: DataSource): Promise<string> {
  try {
    const result = await dataSource.query(`
      SELECT setting
      FROM pg_settings
      WHERE name = 'default_transaction_read_only'
    `);

    if (!result || result.length === 0) {
      return '未设置只读模式';
    }

    const setting = result[0]?.setting;
    return setting === 'on' ? '已启用' : '未启用';
  } catch (error) {
    return '检查失败: ' + error.message;
  }
}

async function enableReadonlyMode(dataSource: DataSource): Promise<void> {
  // 1. 禁止所有写操作
  await dataSource.query(`ALTER DATABASE ${dataSource.options.database} SET default_transaction_read_only = on`);
  await dataSource.query(`ALTER DATABASE ${dataSource.options.database} SET default_transaction_read_only = 'on'`);

  console.log('  ✓ 禁用数据库写操作');

  // 2. 设置默认只读用户（推荐）
  await dataSource.query(`
    CREATE OR REPLACE FUNCTION readonly_user() RETURNS event_trigger
    LANGUAGE plpgsql
    AS $$
    BEGIN
      RAISE EXCEPTION '数据库处于只读模式，不允许写操作' USING ERRCODE;
    END;
    $$;
  `);

  await dataSource.query(`
    CREATE OR REPLACE TRIGGER prevent_writes
    BEFORE INSERT OR UPDATE OR DELETE ON ALL TABLES
    FOR EACH STATEMENT EXECUTE FUNCTION readonly_user();
  `);

  console.log('  ✓ 创建写操作阻止触发器');

  // 3. 断开所有活跃连接（可选，配合应用层只读）
  console.log('  ℹ️  建议同时重启应用服务以生效连接限制');
}

async function disableReadonlyMode(dataSource: DataSource): Promise<void> {
  // 1. 允许写操作
  await dataSource.query(`ALTER DATABASE ${dataSource.options.database} SET default_transaction_read_only = off`);

  console.log('  ✓ 恢复数据库写操作');

  // 2. 移除写操作阻止触发器
  await dataSource.query(`
    DROP TRIGGER IF EXISTS prevent_writes;
  `);

  console.log('  ✓ 移除写操作阻止触发器');

  // 3. 删除函数
  await dataSource.query(`
    DROP FUNCTION IF EXISTS readonly_user();
  `);

  console.log('  ✓ 删除阻止函数');
}

// CLI入口
if (require.main === module) {
  const args = process.argv.slice(2);
  const action = args[0] || 'check';
  const host = process.env.OLD_DB_HOST || 'localhost';
  const port = parseInt(process.env.OLD_DB_PORT || '5432', 10);
  const database = process.env.OLD_DB_NAME || 'old_erp';
  const username = process.env.OLD_DB_USER || 'postgres';
  const password = process.env.OLD_DB_PASSWORD || 'postgres';

  const config: ReadonlyModeConfig = {
    oldSystemDbConfig: { host, port, database, username, password },
    action: action as any,
  };

  setReadonlyMode(config)
    .then(() => process.exit(0))
    .catch((error) => {
      console.error(error);
      process.exit(1);
    });
}