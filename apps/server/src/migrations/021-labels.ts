import { MigrationInterface, QueryRunner } from 'typeorm';

export class Migration1700000000021 implements MigrationInterface {
  name = 'Migration1700000000021';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // 1. labels
    await queryRunner.query(`
      CREATE TABLE "labels" (
        "id" UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        "name" VARCHAR(100) NOT NULL,
        "type" VARCHAR(50) NOT NULL,
        "content_template" TEXT NOT NULL,
        "variables" JSONB,
        "width" NUMERIC(10,2),
        "height" NUMERIC(10,2),
        "orientation" VARCHAR(10) NOT NULL DEFAULT 'portrait',
        "status" VARCHAR(20) NOT NULL DEFAULT 'active',
        "remark" TEXT,
        "created_by" UUID,
        "created_at" TIMESTAMP NOT NULL DEFAULT NOW(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT NOW(),
        "deleted_at" TIMESTAMP
      )
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX "idx_labels_name" ON "labels" ("name")
    `);
    await queryRunner.query(`
      CREATE INDEX "idx_labels_type" ON "labels" ("type")
    `);
    await queryRunner.query(`
      CREATE INDEX "idx_labels_status" ON "labels" ("status")
    `);

    // 2. label_items
    await queryRunner.query(`
      CREATE TABLE "label_items" (
        "id" UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        "label_id" UUID NOT NULL REFERENCES "labels"("id"),
        "material_id" UUID REFERENCES "materials"("id"),
        "batch_no" VARCHAR(64),
        "content" JSONB NOT NULL,
        "print_count" INT NOT NULL DEFAULT 0,
        "last_printed_at" TIMESTAMP,
        "status" VARCHAR(20) NOT NULL DEFAULT 'pending',
        "created_at" TIMESTAMP NOT NULL DEFAULT NOW(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT NOW()
      )
    `);
    await queryRunner.query(`
      CREATE INDEX "idx_label_items_label_id" ON "label_items" ("label_id")
    `);
    await queryRunner.query(`
      CREATE INDEX "idx_label_items_material_id" ON "label_items" ("material_id")
    `);
    await queryRunner.query(`
      CREATE INDEX "idx_label_items_status" ON "label_items" ("status")
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_label_items_status"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_label_items_material_id"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_label_items_label_id"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "label_items"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_labels_status"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_labels_type"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_labels_name"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "labels"`);
  }
}
