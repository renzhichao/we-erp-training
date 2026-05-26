import { MigrationInterface, QueryRunner } from 'typeorm';

export class Migration1700000000011 implements MigrationInterface {
  name = 'Migration1700000000011';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "configs" (
        "id" UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        "key" VARCHAR(100) NOT NULL UNIQUE,
        "value" TEXT,
        "group_name" VARCHAR(50),
        "label" VARCHAR(100),
        "type" VARCHAR(20),
        "options" JSONB,
        "sort_order" INT NOT NULL DEFAULT 0,
        "remark" TEXT,
        "created_at" TIMESTAMP NOT NULL DEFAULT NOW(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT NOW(),
        "deleted_at" TIMESTAMP NULL
      )
    `);

    await queryRunner.query(`
      CREATE INDEX "idx_configs_key" ON "configs" ("key")
    `);
    await queryRunner.query(`
      CREATE INDEX "idx_configs_group_name" ON "configs" ("group_name")
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_configs_group_name"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_configs_key"`);
    await queryRunner.query(`DROP TABLE "configs"`);
  }
}
