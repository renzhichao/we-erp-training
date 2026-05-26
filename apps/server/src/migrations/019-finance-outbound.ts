import { MigrationInterface, QueryRunner } from 'typeorm';

export class Migration1700000000019 implements MigrationInterface {
  name = 'Migration1700000000019';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // 1. charges
    await queryRunner.query(`
      CREATE TABLE "charges" (
        "id" UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        "charge_no" VARCHAR(32) NOT NULL,
        "vendor_id" UUID NOT NULL REFERENCES "vendors"("id") ON DELETE RESTRICT,
        "type" VARCHAR(32) NOT NULL,
        "amount" NUMERIC(12,2) NOT NULL,
        "description" TEXT,
        "status" VARCHAR(20) NOT NULL DEFAULT 'DRAFT',
        "reject_reason" TEXT,
        "created_by" UUID,
        "approved_by" UUID,
        "approved_at" TIMESTAMP,
        "created_at" TIMESTAMP NOT NULL DEFAULT NOW(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT NOW(),
        "deleted_at" TIMESTAMP
      )
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX "idx_charges_charge_no" ON "charges" ("charge_no")
    `);
    await queryRunner.query(`
      CREATE INDEX "idx_charges_vendor_id" ON "charges" ("vendor_id")
    `);
    await queryRunner.query(`
      CREATE INDEX "idx_charges_type" ON "charges" ("type")
    `);
    await queryRunner.query(`
      CREATE INDEX "idx_charges_status" ON "charges" ("status")
    `);
    await queryRunner.query(`
      CREATE INDEX "idx_charges_created_at" ON "charges" ("created_at")
    `);

    // 2. receivables
    await queryRunner.query(`
      CREATE TABLE "receivables" (
        "id" UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        "receivable_no" VARCHAR(32) NOT NULL,
        "sale_order_id" UUID NOT NULL REFERENCES "sales"("id") ON DELETE RESTRICT,
        "vendor_id" UUID NOT NULL REFERENCES "vendors"("id") ON DELETE RESTRICT,
        "total_amount" NUMERIC(12,2) NOT NULL,
        "received_amount" NUMERIC(12,2) NOT NULL DEFAULT 0,
        "status" VARCHAR(20) NOT NULL DEFAULT 'PENDING',
        "due_date" DATE NOT NULL,
        "overdue_days" INT NOT NULL DEFAULT 0,
        "created_at" TIMESTAMP NOT NULL DEFAULT NOW(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT NOW(),
        "deleted_at" TIMESTAMP
      )
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX "idx_receivables_receivable_no" ON "receivables" ("receivable_no")
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX "idx_receivables_sale_order_id" ON "receivables" ("sale_order_id")
    `);
    await queryRunner.query(`
      CREATE INDEX "idx_receivables_vendor_id" ON "receivables" ("vendor_id")
    `);
    await queryRunner.query(`
      CREATE INDEX "idx_receivables_status" ON "receivables" ("status")
    `);
    await queryRunner.query(`
      CREATE INDEX "idx_receivables_due_date" ON "receivables" ("due_date")
    `);

    // 3. payables
    await queryRunner.query(`
      CREATE TABLE "payables" (
        "id" UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        "payable_no" VARCHAR(32) NOT NULL,
        "inbound_order_id" UUID NOT NULL REFERENCES "inbound_orders"("id") ON DELETE RESTRICT,
        "vendor_id" UUID NOT NULL REFERENCES "vendors"("id") ON DELETE RESTRICT,
        "total_amount" NUMERIC(12,2) NOT NULL,
        "paid_amount" NUMERIC(12,2) NOT NULL DEFAULT 0,
        "status" VARCHAR(20) NOT NULL DEFAULT 'PENDING',
        "due_date" DATE NOT NULL,
        "created_at" TIMESTAMP NOT NULL DEFAULT NOW(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT NOW(),
        "deleted_at" TIMESTAMP
      )
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX "idx_payables_payable_no" ON "payables" ("payable_no")
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX "idx_payables_inbound_order_id" ON "payables" ("inbound_order_id")
    `);
    await queryRunner.query(`
      CREATE INDEX "idx_payables_vendor_id" ON "payables" ("vendor_id")
    `);
    await queryRunner.query(`
      CREATE INDEX "idx_payables_status" ON "payables" ("status")
    `);

