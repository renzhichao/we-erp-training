import { MigrationInterface, QueryRunner } from 'typeorm';

export class Migration1700000000006 implements MigrationInterface {
  name = 'Migration1700000000006';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "audit_logs" (
        "id" UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        "user_id" UUID NULL,
        "username" VARCHAR(50),
        "module" VARCHAR(50),
        "action" VARCHAR(50),
        "target_table" VARCHAR(100),
        "target_id" UUID,
        "old_value" JSONB,
        "new_value" JSONB,
        "ip" VARCHAR(50),
        "user_agent" TEXT,
        "created_at" TIMESTAMP NOT NULL DEFAULT NOW()
      )
    `);

    await queryRunner.query(`
      CREATE INDEX "idx_audit_logs_user_id" ON "audit_logs" ("user_id")
    `);
    await queryRunner.query(`
      CREATE INDEX "idx_audit_logs_target_table" ON "audit_logs" ("target_table")
    `);
    await queryRunner.query(`
      CREATE INDEX "idx_audit_logs_created_at" ON "audit_logs" ("created_at")
    `);
    await queryRunner.query(`
      CREATE INDEX "idx_audit_logs_module" ON "audit_logs" ("module")
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_audit_logs_module"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_audit_logs_created_at"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_audit_logs_target_table"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_audit_logs_user_id"`);
    await queryRunner.query(`DROP TABLE "audit_logs"`);
  }
}
