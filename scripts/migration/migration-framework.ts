import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource } from 'typeorm';
import { MigrationProgressEntity } from './entities/migration-progress.entity';
import { MigrationErrorEntity } from './entities/migration-error.entity';
import { MigrationIdMapEntity } from './entities/migration-id-map.entity';

export interface MigrationStep {
  name: string;
  execute: (dataSource: DataSource) => Promise<void>;
}

@Injectable()
export class MigrationFramework {
  private readonly logger = new Logger(MigrationFramework.name);

  constructor(
    @InjectRepository(MigrationProgressEntity)
    private readonly progressRepo: Repository<MigrationProgressEntity>,
    @InjectRepository(MigrationErrorEntity)
    private readonly errorRepo: Repository<MigrationErrorEntity>,
    @InjectRepository(MigrationIdMapEntity)
    private readonly idMapRepo: Repository<MigrationIdMapEntity>,
  ) {}

  async getProgress(stepName: string): Promise<MigrationProgressEntity | null> {
    return this.progressRepo.findOne({ where: { step: stepName } });
  }

  async updateProgress(
    stepName: string,
    status: 'pending' | 'running' | 'completed' | 'failed',
    metadata?: {
      totalRecords?: number;
      processedRecords?: number;
      failedRecords?: number;
      errorMessage?: string;
    },
  ): Promise<void> {
    const progress = await this.getProgress(stepName);

    if (!status) {
      throw new Error(`Step ${stepName} not found`);
    }

    const now = new Date();
    const updateData: Partial<MigrationProgressEntity> = { status, updatedAt: now };

    if (status === 'running' && !progress.startedAt) {
      updateData.startedAt = now;
    }

    if (status === 'completed') {
      updateData.completedAt = now;
    }

    if (metadata) {
      if (metadata.totalRecords !== undefined) updateData.totalRecords = metadata.totalRecords;
      if (metadata.processedRecords !== undefined) updateData.processedRecords = metadata.processedRecords;
      if (metadata.failedRecords !== undefined) updateData.failedRecords = metadata.failedRecords;
      if (metadata.errorMessage !== undefined) updateData.errorMessage = metadata.errorMessage;
    }

    await this.progressRepo.update({ step: stepName }, updateData);
  }

  async logError(
    tableName: string,
    oldId: string | null,
    errorMessage: string,
    errorStack?: string,
    errorData?: any,
    step?: string,
  ): Promise<void> {
    const error = this.errorRepo.create({
      tableName,
      oldId,
      errorMessage,
      errorStack,
      errorData,
      step: step || 'unknown',
    });

    await this.errorRepo.save(error);
    this.logger.error(`Migration error in ${tableName}: ${errorMessage}`);
  }

  async saveIdMapping(
    tableName: string,
    oldId: string,
    newId: string,
  ): Promise<void> {
    const mapping = this.idMapRepo.create({
      oldId,
      newId,
      tableName,
    });

    await this.idMapRepo.save(mapping);
  }

  async getNewId(tableName: string, oldId: string): Promise<string | null> {
    const mapping = await this.idMapRepo.findOne({
      where: { tableName, oldId },
    });

    return mapping ? mapping.newId : null;
  }

  async getBatchNewIds(tableName: string, oldIds: string[]): Promise<Map<string, string>> {
    const mappings = await this.idMapRepo.find({
      where: { tableName, oldId: In(oldIds) },
    });

    const map = new Map<string, string>();
    for (const m of mappings) {
      map.set(m.oldId, m.newId);
    }

    return map;
  }

  async createStep(stepName: string): Promise<void> {
    const existing = await this.getProgress(stepName);

    if (!existing) {
      const progress = this.progressRepo.create({
        step: stepName,
        status: 'pending',
        totalRecords: 0,
        processedRecords: 0,
        failedRecords: 0,
      });

      await this.progressRepo.save(progress);
      this.logger.log(`Created migration step: ${stepName}`);
    }
  }

  async executeStep(
    stepName: string,
    stepFn: () => Promise<void>,
    batchSize?: number,
  ): Promise<void> {
    try {
      await this.updateProgress(stepName, 'running');

      this.logger.log(`Executing migration step: ${stepName}`);

      await stepFn();

      await this.updateProgress(stepName, 'completed');

      this.logger.log(`Completed migration step: ${stepName}`);
    } catch (error) {
      this.logger.error(`Failed migration step: ${stepName}`, error.stack);

      await this.updateProgress(stepName, 'failed', {
        errorMessage: error.message,
      });

      await this.logError(
        'migration',
        null,
        error.message,
        error.stack,
        { step: stepName },
        stepName,
      );

      throw error;
    }
  }

  async getErrorSummary(): Promise<{
    totalErrors: number;
    errorsByTable: Record<string, number>;
    errorsByStep: Record<string, number>;
    recentErrors: Array<{ tableName: string; errorMessage: string; createdAt: Date }>;
  }> {
    const [total, byTable, byStep, recent] = await Promise.all([
      this.errorRepo.count(),
      this.errorRepo
        .createQueryBuilder('e')
        .select('e.tableName', 'table')
        .addSelect('COUNT(e.id)', 'count')
        .groupBy('e.tableName')
        .getRawMany(),
      this.errorRepo
        .createQueryBuilder('e')
        .select('e.step', 'step')
        .addSelect('COUNT(e.id)', 'count')
        .groupBy('e.step')
        .getRawMany(),
      this.errorRepo.find({
        order: { createdAt: 'DESC' },
        take: 10,
        select: ['tableName', 'errorMessage', 'createdAt'],
      }),
    ]);

    const errorsByTable: Record<string, number> = {};
    for (const row of byTable) {
      errorsByTable[row.table] = Number(row.count);
    }

    const errorsByStep: Record<string, number> = {};
    for (const row of byStep) {
      errorsByStep[row.step] = Number(row.count);
    }

    return {
      totalErrors: total,
      errorsByTable,
      errorsByStep,
      recentErrors,
    };
  }

  async clearProgress(stepName: string): Promise<void> {
    await this.progressRepo.delete({ step: stepName });
    this.logger.log(`Cleared progress for step: ${stepName}`);
  }

  async clearAllProgress(): Promise<void> {
    await this.progressRepo.clear();
    await this.idMapRepo.clear();
    await this.errorRepo.clear();
    this.logger.log('Cleared all migration data');
  }

  async getOverallProgress(): Promise<{
    totalSteps: number;
    completedSteps: number;
    failedSteps: number;
    runningSteps: number;
    pendingSteps: number;
    steps: Array<{ step: string; status: string; progress: number }>;
  }> {
    const allProgress = await this.progressRepo.find({
      order: { step: 'ASC' },
    });

    const completedSteps = allProgress.filter(p => p.status === 'completed').length;
    const failedSteps = allProgress.filter(p => p.status === 'failed').length;
    const runningSteps = allProgress.filter(p => p.status === 'running').length;
    const pendingSteps = allProgress.filter(p => p.status === 'pending').length;

    const steps = allProgress.map(p => ({
      step: p.step,
      status: p.status,
      progress: p.totalRecords > 0
        ? Math.round((p.processedRecords / p.totalRecords) * 100)
        : p.status === 'completed' ? 100 : 0,
    }));

    return {
      totalSteps: allProgress.length,
      completedSteps,
      failedSteps,
      runningSteps,
      pendingSteps,
      steps,
    };
  }
}