    // 4. transactions (pure append, no updated_at / deleted_at)
    await queryRunner.query(`
      CREATE TABLE "transactions" (
        "id" UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        "transaction_no" VARCHAR(32) NOT NULL,
        "type" VARCHAR(20) NOT NULL,
        "amount" NUMERIC(12,2) NOT NULL,
        "direction" VARCHAR(10) NOT NULL,
        "vendor_id" UUID REFERENCES "vendors"("id") ON DELETE RESTRICT,
        "related_type" VARCHAR(32),
        "related_id" UUID,
        "description" TEXT,
        "transaction_date" TIMESTAMP NOT NULL DEFAULT NOW(),
        "created_at" TIMESTAMP NOT NULL DEFAULT NOW()
      )
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX "idx_transactions_transaction_no" ON "transactions" ("transaction_no")
    `);
    await queryRunner.query(`
      CREATE INDEX "idx_transactions_type" ON "transactions" ("type")
    `);
    await queryRunner.query(`
      CREATE INDEX "idx_transactions_vendor_id" ON "transactions" ("vendor_id")
    `);
    await queryRunner.query(`
      CREATE INDEX "idx_transactions_transaction_date" ON "transactions" ("transaction_date")
    `);

    // 5. lend_orders
    await queryRunner.query(`
      CREATE TABLE "lend_orders" (
        "id" UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        "lend_no" VARCHAR(32) NOT NULL,
        "vendor_id" UUID NOT NULL REFERENCES "vendors"("id") ON DELETE RESTRICT,
        "warehouse_id" UUID NOT NULL REFERENCES "warehouses"("id") ON DELETE RESTRICT,
        "status" VARCHAR(20) NOT NULL DEFAULT 'DRAFT',
        "expected_return_date" DATE NOT NULL,
        "actual_return_date" DATE,
        "total_quantity" INT NOT NULL,
        "returned_quantity" INT NOT NULL DEFAULT 0,
        "notes" TEXT,
        "created_at" TIMESTAMP NOT NULL DEFAULT NOW(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT NOW(),
        "deleted_at" TIMESTAMP
      )
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX "idx_lend_orders_lend_no" ON "lend_orders" ("lend_no")
    `);
    await queryRunner.query(`
      CREATE INDEX "idx_lend_orders_vendor_id" ON "lend_orders" ("vendor_id")
    `);
    await queryRunner.query(`
      CREATE INDEX "idx_lend_orders_status" ON "lend_orders" ("status")
    `);
    await queryRunner.query(`
      CREATE INDEX "idx_lend_orders_expected_return_date" ON "lend_orders" ("expected_return_date")
    `);

    // 6. lend_order_items
    await queryRunner.query(`
      CREATE TABLE "lend_order_items" (
        "id" UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        "lend_order_id" UUID NOT NULL REFERENCES "lend_orders"("id") ON DELETE RESTRICT,
        "material_id" UUID NOT NULL REFERENCES "materials"("id") ON DELETE RESTRICT,
        "quantity" INT NOT NULL,
        "returned_quantity" INT NOT NULL DEFAULT 0,
        "sold_quantity" INT NOT NULL DEFAULT 0,
        "sale_order_id" UUID REFERENCES "sales"("id") ON DELETE RESTRICT,
        "created_at" TIMESTAMP NOT NULL DEFAULT NOW()
      )
    `);
    await queryRunner.query(`
      CREATE INDEX "idx_lend_order_items_lend_order_id" ON "lend_order_items" ("lend_order_id")
    `);
    await queryRunner.query(`
      CREATE INDEX "idx_lend_order_items_material_id" ON "lend_order_items" ("material_id")
    `);

