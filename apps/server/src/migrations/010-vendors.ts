import { MigrationInterface, QueryRunner } from 'typeorm';

export class Migration1700000000010 implements MigrationInterface {
  name = 'Migration1700000000010';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "vendors" (
        "id" UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        "name" VARCHAR(100) NOT NULL,
        "code" VARCHAR(50) NOT NULL UNIQUE,
        "type" VARCHAR(20) NOT NULL,
        "contact_person" VARCHAR(50),
        "phone" VARCHAR(20),
        "email" VARCHAR(100),
        "address" TEXT,
        "id_card" VARCHAR(50),
        "body_data" JSONB,
        "points_balance" INT NOT NULL DEFAULT 0,
        "points_total" INT NOT NULL DEFAULT 0,
        "level" VARCHAR(20) NOT NULL DEFAULT 'normal',
        "remark" TEXT,
        "status" VARCHAR(20) NOT NULL DEFAULT 'active',
        "created_at" TIMESTAMP NOT NULL DEFAULT NOW(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT NOW(),
        "deleted_at" TIMESTAMP NULL
      )
    `);

    await queryRunner.query(`
      CREATE INDEX "idx_vendors_code" ON "vendors" ("code")
    `);
    await queryRunner.query(`
      CREATE INDEX "idx_vendors_type" ON "vendors" ("type")
    `);
    await queryRunner.query(`
      CREATE INDEX "idx_vendors_name" ON "vendors" ("name")
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_vendors_name"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_vendors_type"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_vendors_code"`);
    await queryRunner.query(`DROP TABLE "vendors"`);
  }
}
