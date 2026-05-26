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
