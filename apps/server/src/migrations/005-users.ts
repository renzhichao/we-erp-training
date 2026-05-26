import { MigrationInterface, QueryRunner } from 'typeorm';

export class Migration1700000000005 implements MigrationInterface {
  name = 'Migration1700000000005';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "users" (
        "id" UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        "username" VARCHAR(50) NOT NULL UNIQUE,
        "password" VARCHAR(255) NOT NULL,
        "real_name" VARCHAR(50),
        "phone" VARCHAR(20),
        "email" VARCHAR(100),
        "avatar" VARCHAR(500),
        "org_id" UUID NULL REFERENCES "organizations"("id"),
        "status" VARCHAR(20) NOT NULL DEFAULT 'active',
        "last_login_at" TIMESTAMP,
        "last_login_ip" VARCHAR(50),
        "login_fail_count" INT NOT NULL DEFAULT 0,
        "locked_until" TIMESTAMP,
        "created_at" TIMESTAMP NOT NULL DEFAULT NOW(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT NOW(),
        "deleted_at" TIMESTAMP NULL
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "user_roles" (
        "user_id" UUID NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
        "role_id" UUID NOT NULL REFERENCES "roles"("id") ON DELETE CASCADE,
        PRIMARY KEY ("user_id", "role_id")
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "role_permissions" (
        "role_id" UUID NOT NULL REFERENCES "roles"("id") ON DELETE CASCADE,
        "permission_id" UUID NOT NULL REFERENCES "permissions"("id") ON DELETE CASCADE,
        PRIMARY KEY ("role_id", "permission_id")
      )
    `);

    await queryRunner.query(`
      CREATE INDEX "idx_users_username" ON "users" ("username")
    `);
    await queryRunner.query(`
      CREATE INDEX "idx_users_org_id" ON "users" ("org_id")
    `);
    await queryRunner.query(`
      CREATE INDEX "idx_users_status" ON "users" ("status")
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "role_permissions"`);
    await queryRunner.query(`DROP TABLE "user_roles"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_users_status"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_users_org_id"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_users_username"`);
    await queryRunner.query(`DROP TABLE "users"`);
  }
}
