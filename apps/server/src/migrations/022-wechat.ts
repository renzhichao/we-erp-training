import { MigrationInterface, QueryRunner } from 'typeorm';

export class Migration1700000000022 implements MigrationInterface {
  name = 'Migration1700000000022';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // 1. wx_exchanges
    await queryRunner.query(`
      CREATE TABLE "wx_exchanges" (
        "id" UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        "exchange_no" VARCHAR(32) NOT NULL,
        "vendor_id" UUID NOT NULL REFERENCES "vendors"("id"),
        "total_points" INT NOT NULL,
        "item_count" INT NOT NULL DEFAULT 0,
        "status" VARCHAR(20) NOT NULL DEFAULT 'PENDING',
        "remark" TEXT,
        "created_by" UUID,
        "approved_by" UUID,
        "approved_at" TIMESTAMP,
        "cancelled_by" UUID,
        "cancelled_at" TIMESTAMP,
        "cancel_reason" TEXT,
        "created_at" TIMESTAMP NOT NULL DEFAULT NOW(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT NOW(),
        "deleted_at" TIMESTAMP
      )
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX "idx_wx_exchanges_exchange_no" ON "wx_exchanges" ("exchange_no")
    `);
    await queryRunner.query(`
      CREATE INDEX "idx_wx_exchanges_vendor_id" ON "wx_exchanges" ("vendor_id")
    `);
    await queryRunner.query(`
      CREATE INDEX "idx_wx_exchanges_status" ON "wx_exchanges" ("status")
    `);

    // 2. wx_exchange_items
    await queryRunner.query(`
      CREATE TABLE "wx_exchange_items" (
        "id" UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        "exchange_id" UUID NOT NULL REFERENCES "wx_exchanges"("id"),
        "material_id" UUID REFERENCES "materials"("id"),
        "product_name" VARCHAR(200) NOT NULL,
        "points" INT NOT NULL,
        "quantity" INT NOT NULL DEFAULT 1,
        "created_at" TIMESTAMP NOT NULL DEFAULT NOW()
      )
    `);
    await queryRunner.query(`
      CREATE INDEX "idx_wx_exchange_items_exchange_id" ON "wx_exchange_items" ("exchange_id")
    `);
    await queryRunner.query(`
      CREATE INDEX "idx_wx_exchange_items_material_id" ON "wx_exchange_items" ("material_id")
    `);

    // 3. wx_policies
    await queryRunner.query(`
      CREATE TABLE "wx_policies" (
        "id" UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        "policy_no" VARCHAR(32) NOT NULL,
        "sale_order_id" UUID REFERENCES "sales"("id"),
        "vendor_id" UUID NOT NULL REFERENCES "vendors"("id"),
        "material_id" UUID REFERENCES "materials"("id"),
        "material_code" VARCHAR(64),
        "material_name" VARCHAR(200),
        "category_name" VARCHAR(100),
        "weight" NUMERIC(12,4),
        "sale_price" NUMERIC(12,2),
        "purchase_date" DATE,
        "warranty_period" INT NOT NULL DEFAULT 12,
        "warranty_terms" TEXT,
        "warranty_expiry" DATE,
        "qr_code_url" TEXT,
        "verify_url" TEXT,
        "status" VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',
        "void_reason" TEXT,
        "voided_by" UUID,
        "voided_at" TIMESTAMP,
        "created_at" TIMESTAMP NOT NULL DEFAULT NOW(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT NOW()
      )
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX "idx_wx_policies_policy_no" ON "wx_policies" ("policy_no")
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX "idx_wx_policies_sale_order_id" ON "wx_policies" ("sale_order_id") WHERE sale_order_id IS NOT NULL
    `);
    await queryRunner.query(`
      CREATE INDEX "idx_wx_policies_vendor_id" ON "wx_policies" ("vendor_id")
    `);
    await queryRunner.query(`
      CREATE INDEX "idx_wx_policies_material_id" ON "wx_policies" ("material_id")
    `);
    await queryRunner.query(`
      CREATE INDEX "idx_wx_policies_status" ON "wx_policies" ("status")
    `);

    // 4. mobile_binds
    await queryRunner.query(`
      CREATE TABLE "mobile_binds" (
        "id" UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        "openid" VARCHAR(100) NOT NULL,
        "phone" VARCHAR(20) NOT NULL,
        "vendor_id" UUID REFERENCES "vendors"("id"),
        "status" VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',
        "bind_at" TIMESTAMP NOT NULL DEFAULT NOW(),
        "unbind_at" TIMESTAMP,
        "created_at" TIMESTAMP NOT NULL DEFAULT NOW(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT NOW()
      )
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX "idx_mobile_binds_openid" ON "mobile_binds" ("openid")
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX "idx_mobile_binds_phone" ON "mobile_binds" ("phone")
    `);
    await queryRunner.query(`
      CREATE INDEX "idx_mobile_binds_vendor_id" ON "mobile_binds" ("vendor_id")
    `);
    await queryRunner.query(`
      CREATE INDEX "idx_mobile_binds_status" ON "mobile_binds" ("status")
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_mobile_binds_status"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_mobile_binds_vendor_id"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_mobile_binds_phone"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_mobile_binds_openid"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "mobile_binds"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_wx_policies_status"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_wx_policies_material_id"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_wx_policies_vendor_id"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_wx_policies_sale_order_id"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_wx_policies_policy_no"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "wx_policies"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_wx_exchange_items_material_id"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_wx_exchange_items_exchange_id"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "wx_exchange_items"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_wx_exchanges_status"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_wx_exchanges_vendor_id"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_wx_exchanges_exchange_no"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "wx_exchanges"`);
  }
}
