import { MigrationInterface, QueryRunner } from 'typeorm';

export class Migration1700000000016 implements MigrationInterface {
  name = 'Migration1700000000016';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "sales" (
        "id" UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        "sale_no" VARCHAR(20) NOT NULL UNIQUE,
        "vendor_id" UUID NOT NULL REFERENCES "vendors"("id"),
        "warehouse_id" UUID NOT NULL REFERENCES "warehouses"("id"),
        "status" VARCHAR(20) NOT NULL DEFAULT 'draft',
        "payment_status" VARCHAR(20) NOT NULL DEFAULT 'unpaid',
        "total_amount" NUMERIC(12,2) NOT NULL DEFAULT 0,
        "discount_amount" NUMERIC(12,2) NOT NULL DEFAULT 0,
        "actual_amount" NUMERIC(12,2) NOT NULL DEFAULT 0,
        "points_earned" INT NOT NULL DEFAULT 0,
        "remark" TEXT,
        "created_at" TIMESTAMP NOT NULL DEFAULT NOW(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT NOW(),
        "deleted_at" TIMESTAMP NULL
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "sale_items" (
        "id" UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        "sale_id" UUID NOT NULL REFERENCES "sales"("id") ON DELETE CASCADE,
        "material_id" UUID NOT NULL REFERENCES "materials"("id"),
        "price" NUMERIC(12,2) NOT NULL,
        "discount" NUMERIC(5,2) NOT NULL DEFAULT 100,
        "actual_price" NUMERIC(12,2) NOT NULL,
        "remark" TEXT
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "sale_payments" (
        "id" UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        "sale_id" UUID NOT NULL REFERENCES "sales"("id") ON DELETE CASCADE,
        "amount" NUMERIC(12,2) NOT NULL,
        "method" VARCHAR(20) NOT NULL,
        "remark" TEXT,
        "created_at" TIMESTAMP NOT NULL DEFAULT NOW(),
        "created_by" UUID
      )
    `);

    await queryRunner.query(`
      CREATE INDEX "idx_sales_sale_no" ON "sales" ("sale_no")
    `);
    await queryRunner.query(`
      CREATE INDEX "idx_sales_vendor_id" ON "sales" ("vendor_id")
    `);
    await queryRunner.query(`
      CREATE INDEX "idx_sales_warehouse_id" ON "sales" ("warehouse_id")
    `);
    await queryRunner.query(`
      CREATE INDEX "idx_sales_status" ON "sales" ("status")
    `);
    await queryRunner.query(`
      CREATE INDEX "idx_sale_items_sale_id" ON "sale_items" ("sale_id")
    `);
    await queryRunner.query(`
      CREATE INDEX "idx_sale_items_material_id" ON "sale_items" ("material_id")
    `);
    await queryRunner.query(`
      CREATE INDEX "idx_sale_payments_sale_id" ON "sale_payments" ("sale_id")
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_sale_payments_sale_id"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_sale_items_material_id"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_sale_items_sale_id"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_sales_status"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_sales_warehouse_id"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_sales_vendor_id"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_sales_sale_no"`);
    await queryRunner.query(`DROP TABLE "sale_payments"`);
    await queryRunner.query(`DROP TABLE "sale_items"`);
    await queryRunner.query(`DROP TABLE "sales"`);
  }
}
