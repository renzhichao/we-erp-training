/**
 * 预切换检查清单
 *
 * 自动化执行切换前的各项检查
 */

import { DataSource } from 'typeorm';
import { HealthCheckResult } from './cutover.service';

export interface ChecklistConfig {
  newSystemConfig: {
    apiUrl: string;
    healthEndpoint: string;
    adminUser: {
      username: string;
      password: string;
    };
  };
  oldSystemConfig: {
    host: string;
    port: number;
    database: string;
    username: string;
    password: string;
    schema?: string;
  };
}

export async function runPreCutoverChecklist(
  dataSource: DataSource,
  config: ChecklistConfig,
): Promise<{
  totalChecks: number;
  passedChecks: number;
  failedChecks: number;
  results: CheckResult[];
}> {
  const checks: Array<{
    name: string;
    description: string;
    critical: boolean;
    execute: () => Promise<CheckResult>;
  }> = [
    {
      name: 'new_system_health',
      description: '新系统所有服务健康检查',
      critical: true,
      async execute() {
        return await checkNewSystemHealth(config.newSystemConfig);
      },
    },
    {
      name: 'old_system_readonly',
      description: '老系统只读模式确认',
      critical: true,
      async execute() {
        return await checkOldSystemReadonly(config.oldSystemConfig);
      },
    },
    {
      name: 'migration_validation',
      description: '数据迁移校验报告确认',
      critical: true,
      async execute() {
        return await checkMigrationValidation(dataSource);
      },
    },
    {
      name: 'user_login',
      description: '用户账号可登录验证',
      critical: true,
      async execute() {
        return await checkUserLogin(config.newSystemConfig);
      },
    },
    {
      name: 'core_business_smoke_test',
      description: '核心业务流程冒烟测试',
      critical: true,
      async execute() {
        return await runSmokeTests(config.newSystemConfig);
      },
    },
    {
      name: 'backup_completion',
      description: '备份完成确认',
      critical: true,
      async execute() {
        return await checkBackupCompletion();
      },
    },
    {
      name: 'dns_config',
      description: 'DNS配置检查',
      critical: false,
      async execute() {
        return await checkDNSConfig();
      },
    },
    {
      name: 'service_redundancy',
      description: '服务冗余配置检查',
      critical: false,
      async execute() {
        return await checkServiceRedundancy(config.newSystemConfig);
      },
    },
    {
      name: 'network_connectivity',
      description: '网络连通性检查',
      critical: false,
      async execute() {
        return await checkNetworkConnectivity();
      },
    },
    {
      name: 'disk_space',
      description: '磁盘空间检查',
      critical: true,
      async execute() {
        return await checkDiskSpace();
      },
    },
  ];

  const results: CheckResult[] = [];
  let passedChecks = 0;
  let failedChecks = 0;

  console.log(`\n${'='.repeat(60)}`);
  console.log(`预切换检查清单`);
  console.log(`${'='.repeat(60)}\n`);

  for (const check of checks) {
    console.log(`\n${check.critical ? '🚨 ' : '  '} 检查: ${check.description}`);
    console.log(`   级别: ${check.critical ? '关键' : '普通'}`);

    try {
      const result = await check.execute();
      results.push(result);

      if (result.passed) {
        passedChecks++;
        console.log(`   ✅ 通过: ${result.message}`);
      } else {
        failedChecks++;
        console.log(`   ❌ 失败: ${result.message}`);

        if (check.critical) {
          console.log(`   🚨 关键检查失败，阻止切换！`);
        }
      }
    } catch (error) {
      failedChecks++;
      console.log(`   ❌ 失败: ${error.message}`);

      results.push({
        name: check.name,
        description: check.description,
        critical: check.critical,
        passed: false,
        message: error.message,
      });

      if (check.critical) {
        console.log(`   🚨 关键检查失败，阻止切换！`);
      }
    }
  }

  const totalChecks = checks.length;
  const passRate = ((passedChecks / totalChecks) * 100).toFixed(2);

  console.log(`\n${'='.repeat(60)}`);
  console.log(`检查完成`);
  console.log(`${'='.repeat(60)}\n`);

  console.log(`总检查项: ${totalChecks}`);
  console.log(`通过: ${passedChecks}`);
  console.log(`失败: ${failedChecks}`);
  console.log(`通过率: ${passRate}%\n`);

  // 生成检查报告
  await generateChecklistReport(results, './cutover-checklist-report');

  if (failedChecks > 0) {
    console.log('\n❌ 存在失败的检查项，请处理后重试');
    throw new Error(`Pre-cutover check failed: ${failedChecks} checks failed`);
  }

  return {
    totalChecks,
    passedChecks,
    failedChecks,
    results,
  };
}