    // 7. modify_orders
    await queryRunner.query(`
      CREATE TABLE "modify_orders" (
        "id" UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        "modify_no" VARCHAR(32) NOT NULL,
        "original_material_id" UUID NOT NULL REFERENCES "materials"("id") ON DELETE RESTRICT,
        "new_material_id" UUID REFERENCES "materials"("id") ON DELETE RESTRICT,
        "status" VARCHAR(20) NOT NULL DEFAULT 'DRAFT',
        "cost" NUMERIC(12,2),
        "notes" TEXT,
        "created_at" TIMESTAMP NOT NULL DEFAULT NOW(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT NOW(),
        "deleted_at" TIMESTAMP
      )
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX "idx_modify_orders_modify_no" ON "modify_orders" ("modify_no")
    `);
    await queryRunner.query(`
      CREATE INDEX "idx_modify_orders_original_material_id" ON "modify_orders" ("original_material_id")
    `);
    await queryRunner.query(`
      CREATE INDEX "idx_modify_orders_status" ON "modify_orders" ("status")
    `);

    // 8. dispose_orders
    await queryRunner.query(`
      CREATE TABLE "dispose_orders" (
        "id" UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        "dispose_no" VARCHAR(32) NOT NULL,
        "warehouse_id" UUID NOT NULL REFERENCES "warehouses"("id") ON DELETE RESTRICT,
        "dispose_type" VARCHAR(20) NOT NULL,
        "status" VARCHAR(20) NOT NULL DEFAULT 'DRAFT',
        "total_amount" NUMERIC(12,2),
        "notes" TEXT,
        "created_at" TIMESTAMP NOT NULL DEFAULT NOW(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT NOW(),
        "deleted_at" TIMESTAMP
      )
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX "idx_dispose_orders_dispose_no" ON "dispose_orders" ("dispose_no")
    `);
    await queryRunner.query(`
      CREATE INDEX "idx_dispose_orders_dispose_type" ON "dispose_orders" ("dispose_type")
    `);
    await queryRunner.query(`
      CREATE INDEX "idx_dispose_orders_status" ON "dispose_orders" ("status")
    `);

    // 9. dispose_order_items
    await queryRunner.query(`
      CREATE TABLE "dispose_order_items" (
        "id" UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        "dispose_order_id" UUID NOT NULL REFERENCES "dispose_orders"("id") ON DELETE RESTRICT,
        "material_id" UUID NOT NULL REFERENCES "materials"("id") ON DELETE RESTRICT,
        "quantity" INT NOT NULL,
        "unit_price" NUMERIC(12,2),
        "total_price" NUMERIC(12,2),
        "created_at" TIMESTAMP NOT NULL DEFAULT NOW()
      )
    `);
    await queryRunner.query(`
      CREATE INDEX "idx_dispose_order_items_dispose_order_id" ON "dispose_order_items" ("dispose_order_id")
    `);
    await queryRunner.query(`
      CREATE INDEX "idx_dispose_order_items_material_id" ON "dispose_order_items" ("material_id")
    `);

    // 10. stock_checks
    await queryRunner.query(`
      CREATE TABLE "stock_checks" (
        "id" UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        "check_no" VARCHAR(32) NOT NULL,
        "warehouse_id" UUID NOT NULL REFERENCES "warehouses"("id") ON DELETE RESTRICT,
        "status" VARCHAR(20) NOT NULL DEFAULT 'DRAFT',
        "total_items" INT NOT NULL DEFAULT 0,
        "checked_items" INT NOT NULL DEFAULT 0,
        "match_count" INT NOT NULL DEFAULT 0,
        "excess_count" INT NOT NULL DEFAULT 0,
        "shortage_count" INT NOT NULL DEFAULT 0,
        "notes" TEXT,
        "started_at" TIMESTAMP,
        "completed_at" TIMESTAMP,
        "created_at" TIMESTAMP NOT NULL DEFAULT NOW(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT NOW(),
        "deleted_at" TIMESTAMP
      )
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX "idx_stock_checks_check_no" ON "stock_checks" ("check_no")
    `);
    await queryRunner.query(`
      CREATE INDEX "idx_stock_checks_warehouse_id" ON "stock_checks" ("warehouse_id")
    `);
    await queryRunner.query(`
      CREATE INDEX "idx_stock_checks_status" ON "stock_checks" ("status")
    `);
    // Constraint: only one non-COMPLETED stock check per warehouse at a time
    await queryRunner.query(`
      CREATE UNIQUE INDEX "idx_stock_checks_warehouse_active"
      ON "stock_checks" ("warehouse_id") WHERE status != 'COMPLETED'
    `);

