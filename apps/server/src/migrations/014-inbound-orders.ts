import { MigrationInterface, QueryRunner } from 'typeorm';

export class Migration1700000000014 implements MigrationInterface {
  name = 'Migration1700000000014';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "inbound_orders" (
        "id" UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        "order_no" VARCHAR(20) NOT NULL UNIQUE,
        "purchase_order_id" UUID NOT NULL REFERENCES "purchase_orders"("id"),
        "vendor_id" UUID NOT NULL REFERENCES "vendors"("id"),
        "warehouse_id" UUID NOT NULL REFERENCES "warehouses"("id"),
        "status" VARCHAR(20) NOT NULL DEFAULT 'draft',
        "total_amount" NUMERIC(12,2) NOT NULL DEFAULT 0,
        "remark" TEXT,
        "created_at" TIMESTAMP NOT NULL DEFAULT NOW(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT NOW(),
        "deleted_at" TIMESTAMP NULL
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "inbound_order_items" (
        "id" UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        "order_id" UUID NOT NULL REFERENCES "inbound_orders"("id") ON DELETE CASCADE,
        "purchase_order_item_id" UUID NOT NULL REFERENCES "purchase_order_items"("id"),
        "style_id" UUID NOT NULL REFERENCES "styles"("id"),
        "quantity" INT NOT NULL,
        "unit_cost" NUMERIC(12,2) NOT NULL,
        "subtotal" NUMERIC(12,2) NOT NULL,
        "remark" TEXT,
        "sort_order" INT NOT NULL DEFAULT 0
      )
    `);

    await queryRunner.query(`
      CREATE INDEX "idx_inbound_orders_order_no" ON "inbound_orders" ("order_no")
    `);
    await queryRunner.query(`
      CREATE INDEX "idx_inbound_orders_purchase_order_id" ON "inbound_orders" ("purchase_order_id")
    `);
    await queryRunner.query(`
      CREATE INDEX "idx_inbound_orders_vendor_id" ON "inbound_orders" ("vendor_id")
    `);
    await queryRunner.query(`
      CREATE INDEX "idx_inbound_orders_warehouse_id" ON "inbound_orders" ("warehouse_id")
    `);
    await queryRunner.query(`
      CREATE INDEX "idx_inbound_order_items_order_id" ON "inbound_order_items" ("order_id")
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_inbound_order_items_order_id"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_inbound_orders_warehouse_id"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_inbound_orders_vendor_id"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_inbound_orders_purchase_order_id"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_inbound_orders_order_no"`);
    await queryRunner.query(`DROP TABLE "inbound_order_items"`);
    await queryRunner.query(`DROP TABLE "inbound_orders"`);
  }
}
