import { MigrationInterface, QueryRunner } from 'typeorm';

export class Migration1700000000012 implements MigrationInterface {
  name = 'Migration1700000000012';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "warehouses" (
        "id" UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        "name" VARCHAR(100) NOT NULL,
        "code" VARCHAR(50) NOT NULL UNIQUE,
        "address" TEXT,
        "manager" VARCHAR(50),
        "phone" VARCHAR(20),
        "status" VARCHAR(20) NOT NULL DEFAULT 'active',
        "created_at" TIMESTAMP NOT NULL DEFAULT NOW(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT NOW(),
        "deleted_at" TIMESTAMP NULL
      )
    `);

    await queryRunner.query(`
      CREATE INDEX "idx_warehouses_code" ON "warehouses" ("code")
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_warehouses_code"`);
    await queryRunner.query(`DROP TABLE "warehouses"`);
  }
}
