import { MigrationInterface, QueryRunner } from 'typeorm';

export class Migration1700000000013 implements MigrationInterface {
  name = 'Migration1700000000013';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "purchase_orders" (
        "id" UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        "order_no" VARCHAR(20) NOT NULL UNIQUE,
        "vendor_id" UUID NOT NULL REFERENCES "vendors"("id"),
        "warehouse_id" UUID NOT NULL REFERENCES "warehouses"("id"),
        "status" VARCHAR(20) NOT NULL DEFAULT 'draft',
        "total_amount" NUMERIC(12,2) NOT NULL DEFAULT 0,
        "currency" VARCHAR(10) NOT NULL DEFAULT 'CNY',
        "exchange_rate" NUMERIC(10,4) NOT NULL DEFAULT 1,
        "remark" TEXT,
        "created_at" TIMESTAMP NOT NULL DEFAULT NOW(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT NOW(),
        "deleted_at" TIMESTAMP NULL
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "purchase_order_items" (
        "id" UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        "order_id" UUID NOT NULL REFERENCES "purchase_orders"("id") ON DELETE CASCADE,
        "style_id" UUID NOT NULL REFERENCES "styles"("id"),
        "quantity" INT NOT NULL,
        "unit_price" NUMERIC(12,2) NOT NULL,
        "subtotal" NUMERIC(12,2) NOT NULL,
        "inbound_quantity" INT NOT NULL DEFAULT 0,
        "remark" TEXT,
        "sort_order" INT NOT NULL DEFAULT 0
      )
    `);

    await queryRunner.query(`
      CREATE INDEX "idx_purchase_orders_order_no" ON "purchase_orders" ("order_no")
    `);
    await queryRunner.query(`
      CREATE INDEX "idx_purchase_orders_vendor_id" ON "purchase_orders" ("vendor_id")
    `);
    await queryRunner.query(`
      CREATE INDEX "idx_purchase_orders_warehouse_id" ON "purchase_orders" ("warehouse_id")
    `);
    await queryRunner.query(`
      CREATE INDEX "idx_purchase_orders_status" ON "purchase_orders" ("status")
    `);
    await queryRunner.query(`
      CREATE INDEX "idx_purchase_order_items_order_id" ON "purchase_order_items" ("order_id")
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_purchase_order_items_order_id"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_purchase_orders_status"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_purchase_orders_warehouse_id"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_purchase_orders_vendor_id"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_purchase_orders_order_no"`);
    await queryRunner.query(`DROP TABLE "purchase_order_items"`);
    await queryRunner.query(`DROP TABLE "purchase_orders"`);
  }
}