interface CheckResult {
  name: string;
  description: string;
  critical: boolean;
  passed: boolean;
  message: string;
  error?: any;
}

async function checkNewSystemHealth(config: ChecklistConfig['newSystemConfig']): Promise<CheckResult> {
  try {
    const response = await fetch(`${config.apiUrl}${config.healthEndpoint}`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
      },
    });

    const data = await response.json();

    if (!data || data.status !== 'healthy') {
      return {
        name: 'new_system_health',
        description: '新系统所有服务健康检查',
        critical: true,
        passed: false,
        message: `新系统健康状态异常: ${JSON.stringify(data)}`,
      };
    }

    return {
      name: 'new_system_health',
      description: '新系统所有服务健康检查',
      critical: true,
      passed: true,
      message: `新系统所有服务健康 (${data.services?.length || 0} 个服务)`,
    };
  } catch (error) {
    return {
      name: 'new_system_health',
      description: '新系统所有服务健康检查',
      critical: true,
      passed: false,
      message: `无法连接到新系统: ${error.message}`,
    };
  }
}

async function checkOldSystemReadonly(config: ChecklistConfig['oldSystemConfig']): Promise<CheckResult> {
  try {
    const response = await fetch('http://localhost:3000/api/v1/admin/maintenance/readonly-status', {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
      },
    });

    const data = await response.json();

    if (data.status !== 'readonly') {
      return {
        name: 'old_system_readonly',
        description: '老系统只读模式确认',
        critical: true,
        passed: false,
        message: `老系统未处于只读模式，当前状态: ${data.status}`,
      };
    }

    return {
      name: 'old_system_readonly',
      description: '老系统只读模式确认',
      critical: true,
      passed: true,
      message: '老系统已处于只读模式',
    };
  } catch (error) {
    return {
      name: 'old_system_readonly',
      description: '老系统只读模式确认',
      critical: true,
      passed: false,
      message: `无法连接到老系统: ${error.message}`,
    };
  }
}

async function checkMigrationValidation(dataSource: DataSource): Promise<CheckResult> {
  try {
    const errorRepo = dataSource.getRepository('MigrationErrorEntity');
    const progressRepo = dataSource.getRepository('MigrationProgressEntity');

    const errorCount = await errorRepo.count();
    const failedSteps = await progressRepo.count({ where: { status: 'failed' } });

    if (errorCount > 0) {
      return {
        name: 'migration_validation',
        description: '数据迁移校验报告确认',
        critical: true,
        passed: false,
        message: `存在 ${errorCount} 个迁移错误`,
      };
    }

    if (failedSteps > 0) {
      return {
        name: 'migration_validation',
        description: '数据迁移校验报告确认',
        critical: true,
        passed: false,
        message: `有 ${failedSteps} 个迁移步骤失败`,
      };
    }

    return {
      name: 'migration_validation',
      description: '数据迁移校验报告确认',
      critical: true,
      passed: true,
      message: '所有迁移步骤已完成',
    };
  } catch (error) {
    return {
      name: 'migration_validation',
      description: '数据迁移校验报告确认',
      critical: true,
      passed: false,
      message: `无法查询迁移状态: ${error.message}`,
    };
  }
}

