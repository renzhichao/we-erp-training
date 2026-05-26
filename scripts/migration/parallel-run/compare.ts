/**
 * 数据对比工具
 *
 * 每日对比新老系统关键数据
 */

import { DataSource } from 'typeorm';
import { MigrationFramework } from '../migration-framework';

export interface CompareConfig {
  oldSystemDbConfig: {
    host: string;
    port: number;
    database: string;
    username: string;
    password: string;
    schema?: string;
  };
  newSystemDbConfig: {
    host: string;
    port: number;
    database: string;
    username: string;
    password: string;
    schema?: string;
  };
}

interface CompareResult {
  table: string;
  oldCount: number;
  newCount: number;
  diff: number;
  diffPercent: string;
  pass: boolean;
}

export async function compareData(
  dataSource: DataSource,
  framework: MigrationFramework,
  config: CompareConfig,
): Promise<{
  summary: {
    totalTables: number;
    passedTables: number;
    failedTables: number;
  };
  details: CompareResult[];
}> {
  const { oldSystemDbConfig, newSystemDbConfig } = config;

  console.log(`\n${'='.repeat(60)}`);
  console.log(`数据对比`);
  console.log(`${'='.repeat(60)}\n`);

  console.log(`老系统: ${oldSystemDbConfig.host}:${oldSystemDbConfig.port}/${oldSystemDbConfig.database}`);
  console.log(`新系统: ${newSystemDbConfig.host}:${newSystemDbConfig.port}/${newSystemDbConfig.database}`);
  console.log();

  const oldDataSource = new DataSource({
    type: 'postgres',
    host: oldSystemDbConfig.host,
    port: oldSystemDbConfig.port,
    username: oldSystemDbConfig.username,
    password: oldSystemDbConfig.password,
    database: oldSystemDbConfig.database,
    schema: oldSystemDbConfig.schema || 'public',
    synchronize: false,
  });

  const newDataSource = new DataSource({
    type: 'postgres',
    host: newSystemDbConfig.host,
    port: newSystemDbConfig.port,
    username: newSystemDbConfig.username,
    password: newSystemDbConfig.password,
    database: newSystemDbConfig.database,
    schema: newSystemDbConfig.schema || 'public',
    synchronize: false,
  });

  await Promise.all([oldDataSource.initialize(), newDataSource.initialize()]);
  console.log('✓ 已连接到新老系统数据库\n');

  const tableComparisons = [
    { name: 'organizations', oldSchema: 'public', oldTable: 'organizations', newSchema: 'public', newTable: 'organizations' },
    { name: 'roles', oldSchema: 'public', oldTable: 'roles', newSchema: 'public', newTable: 'roles' },
    { name: 'users', oldSchema: 'public', oldTable: 'users', newSchema: 'public', newTable: 'users' },
    { name: 'categories', oldSchema: 'public', oldTable: 'categories', newSchema: 'public', newTable: 'categories' },
    { name: 'styles', oldSchema: 'public', oldTable: 'styles', newSchema: 'public', newTable: 'styles' },
    { name: 'vendors', oldSchema: 'public', oldTable: 'vendors', newSchema: 'public', newTable: 'vendors' },
    { name: 'materials', oldSchema: 'public', oldTable: 'materials', newSchema: 'public', newTable: 'materials' },
    { name: 'purchase_orders', oldSchema: 'public', oldTable: 'purchase_orders', newSchema: 'public', newTable: 'purchase_orders' },
    { name: 'inbound_orders', oldSchema: 'public', oldTable: 'inbound_orders', newSchema: 'public', newTable: 'inbound_orders' },
    { name: 'sales', oldSchema: 'public', oldTable: 'sales', newSchema: 'public', newTable: 'sales' },
  ];

  const details: CompareResult[] = [];
  let passedTables = 0;
  let failedTables = 0;

  for (const comparison of tableComparisons) {
    try {
      const oldCount = await getTableCount(oldDataSource, comparison.oldSchema, comparison.oldTable);
      const newCount = await getTableCount(newDataSource, comparison.newSchema, comparison.newTable);

      const diff = Math.abs(oldCount - newCount);
      const diffPercent = oldCount > 0 ? ((diff / oldCount) * 100).toFixed(2) : '0.00';
      const pass = diff === 0;

      const result: CompareResult = {
        table: comparison.name,
        oldCount,
        newCount,
        diff,
        diffPercent,
        pass,
      };

      details.push(result);

      const icon = pass ? '✅' : '❌';
      console.log(`${icon} ${comparison.name.padEnd(25)}: ${oldCount} vs ${newCount} (diff: ${diff}, ${diffPercent}%)`);

      if (pass) {
        passedTables++;
      } else {
        failedTables++;
        await framework.logError(
          'data_compare',
          comparison.name,
          `数据不一致: ${oldCount} vs ${newCount}`,
          null,
          { oldCount, newCount, diff, diffPercent },
          'data_compare',
        );
      }
    } catch (error) {
      failedTables++;
      console.error(`✗ ${comparison.name}: ${error.message}`);
      details.push({
        table: comparison.name,
        oldCount: 0,
        newCount: 0,
        diff: 0,
        diffPercent: '0.00',
        pass: false,
      });
      await framework.logError(
        'data_compare',
        comparison.name,
        error.message,
        error.stack,
        { table: comparison.name },
        'data_compare',
      );
    }
  }

  await Promise.all([oldDataSource.destroy(), newDataSource.destroy()]);

  console.log(`\n✅ 数据对比完成: ${passedTables}/${tableComparisons.length} 表通过`);

  // 生成对比报告
  await generateComparisonReport(details, './data-comparison-report');

  return {
    summary: {
      totalTables: tableComparisons.length,
      passedTables,
      failedTables,
    },
    details,
  };
}

