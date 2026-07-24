import { QueryRunner } from 'typeorm';

interface RoleSeed {
  name: string;
  code: string;
  description: string;
}

const roles: RoleSeed[] = [
  {
    name: '超级管理员',
    code: 'super_admin',
    description: '系统超级管理员，拥有所有权限',
  },
  {
    name: '系统管理员',
    code: 'system_admin',
    description: '系统日常管理，用户和角色管理',
  },
  {
    name: '采购员',
    code: 'purchaser',
    description: '负责采购订单和入库管理',
  },
  {
    name: '销售员',
    code: 'salesperson',
    description: '负责销售和客户管理',
  },
  {
    name: '仓管员',
    code: 'warehouse_keeper',
    description: '负责库存管理和盘点',
  },
  {
    name: '财务员',
    code: 'finance_staff',
    description: '负责财务和收款管理',
  },
];

export async function seedRoles(queryRunner: QueryRunner): Promise<void> {
  for (const role of roles) {
    await queryRunner.query(
      `INSERT INTO "roles" ("name", "code", "description", "status")
       VALUES ($1, $2, $3, 'active')
       ON CONFLICT ("code") DO NOTHING`,
      [role.name, role.code, role.description],
    );
  }

  console.log(`  Seeded ${roles.length} roles`);
}

export async function seedRolePermissions(queryRunner: QueryRunner): Promise<void> {
  const matrix: Record<string, string[]> = {
    warehouse_keeper: [
      'base:warehouse:view',
      'base:warehouse:create',
      'base:warehouse:update',
      'base:warehouse:delete',
    ],
    system_admin: [
      'base:category:view',
      'base:style:view',
      'base:vendor:view',
      'base:warehouse:view',
      'base:warehouse:create',
      'base:warehouse:update',
      'base:warehouse:delete',
      'base:config:view',
    ],
    purchaser: [
      'base:warehouse:view',
      'purchase:order:view',
      'purchase:order:create',
      'purchase:order:update',
      'purchase:order:delete',
      'inbound:order:view',
    ],
    salesperson: [
      'sale:order:view',
      'sale:order:create',
      'sale:order:update',
      'sale:order:delete',
      'sale:payment:add',
      'base:warehouse:view',
    ],
    finance_staff: [
      'finance:charge:view',
      'finance:receivable:view',
      'finance:payable:view',
      'finance:transaction:view',
      'base:warehouse:view',
    ],
  };

  for (const [roleCode, permissionCodes] of Object.entries(matrix)) {
    for (const code of permissionCodes) {
      await queryRunner.query(
        `INSERT INTO role_permissions (role_id, permission_id)
         SELECT r.id, p.id FROM roles r, permissions p
         WHERE r.code = $1 AND p.code = $2
         ON CONFLICT DO NOTHING`,
        [roleCode, code],
      );
    }
  }

  console.log(`  Seeded role-permission matrix for ${Object.keys(matrix).length} roles`);
}