    // 11. stock_check_items
    await queryRunner.query(`
      CREATE TABLE "stock_check_items" (
        "id" UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        "stock_check_id" UUID NOT NULL REFERENCES "stock_checks"("id") ON DELETE RESTRICT,
        "material_id" UUID NOT NULL REFERENCES "materials"("id") ON DELETE RESTRICT,
        "system_quantity" INT NOT NULL DEFAULT 0,
        "actual_quantity" INT NOT NULL DEFAULT 0,
        "difference" INT NOT NULL DEFAULT 0,
        "status" VARCHAR(20) NOT NULL DEFAULT 'PENDING',
        "created_at" TIMESTAMP NOT NULL DEFAULT NOW(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT NOW()
      )
    `);
    await queryRunner.query(`
      CREATE INDEX "idx_stock_check_items_stock_check_id" ON "stock_check_items" ("stock_check_id")
    `);
    await queryRunner.query(`
      CREATE INDEX "idx_stock_check_items_material_id" ON "stock_check_items" ("material_id")
    `);

    // 12. files
    await queryRunner.query(`
      CREATE TABLE "files" (
        "id" UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        "filename" VARCHAR(255) NOT NULL,
        "original_name" VARCHAR(255) NOT NULL,
        "mime_type" VARCHAR(100) NOT NULL,
        "size" INT NOT NULL,
        "path" VARCHAR(500) NOT NULL,
        "url" VARCHAR(500) NOT NULL,
        "thumbnail_url" VARCHAR(500),
        "bucket" VARCHAR(100) NOT NULL,
        "created_at" TIMESTAMP NOT NULL DEFAULT NOW(),
        "deleted_at" TIMESTAMP
      )
    `);
    await queryRunner.query(`
      CREATE INDEX "idx_files_mime_type" ON "files" ("mime_type")
    `);
    await queryRunner.query(`
      CREATE INDEX "idx_files_created_at" ON "files" ("created_at")
    `);

    // 13. file_relations
    await queryRunner.query(`
      CREATE TABLE "file_relations" (
        "id" UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        "file_id" UUID NOT NULL REFERENCES "files"("id") ON DELETE RESTRICT,
        "entity_type" VARCHAR(50) NOT NULL,
        "entity_id" UUID NOT NULL,
        "sort_order" INT NOT NULL DEFAULT 0,
        "created_at" TIMESTAMP NOT NULL DEFAULT NOW()
      )
    `);
    await queryRunner.query(`
      CREATE INDEX "idx_file_relations_entity" ON "file_relations" ("entity_type", "entity_id")
    `);
    await queryRunner.query(`
      CREATE INDEX "idx_file_relations_file_id" ON "file_relations" ("file_id")
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_file_relations_file_id"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_file_relations_entity"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "file_relations"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_files_created_at"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_files_mime_type"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "files"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_stock_check_items_material_id"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_stock_check_items_stock_check_id"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "stock_check_items"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_stock_checks_warehouse_active"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_stock_checks_status"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_stock_checks_warehouse_id"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_stock_checks_check_no"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "stock_checks"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_dispose_order_items_material_id"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_dispose_order_items_dispose_order_id"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "dispose_order_items"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_dispose_orders_status"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_dispose_orders_dispose_type"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_dispose_orders_dispose_no"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "dispose_orders"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_modify_orders_status"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_modify_orders_original_material_id"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_modify_orders_modify_no"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "modify_orders"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_lend_order_items_material_id"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_lend_order_items_lend_order_id"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "lend_order_items"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_lend_orders_expected_return_date"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_lend_orders_status"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_lend_orders_vendor_id"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_lend_orders_lend_no"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "lend_orders"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_transactions_transaction_date"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_transactions_vendor_id"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_transactions_type"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_transactions_transaction_no"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "transactions"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_payables_status"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_payables_vendor_id"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_payables_inbound_order_id"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_payables_payable_no"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "payables"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_receivables_due_date"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_receivables_status"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_receivables_vendor_id"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_receivables_sale_order_id"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_receivables_receivable_no"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "receivables"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_charges_created_at"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_charges_status"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_charges_type"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_charges_vendor_id"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_charges_charge_no"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "charges"`);
  }
}
