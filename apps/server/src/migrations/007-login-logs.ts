import { MigrationInterface, QueryRunner } from 'typeorm';

export class Migration1700000000007 implements MigrationInterface {
  name = 'Migration1700000000007';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "login_logs" (
        "id" UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        "user_id" UUID NULL,
        "username" VARCHAR(50),
        "login_time" TIMESTAMP NOT NULL DEFAULT NOW(),
        "ip" VARCHAR(50),
        "user_agent" TEXT,
        "status" VARCHAR(20) NOT NULL,
        "fail_reason" VARCHAR(200),
        "created_at" TIMESTAMP NOT NULL DEFAULT NOW()
      )
    `);

    await queryRunner.query(`
      CREATE INDEX "idx_login_logs_user_id" ON "login_logs" ("user_id")
    `);
    await queryRunner.query(`
      CREATE INDEX "idx_login_logs_login_time" ON "login_logs" ("login_time")
    `);
    await queryRunner.query(`
      CREATE INDEX "idx_login_logs_status" ON "login_logs" ("status")
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_login_logs_status"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_login_logs_login_time"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_login_logs_user_id"`);
    await queryRunner.query(`DROP TABLE "login_logs"`);
  }
}
