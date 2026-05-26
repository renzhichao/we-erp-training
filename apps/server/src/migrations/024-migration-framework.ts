import { MigrationInterface, QueryRunner } from 'typeorm';

export class Migration1700000000024 implements MigrationInterface {
  name = 'Migration1700000000024';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // 1. migration_id_map - ID映射表
    await queryRunner.query(`
      CREATE TABLE "migration_id_map" (
        "id" UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        "old_id" VARCHAR(100) NOT NULL,
        "new_id" UUID NOT NULL,
        "table_name" VARCHAR(100) NOT NULL,
        "created_at" TIMESTAMP NOT NULL DEFAULT NOW()
      )
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX "idx_migration_id_map_old" ON "migration_id_map" ("old_id", "table_name")
    `);
    await queryRunner.query(`
      CREATE INDEX "idx_migration_id_map_table" ON "migration_id_map" ("table_name")
    `);

    // 2. migration_errors - 迁移错误表
    await queryRunner.query(`
      CREATE TABLE "migration_errors" (
        "id" UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        "table_name" VARCHAR(100) NOT NULL,
        "old_id" VARCHAR(100),
        "error_message" TEXT NOT NULL,
        "error_stack" TEXT,
        "error_data" JSONB,
        "step" VARCHAR(50) NOT NULL,
        "created_at" TIMESTAMP NOT NULL DEFAULT NOW()
      )
    `);
    await queryRunner.query(`
      CREATE INDEX "idx_migration_errors_table" ON "migration_errors" ("table_name")
    `);
    await queryRunner.query(`
      CREATE INDEX "idx_migration_errors_step" ON "migration_errors" ("step")
    `);

    // 3. migration_progress - 迁移进度表
    await queryRunner.query(`
      CREATE TABLE "migration_progress" (
        "id" UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        "step" VARCHAR(50) NOT NULL UNIQUE,
        "status" VARCHAR(20) NOT NULL DEFAULT 'pending',
        "total_records" INT,
        "processed_records" INT DEFAULT 0,
        "failed_records" INT DEFAULT 0,
        "started_at" TIMESTAMP,
        "completed_at" TIMESTAMP,
        "error_message" TEXT,
        "created_at" TIMESTAMP NOT NULL DEFAULT NOW(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT NOW()
      )
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "migration_progress"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_migration_errors_step"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_migration_errors_table"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "migration_errors"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_migration_id_map_table"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_migration_id_map_old"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "migration_id_map"`);
  }
}