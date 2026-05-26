import { MigrationInterface, QueryRunner } from 'typeorm';

export class Migration1700000000017 implements MigrationInterface {
  name = 'Migration1700000000017';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "point_events" (
        "id" UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        "vendor_id" UUID NOT NULL REFERENCES "vendors"("id"),
        "type" VARCHAR(20) NOT NULL,
        "points" INT NOT NULL,
        "balance_after" INT NOT NULL,
        "source_type" VARCHAR(30),
        "source_id" UUID,
        "remark" TEXT,
        "created_at" TIMESTAMP NOT NULL DEFAULT NOW(),
        "created_by" UUID
      )
    `);

    await queryRunner.query(`
      CREATE INDEX "idx_point_events_vendor_id" ON "point_events" ("vendor_id")
    `);
    await queryRunner.query(`
      CREATE INDEX "idx_point_events_type" ON "point_events" ("type")
    `);
    await queryRunner.query(`
      CREATE INDEX "idx_point_events_created_at" ON "point_events" ("created_at")
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_point_events_created_at"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_point_events_type"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_point_events_vendor_id"`);
    await queryRunner.query(`DROP TABLE "point_events"`);
  }
}
