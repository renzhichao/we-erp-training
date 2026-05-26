import { MigrationInterface, QueryRunner } from 'typeorm';

export class Migration1700000000015 implements MigrationInterface {
  name = 'Migration1700000000015';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "materials" (
        "id" UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        "mater_code" VARCHAR(30) NOT NULL UNIQUE,
        "name" VARCHAR(100) NOT NULL,
        "category_id" UUID NOT NULL REFERENCES "categories"("id"),
        "style_id" UUID NULL REFERENCES "styles"("id"),
        "warehouse_id" UUID NOT NULL REFERENCES "warehouses"("id"),
        "status" VARCHAR(20) NOT NULL DEFAULT 'in_stock',
        "weight" NUMERIC(10,3),
        "purity" VARCHAR(20),
        "color" VARCHAR(20),
        "size" VARCHAR(20),
        "cost_price" NUMERIC(12,2),
        "sale_price" NUMERIC(12,2),
        "barcode" VARCHAR(50),
        "ext_data" JSONB,
        "inbound_date" DATE,
        "source_type" VARCHAR(20),
        "source_id" UUID,
        "version" INT NOT NULL DEFAULT 1,
        "created_at" TIMESTAMP NOT NULL DEFAULT NOW(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT NOW(),
        "deleted_at" TIMESTAMP NULL
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "stock_logs" (
        "id" UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        "material_id" UUID NOT NULL REFERENCES "materials"("id"),
        "action" VARCHAR(30) NOT NULL,
        "quantity" INT NOT NULL DEFAULT 0,
        "before_status" VARCHAR(20),
        "after_status" VARCHAR(20),
        "order_type" VARCHAR(30),
        "order_id" UUID,
        "order_no" VARCHAR(20),
        "warehouse_id" UUID NULL REFERENCES "warehouses"("id"),
        "operator_id" UUID,
        "remark" TEXT,
        "created_at" TIMESTAMP NOT NULL DEFAULT NOW()
      )
    `);

    await queryRunner.query(`
      CREATE INDEX "idx_materials_mater_code" ON "materials" ("mater_code")
    `);
    await queryRunner.query(`
      CREATE INDEX "idx_materials_category_id" ON "materials" ("category_id")
    `);
    await queryRunner.query(`
      CREATE INDEX "idx_materials_style_id" ON "materials" ("style_id")
    `);
    await queryRunner.query(`
      CREATE INDEX "idx_materials_warehouse_id" ON "materials" ("warehouse_id")
    `);
    await queryRunner.query(`
      CREATE INDEX "idx_materials_status" ON "materials" ("status")
    `);
    await queryRunner.query(`
      CREATE INDEX "idx_materials_barcode" ON "materials" ("barcode")
    `);
    await queryRunner.query(`
      CREATE INDEX "idx_stock_logs_material_id" ON "stock_logs" ("material_id")
    `);
    await queryRunner.query(`
      CREATE INDEX "idx_stock_logs_action" ON "stock_logs" ("action")
    `);
    await queryRunner.query(`
      CREATE INDEX "idx_stock_logs_created_at" ON "stock_logs" ("created_at")
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_stock_logs_created_at"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_stock_logs_action"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_stock_logs_material_id"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_materials_barcode"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_materials_status"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_materials_warehouse_id"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_materials_style_id"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_materials_category_id"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_materials_mater_code"`);
    await queryRunner.query(`DROP TABLE "stock_logs"`);
    await queryRunner.query(`DROP TABLE "materials"`);
  }
}