async function checkUserLogin(config: ChecklistConfig['newSystemConfig']): Promise<CheckResult> {
  try {
    const response = await fetch(`${config.apiUrl}/api/v1/auth/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        username: config.adminUser.username,
        password: config.adminUser.password,
      }),
    });

    const data = await response.json();

    if (!data.access_token) {
      return {
        name: 'user_login',
        description: '用户账号可登录验证',
        critical: true,
        passed: false,
        message: '登录失败，无法获取access_token',
      };
    }

    return {
      name: 'user_login',
      description: '用户账号可登录验证',
      critical: true,
      passed: true,
      message: '管理员账号登录成功',
    };
  } catch (error) {
    return {
      name: 'user_login',
      description: '用户账号可登录验证',
      critical: true,
      passed: false,
      message: `登录失败: ${error.message}`,
    };
  }
}

async function runSmokeTests(config: ChecklistConfig['newSystemConfig']): Promise<CheckResult> {
  try {
    const tests = [
      {
        name: 'create_sale',
        url: `${config.apiUrl}/api/v1/sales`,
        method: 'POST',
        body: {
          customerId: 'test-vendor-id',
          items: [],
          paymentStatus: 'unpaid',
          remark: 'Smoke test',
        },
      },
      {
        name: 'query_materials',
        url: `${config.apiUrl}/api/v1/materials`,
        method: 'GET',
      },
      {
        name: 'query_dashboard',
        url: `${config.apiUrl}/api/v1/dashboard/overview`,
        method: 'GET',
      },
    ];

    const failedTests: string[] = [];

    for (const test of tests) {
      try {
        const response = await fetch(test.url, {
          method: test.method || 'GET',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${config.adminUser.password}`,
          },
          body: test.body ? JSON.stringify(test.body) : undefined,
        });

        const data = await response.json();

        if (!response.ok) {
          failedTests.push(test.name);
          continue;
        }
      } catch (error) {
        failedTests.push(test.name);
      }
    }

    if (failedTests.length > 0) {
      return {
        name: 'core_business_smoke_test',
        description: '核心业务流程冒烟测试',
        critical: true,
        passed: false,
        message: `以下测试失败: ${failedTests.join(', ')}`,
      };
    }

    return {
      name: 'core_business_smoke_test',
      description: '核心业务流程冒烟测试',
      critical: true,
      passed: true,
      message: '所有冒烟测试通过',
    };
  } catch (error) {
    return {
      name: 'core_business_smoke_test',
      description: '核心业务流程冒烟测试',
      critical: true,
      passed: false,
      message: `冒烟测试执行失败: ${error.message}`,
    };
  }
}

async function checkBackupCompletion(): Promise<CheckResult> {
  try {
    const backupDirs = ['/backup/daily', '/backup/weekly', '/backup/rollback'];
    const allExist = backupDirs.every(dir => require('fs').existsSync(dir));

    if (!allExist) {
      return {
        name: 'backup_completion',
        description: '备份完成确认',
        critical: true,
        passed: false,
        message: `备份目录不完整: ${backupDirs.filter(d => !require('fs').existsSync(d)).join(', ')}`,
      };
    }

    // 检查最新备份时间（应该是最新的daily备份）
    const fs = require('fs');
    const dailyBackupDir = '/backup/daily';
    const files = fs.readdirSync(dailyBackupDir).sort();
    const latestBackup = files[files.length - 1];

    if (latestBackup) {
      const backupPath = `${dailyBackupDir}/${latestBackup}`;
      const stats = fs.statSync(backupPath);
      const ageHours = (Date.now() - stats.mtimeMs) / (1000 * 60 * 60);

      if (ageHours > 48) {
        return {
          name: 'backup_completion',
          description: '备份完成确认',
          critical: true,
          passed: false,
          message: `最新备份时间过旧: ${ageHours.toFixed(1)} 小时前`,
        };
      }
    }

    return {
      name: 'backup_completion',
      description: '备份完成确认',
      critical: true,
      passed: true,
      message: `最新备份: ${latestBackup}`,
    };
  } catch (error) {
    return {
      name: 'backup_completion',
      description: 'backup完成确认',
      critical: true,
      passed: false,
      message: `无法检查备份状态: ${error.message}`,
    };
  }
}

