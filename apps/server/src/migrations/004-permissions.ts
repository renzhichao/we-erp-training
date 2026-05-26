import { MigrationInterface, QueryRunner } from 'typeorm';

export class Migration1700000000004 implements MigrationInterface {
  name = 'Migration1700000000004';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "permissions" (
        "id" UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        "code" VARCHAR(100) NOT NULL UNIQUE,
        "name" VARCHAR(100) NOT NULL,
        "module" VARCHAR(50) NOT NULL,
        "type" VARCHAR(20) NOT NULL,
        "parent_id" UUID NULL REFERENCES "permissions"("id"),
        "sort_order" INT NOT NULL DEFAULT 0,
        "created_at" TIMESTAMP NOT NULL DEFAULT NOW(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT NOW(),
        "deleted_at" TIMESTAMP NULL
      )
    `);

    await queryRunner.query(`
      CREATE INDEX "idx_permissions_code" ON "permissions" ("code")
    `);
    await queryRunner.query(`
      CREATE INDEX "idx_permissions_module" ON "permissions" ("module")
    `);
    await queryRunner.query(`
      CREATE INDEX "idx_permissions_parent_id" ON "permissions" ("parent_id")
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_permissions_parent_id"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_permissions_module"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_permissions_code"`);
    await queryRunner.query(`DROP TABLE "permissions"`);
  }
}
