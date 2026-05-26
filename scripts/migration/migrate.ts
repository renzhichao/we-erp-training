import { DataSource } from 'typeorm';
import { MigrationFramework } from './migration-framework';
import { migrateBaseData } from './steps/01-base';
import { migrateInventory } from './steps/02-inventory';
import { migrateOrders } from './steps/03-orders';
import { runStructuralValidation } from './validators/structural.validator';
import { runBusinessValidation } from './validators/business.validator';
import { generateValidationReport } from './report/report-generator';
import { runPreCutoverChecklist } from './checklist/pre-cutover';

interface MigrationOptions {
  step?: string;
  full?: boolean;
  resume?: boolean;
}

export async function runMigration(
  dataSource: DataSource,
  options: MigrationOptions = {},
): Promise<void> {
  console.log('🚀 Starting data migration...\n');

  const framework = new MigrationFramework(
    dataSource.getRepository('MigrationProgressEntity'),
    dataSource.getRepository('MigrationErrorEntity'),
    dataSource.getRepository('MigrationIdMapEntity'),
  );

  // Create all step records
  const steps = [
    '01-base',
    '02-inventory',
    '03-orders',
    '04-validate',
  ];

  for (const step of steps) {
    await framework.createStep(step);
  }

  try {
    if (options.step) {
      console.log(`Running specific step: ${options.step}`);
      await executeStep(dataSource, framework, options.step);
    } else if (options.full) {
      console.log('Running full migration...\n');
      for (const step of steps) {
        const progress = await framework.getProgress(step);

        if (!progress || progress.status === 'pending' || (options.resume && progress.status === 'failed')) {
          await executeStep(dataSource, framework, step);
        } else if (progress.status === 'completed') {
          console.log(`⏭ Skipping completed step: ${step}`);
        }
      }
    } else {
      console.log('No migration option specified. Use --step, --full, or --resume');
      return;
    }

    // Print summary
    await printSummary(framework);
  } catch (error) {
    console.error('\n❌ Migration failed:', error.message);
    console.error(error.stack);

    await framework.logError('migration', null, error.message, error.stack, { options }, 'main');

    throw error;
  }
}

async function executeStep(
  dataSource: DataSource,
  framework: MigrationFramework,
  stepName: string,
): Promise<void> {
  switch (stepName) {
    case '01-base':
      // Load old system data (placeholder - in production, this would fetch from old DB)
      const oldSystemData = {
        organizations: [],
        roles: [
          { id: '1', name: '超级管理员', code: 'super_admin', description: '系统超级管理员' },
          { id: '2', name: '管理员', code: 'admin', description: '系统管理员' },
          { id: '3', name: '销售员', code: 'sales', description: '销售员' },
        ],
        users: [],
        categories: [],
        styles: [],
        vendors: [],
        configs: [],
      };
      await migrateBaseData(dataSource, framework, oldSystemData);
      break;

    case '02-inventory':
      const inventoryData = {
        materials: [],
      };
      await migrateInventory(dataSource, framework, inventoryData);
      break;

    case '03-orders':
      const orderData = {
        purchaseOrders: [],
        inboundOrders: [],
        sales: [],
      };
      await migrateOrders(dataSource, framework, orderData);
      break;

    case '04-validate':
      const oldData = {
        organizations: [],
        roles: [],
        users: [],
        categories: [],
        styles: [],
        vendors: [],
        configs: [],
        materials: [],
        purchaseOrders: [],
        inboundOrders: [],
        sales: [],
        receivableTotal: 0,
        payableTotal: 0,
        assetTotal: 0,
      };

      const structuralResults = await runStructuralValidation(dataSource, framework, oldData);
      const businessResults = await runBusinessValidation(dataSource, framework, oldData);

      await generateValidationReport(framework, structuralResults, businessResults, './migration-validation-report');

      console.log('\n✅ Validation completed. Report saved to migration-validation-report.md/.html');
      break;

    default:
      throw new Error(`Unknown step: ${stepName}`);
  }
}

async function printSummary(framework: MigrationFramework): Promise<void> {
  console.log('\n📊 Migration Summary');
  console.log('=================\n');

  const progress = await framework.getOverallProgress();
  const errors = await framework.getErrorSummary();

  console.log(`Total Steps: ${progress.totalSteps}`);
  console.log(`Completed: ${progress.completedSteps}`);
  console.log(`Failed: ${progress.failedSteps}`);
  console.log(`Running: ${progress.runningSteps}`);
  console.log(`Pending: ${progress.pendingSteps}`);

  if (errors.totalErrors > 0) {
    console.log(`\n⚠️  Total Errors: ${errors.totalErrors}`);
    console.log('\nErrors by Table:');
    for (const [table, count] of Object.entries(errors.errorsByTable)) {
      console.log(`  ${table}: ${count}`);
    }

    console.log('\nErrors by Step:');
    for (const [step, count] of Object.entries(errors.errorsByStep)) {
      console.log(`  ${step}: ${count}`);
    }

    console.log('\nRecent Errors:');
    for (const error of errors.recentErrors.slice(0, 5)) {
      console.log(`  [${error.tableName}] ${error.errorMessage}`);
    }
  } else {
    console.log('\n✅ No errors');
  }

  console.log('\nStep Details:');
  for (const step of progress.steps) {
    const icon = step.status === 'completed' ? '✅' : step.status === 'failed' ? '❌' : step.status === 'running' ? '🔄' : '⏳';
    console.log(`  ${icon} ${step.step} (${step.progress}%)`);
  }

  console.log('\n');
}

export { MigrationOptions, MigrationFramework };