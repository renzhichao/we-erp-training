import { MigrationInterface, QueryRunner } from 'typeorm';

export class Migration1700000000009 implements MigrationInterface {
  name = 'Migration1700000000009';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "styles" (
        "id" UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        "name" VARCHAR(100) NOT NULL,
        "code" VARCHAR(50) NOT NULL UNIQUE,
        "category_id" UUID NULL REFERENCES "categories"("id"),
        "description" TEXT,
        "attributes" JSONB,
        "status" VARCHAR(20) NOT NULL DEFAULT 'active',
        "created_at" TIMESTAMP NOT NULL DEFAULT NOW(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT NOW(),
        "deleted_at" TIMESTAMP NULL
      )
    `);

    await queryRunner.query(`
      CREATE INDEX "idx_styles_code" ON "styles" ("code")
    `);
    await queryRunner.query(`
      CREATE INDEX "idx_styles_category_id" ON "styles" ("category_id")
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_styles_category_id"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_styles_code"`);
    await queryRunner.query(`DROP TABLE "styles"`);
  }
}
