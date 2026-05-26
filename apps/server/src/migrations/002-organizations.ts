import { MigrationInterface, QueryRunner } from 'typeorm';

export class Migration1700000000002 implements MigrationInterface {
  name = 'Migration1700000000002';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "organizations" (
        "id" UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        "name" VARCHAR(100) NOT NULL,
        "code" VARCHAR(50) NOT NULL UNIQUE,
        "parent_id" UUID NULL REFERENCES "organizations"("id"),
        "type" VARCHAR(20) NOT NULL DEFAULT 'department',
        "status" VARCHAR(20) NOT NULL DEFAULT 'active',
        "sort_order" INT NOT NULL DEFAULT 0,
        "created_at" TIMESTAMP NOT NULL DEFAULT NOW(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT NOW(),
        "deleted_at" TIMESTAMP NULL
      )
    `);

    await queryRunner.query(`
      CREATE INDEX "idx_organizations_parent_id" ON "organizations" ("parent_id")
    `);
    await queryRunner.query(`
      CREATE INDEX "idx_organizations_code" ON "organizations" ("code")
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_organizations_code"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_organizations_parent_id"`);
    await queryRunner.query(`DROP TABLE "organizations"`);
  }
}