async function getTableCount(
  dataSource: DataSource,
  schema: string,
  tableName: string,
): Promise<number> {
  const result = await dataSource.query(`
    SELECT COUNT(*) as count
    FROM "${schema}"."${tableName}"
    WHERE deleted_at IS NULL
  `);

  return parseInt(result[0]?.count || '0', 10);
}

async function generateComparisonReport(
  details: CompareResult[],
  outputPath: string = './data-comparison-report.md',
): Promise<void> {
  let md = `# 数据对比报告\n\n`;
  md += `**生成时间**: ${new Date().toISOString()}\n\n`;

  const total = details.length;
  const passed = details.filter(d => d.passed).length;
  const failed = details.filter(d => !d.passed).length;
  const passRate = ((passed / total) * 100).toFixed(2);

  md += `## 执行摘要\n\n`;
  md += `- **总表数**: ${total}\n`;
  md += `- **通过**: ${passed}\n`;
  md += `- **失败**: ${failed}\n`;
  md += `- **通过率**: ${passRate}%\n\n`;

  if (failed > 0) {
    md += `⚠️ 有 ${failed} 个表数据不一致，详见下方详情\n\n`;
  }

  md += `## 详细对比\n\n`;
  md += `| 表名 | 老系统数量 | 新系统数量 | 差异 | 差异% | 状态 |\n`;
  md += `|------|------------|------------|------|-------|------|\n`;

  for (const detail of details) {
    const status = detail.passed ? '✅' : '❌';
    md += `| ${detail.table.padEnd(25)} | ${detail.oldCount} | ${detail.newCount} | ${detail.diff} | ${detail.diffPercent}% | ${status} |\n`;
  }

  const mdPath = `${outputPath}`;
  require('fs').writeFileSync(mdPath, md, 'utf-8');
  console.log(`✓ 对比报告已保存: ${mdPath}`);
}

// CLI入口
if (require.main === module) {
  const oldDbHost = process.env.OLD_DB_HOST || 'localhost';
  const oldDbPort = parseInt(process.env.OLD_DB_PORT || '5432', 10);
  const oldDbName = process.env.OLD_DB_NAME || 'old_erp';
  const oldDbUser = process.env.OLD_DB_USER || 'postgres';
  const oldDbPassword = process.env.OLD_DB_PASSWORD || 'postgres';

  const newDbHost = process.env.DB_HOST || 'localhost';
  const newDbPort = parseInt(process.env.DB_PORT || '5432', 10);
  const newDbName = process.env.DB_DATABASE || 'we_erp';
  const newDbUser = process.env.DB_USERNAME || 'postgres';
  const newDbPassword = process.env.DB_PASSWORD || 'postgres';

  const config: CompareConfig = {
    oldSystemDbConfig: {
      host: oldDbHost,
      port: oldDbPort,
      database: oldDbName,
      username: oldDbUser,
      password: oldDbPassword,
    },
    newSystemDbConfig: {
      host: newDbHost,
      port: newDbPort,
      database: newDbName,
      username: newDbUser,
      password: newDbPassword,
    },
  };

  const dataSource = new DataSource({
    type: 'postgres',
    host: newDbHost,
    port: newDbPort,
    username: newDbUser,
    password: newDbPassword,
    database: newDbName,
    synchronize: false,
  });

  dataSource.initialize()
    .then((ds) => {
      const framework = new MigrationFramework(
        ds.getRepository('MigrationProgressEntity'),
        ds.getRepository('MigrationErrorEntity'),
        ds.getRepository('MigrationIdMapEntity'),
      );
      return compareData(ds, framework, config);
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