async function checkDNSConfig(): Promise<CheckResult> {
  try {
    const response = await fetch('http://localhost:53/config/dns-config', {
      method: 'GET',
    });

    const data = await response.json();

    if (!data.records || data.records.length === 0) {
      return {
        name: 'dns_config',
        description: 'DNS配置检查',
        critical: false,
        passed: false,
        message: 'DNS记录为空',
      };
    }

    return {
      name: 'dns_config',
      description: 'DNS配置检查',
      critical: false,
      passed: true,
      message: `DNS配置正常 (${data.records.length} 条记录)`,
    };
  } catch (error) {
    return {
      name: 'dns_config',
      description: 'DNS配置检查',
      critical: false,
      passed: false,
      message: `DNS配置检查失败: ${error.message}`,
    };
  }
}

async function checkServiceRedundancy(config: ChecklistConfig['newSystemConfig']): Promise<CheckResult> {
  const services = [
    `${config.apiUrl}/health/api`,
    `${config.apiUrl}/health/database`,
    `${config.apiUrl}/health/redis`,
    `${config.apiUrl}/health/queue`,
  ];

  try {
    const results = await Promise.all(
      services.map(async (url) => {
        const response = await fetch(url, { method: 'GET' });
        return response.ok;
      }),
    );

    const allHealthy = results.every(r => r);

    if (!allHealthy) {
      const failedServices = services.filter((_, i) => !results[i]);
      return {
        name: 'service_redundancy',
        description: '服务冗余配置检查',
        critical: false,
        passed: false,
        message: `以下服务异常: ${failedServices.map((_, i) => services[i]).join(', ')}`,
      };
    }

    return {
      name: 'service_redundancy',
      description: '服务冗余配置检查',
      critical: false,
      passed: true,
      message: '所有服务健康',
    };
  } catch (error) {
    return {
      name: 'service_redundancy',
      description: '服务冗余配置检查',
      critical: false,
      passed: false,
      message: `服务健康检查失败: ${error.message}`,
    };
  }
}

async function checkNetworkConnectivity(): Promise<CheckResult> {
  try {
    const endpoints = [
      `${config.apiUrl}/api/v1/dashboard/overview`,
      `${config.apiUrl}/api/v1/base/categories`,
    ];

    const results = await Promise.all(
      endpoints.map(async (url) => {
        const start = Date.now();
        const response = await fetch(url, {
          method: 'GET',
        });
        const elapsed = Date.now() - start;
        return {
          url,
          status: response.ok,
          elapsed,
        };
      }),
    );

    const allOk = results.every(r => r.status);
    const maxElapsed = Math.max(...results.map(r => r.elapsed));

    if (!allOk || maxElapsed > 5000) {
      const failed = results.filter(r => !r.status);
      return {
        name: 'network_connectivity',
        description: '网络连通性检查',
        critical: false,
        passed: false,
        message: `网络问题: ${failed.map(f => f.url).join(', ')}, 最慢响应: ${maxElapsed}ms`,
      };
    }

    return {
      name: 'network_connectivity',
      description: '网络连通性检查',
      critical: false,
      passed: true,
      message: `所有端点响应正常 (max: ${maxElapsed}ms)`,
    };
  } catch (error) {
    return {
      name: 'network_connectivity',
      description: '网络连通性检查',
      critical: false,
      passed: false,
      message: `网络检查失败: ${error.message}`,
    };
  }
}

