import * as bcrypt from 'bcrypt';
import { QueryRunner } from 'typeorm';

export async function seedUsers(queryRunner: QueryRunner): Promise<void> {
  const passwordHash = await bcrypt.hash('Admin@123', 10);

  const userResult = await queryRunner.query(
    `INSERT INTO "users" ("username", "password", "real_name", "status")
     VALUES ($1, $2, $3, 'active')
     ON CONFLICT ("username") DO UPDATE SET "password" = EXCLUDED."password"
     RETURNING "id"`,
    ['admin', passwordHash, '系统管理员'],
  );
  const userId = userResult[0].id;

  // Assign super_admin role
  const roleResult = await queryRunner.query(
    `SELECT "id" FROM "roles" WHERE "code" = $1`,
    ['super_admin'],
  );

  if (roleResult.length > 0) {
    await queryRunner.query(
      `INSERT INTO "user_roles" ("user_id", "role_id") VALUES ($1, $2)
       ON CONFLICT DO NOTHING`,
      [userId, roleResult[0].id],
    );
  }

  // Assign all permissions to super_admin role
  if (roleResult.length > 0) {
    const allPermissions = await queryRunner.query(
      `SELECT "id" FROM "permissions"`,
    );
    for (const perm of allPermissions) {
      await queryRunner.query(
        `INSERT INTO "role_permissions" ("role_id", "permission_id") VALUES ($1, $2)
         ON CONFLICT DO NOTHING`,
        [roleResult[0].id, perm.id],
      );
    }
  }

  console.log('  Seeded admin user with super_admin role and all permissions');
}
