import { MigrationInterface, QueryRunner } from 'typeorm';

export class Migration1700000000008 implements MigrationInterface {
  name = 'Migration1700000000008';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "categories" (
        "id" UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        "name" VARCHAR(50) NOT NULL,
        "code" VARCHAR(50) NOT NULL UNIQUE,
        "parent_id" UUID NULL REFERENCES "categories"("id"),
        "level" INT NOT NULL DEFAULT 1,
        "sort_order" INT NOT NULL DEFAULT 0,
        "status" VARCHAR(20) NOT NULL DEFAULT 'active',
        "created_at" TIMESTAMP NOT NULL DEFAULT NOW(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT NOW(),
        "deleted_at" TIMESTAMP NULL
      )
    `);

    await queryRunner.query(`
      CREATE INDEX "idx_categories_code" ON "categories" ("code")
    `);
    await queryRunner.query(`
      CREATE INDEX "idx_categories_parent_id" ON "categories" ("parent_id")
    `);
    await queryRunner.query(`
      CREATE INDEX "idx_categories_level" ON "categories" ("level")
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_categories_level"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_categories_parent_id"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_categories_code"`);
    await queryRunner.query(`DROP TABLE "categories"`);
  }
}