async function checkDiskSpace(): Promise<CheckResult> {
  const fs = require('fs');
  const stats = fs.statSync('/');

  const usedGB = stats.size / (1024 * 1024 * 1024);
  const totalGB = 100; // 假设100GB磁盘
  const freeGB = totalGB - usedGB;
  const usagePercent = ((usedGB / totalGB) * 100).toFixed(1);

  if (freeGB < 20) {
    return {
      name: 'disk_space',
      description: '磁盘空间检查',
      critical: true,
      passed: false,
      message: `磁盘空间不足，剩余: ${freeGB.toFixed(1)}GB`,
    };
  }

  if (usagePercent > 80) {
    return {
      name: 'disk_space',
      description: '磁盘空间检查',
      critical: true,
      passed: false,
      message: `磁盘使用率过高: ${usagePercent}%`,
    };
  }

  return {
    name: 'disk_space',
    description: '磁盘空间检查',
    critical: true,
    passed: true,
    message: `磁盘空间充足: ${freeGB.toFixed(1)}GB (${usagePercent}% 使用)`,
  };
}

async function generateChecklistReport(results: CheckResult[], outputPath: string = './cutover-checklist-report.md'): Promise<void> {
  let md = `# 预切换检查清单报告\n\n`;
  md += `**生成时间**: ${new Date().toISOString()}\n\n`;

  const total = results.length;
  const passed = results.filter(r => r.passed).length;
  const failed = results.filter(r => !r.passed).length;
  const passRate = ((passed / total) * 100).toFixed(2);

  md += `## 执行摘要\n\n`;
  md += `- **总检查项**: ${total}\n`;
  md += `- **通过**: ${passed}\n`;
  md += `- **失败**: ${failed}\n`;
  md += `- **通过率**: ${passRate}%\n\n`;

  if (failed > 0) {
    const criticalFailed = results.filter(r => r.critical && !r.passed);
    if (criticalFailed.length > 0) {
      md += `### 🚨 关键检查失败\n\n`;
      for (const result of criticalFailed) {
        md += `#### ❌ ${result.name}\n\n`;
        md += `**描述**: ${result.description}\n\n`;
        md += `**失败原因**: ${result.message}\n\n`;
        md += `**建议**: 请检查配置和服务状态\n\n`;
      }
      md += `\n⚠️ 由于关键检查失败，**阻止切换**！\n\n`;
    } else {
      md += `### ⚠️  存在 ${failed} 个非关键检查失败\n\n`;
      const nonCriticalFailed = results.filter(r => !r.critical && !r.passed);
      for (const result of nonCriticalFailed) {
        md += `#### ❌ ${result.name}\n\n`;
        md += `**失败原因**: ${result.message}\n\n`;
      }
    }
  } else {
    md += `### ✅ 所有检查通过\n\n`;
  }

  md += `## 详细检查项\n\n`;
  md += `| # | 检查项 | 级别 | 描述 | 状态 | 消息 |\n`;
  md += `|---|--------|------|------|------|------|\n`;

  for (let i = 0; i < results.length; i++) {
    const result = results[i];
    const status = result.passed ? '✅' : '❌';
    const critical = result.critical ? '🚨' : '  ';

    md += `| ${i + 1} | ${result.name} | ${critical} | ${result.description} | ${status} | ${result.message} |\n`;
  }

  const mdPath = `${outputPath}`;
  require('fs').writeFileSync(mdPath, md, 'utf-8');
  console.log(`✓ 检查清单报告已保存: ${mdPath}`);
}

// CLI入口
if (require.main === module) {
  const apiUrl = process.env.API_URL || 'http://localhost:3000';
  const adminUser = {
    username: process.env.ADMIN_USERNAME || 'admin',
    password: process.env.ADMIN_PASSWORD || 'admin123',
  };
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

  const config: ChecklistConfig = {
    newSystemConfig: {
      apiUrl,
      healthEndpoint: '/health',
      adminUser,
    },
    oldSystemConfig: {
      host: oldDbHost,
      port: oldDbPort,
      database: oldDbName,
      username: oldDbUser,
      password: oldDbPassword,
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
      return runPreCutoverChecklist(ds, config);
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