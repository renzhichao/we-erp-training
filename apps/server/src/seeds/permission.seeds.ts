import { QueryRunner } from 'typeorm';

interface PermissionSeed {
  code: string;
  name: string;
  module: string;
  type: string;
}

const permissions: PermissionSeed[] = [
  // Auth module
  { code: 'auth:login', name: '登录', module: 'auth', type: 'api' },
  { code: 'auth:refresh', name: '刷新令牌', module: 'auth', type: 'api' },
  { code: 'auth:profile', name: '个人信息', module: 'auth', type: 'api' },

  // System - Dashboard
  { code: 'dashboard:view', name: '查看仪表盘', module: 'dashboard', type: 'menu' },

  // System - Users
  { code: 'system:user:view', name: '查看用户', module: 'system', type: 'menu' },
  { code: 'system:user:create', name: '创建用户', module: 'system', type: 'button' },
  { code: 'system:user:update', name: '编辑用户', module: 'system', type: 'button' },
  { code: 'system:user:delete', name: '删除用户', module: 'system', type: 'button' },
  { code: 'system:user:reset-password', name: '重置密码', module: 'system', type: 'button' },
  { code: 'system:user:toggle-status', name: '启禁用用户', module: 'system', type: 'button' },
  { code: 'system:user:export', name: '导出用户', module: 'system', type: 'button' },
  { code: 'system:user:import', name: '导入用户', module: 'system', type: 'button' },

  // System - Roles
  { code: 'system:role:view', name: '查看角色', module: 'system', type: 'menu' },
  { code: 'system:role:create', name: '创建角色', module: 'system', type: 'button' },
  { code: 'system:role:update', name: '编辑角色', module: 'system', type: 'button' },
  { code: 'system:role:delete', name: '删除角色', module: 'system', type: 'button' },
  { code: 'system:role:assign-permissions', name: '分配权限', module: 'system', type: 'button' },

  // System - Organizations
  { code: 'system:org:view', name: '查看组织', module: 'system', type: 'menu' },
  { code: 'system:org:create', name: '创建组织', module: 'system', type: 'button' },
  { code: 'system:org:update', name: '编辑组织', module: 'system', type: 'button' },
  { code: 'system:org:delete', name: '删除组织', module: 'system', type: 'button' },

  // System - Audit logs
  { code: 'system:audit-log:view', name: '查看审计日志', module: 'system', type: 'menu' },
  { code: 'system:audit-log:export', name: '导出审计日志', module: 'system', type: 'button' },

  // System - Login logs
  { code: 'system:login-log:view', name: '查看登录日志', module: 'system', type: 'menu' },
  { code: 'system:login-log:export', name: '导出登录日志', module: 'system', type: 'button' },

  // System - Permissions
  { code: 'system:permission:view', name: '查看权限', module: 'system', type: 'menu' },

  // Base - Categories
  { code: 'base:category:view', name: '查看分类', module: 'base', type: 'menu' },
  { code: 'base:category:create', name: '创建分类', module: 'base', type: 'button' },
  { code: 'base:category:update', name: '编辑分类', module: 'base', type: 'button' },
  { code: 'base:category:delete', name: '删除分类', module: 'base', type: 'button' },
  { code: 'base:category:export', name: '导出分类', module: 'base', type: 'button' },
  { code: 'base:category:import', name: '导入分类', module: 'base', type: 'button' },

  // Base - Styles
  { code: 'base:style:view', name: '查看款式', module: 'base', type: 'menu' },
  { code: 'base:style:create', name: '创建款式', module: 'base', type: 'button' },
  { code: 'base:style:update', name: '编辑款式', module: 'base', type: 'button' },
  { code: 'base:style:delete', name: '删除款式', module: 'base', type: 'button' },
  { code: 'base:style:export', name: '导出款式', module: 'base', type: 'button' },
  { code: 'base:style:import', name: '导入款式', module: 'base', type: 'button' },

  // Base - Vendors
  { code: 'base:vendor:view', name: '查看客商', module: 'base', type: 'menu' },
  { code: 'base:vendor:create', name: '创建客商', module: 'base', type: 'button' },
  { code: 'base:vendor:update', name: '编辑客商', module: 'base', type: 'button' },
  { code: 'base:vendor:delete', name: '删除客商', module: 'base', type: 'button' },
  { code: 'base:vendor:export', name: '导出客商', module: 'base', type: 'button' },
  { code: 'base:vendor:import', name: '导入客商', module: 'base', type: 'button' },

  // Base - Configs
  { code: 'base:config:view', name: '查看配置', module: 'base', type: 'menu' },
  { code: 'base:config:update', name: '编辑配置', module: 'base', type: 'button' },

  // Base - Warehouses
  { code: 'base:warehouse:view', name: '查看仓库', module: 'base', type: 'menu' },
  { code: 'base:warehouse:create', name: '创建仓库', module: 'base', type: 'button' },
  { code: 'base:warehouse:update', name: '编辑仓库', module: 'base', type: 'button' },
  { code: 'base:warehouse:delete', name: '删除仓库', module: 'base', type: 'button' },

  // Purchase
  { code: 'purchase:order:view', name: '查看采购单', module: 'purchase', type: 'menu' },
  { code: 'purchase:order:create', name: '创建采购单', module: 'purchase', type: 'button' },
  { code: 'purchase:order:update', name: '编辑采购单', module: 'purchase', type: 'button' },
  { code: 'purchase:order:delete', name: '删除采购单', module: 'purchase', type: 'button' },
  { code: 'purchase:order:confirm', name: '确认采购单', module: 'purchase', type: 'button' },
  { code: 'purchase:order:close', name: '关闭采购单', module: 'purchase', type: 'button' },
  { code: 'purchase:order:export', name: '导出采购单', module: 'purchase', type: 'button' },
  { code: 'purchase:order:import', name: '导入采购单', module: 'purchase', type: 'button' },

  // Inbound
  { code: 'inbound:order:view', name: '查看入库单', module: 'inbound', type: 'menu' },
  { code: 'inbound:order:create', name: '创建入库单', module: 'inbound', type: 'button' },
  { code: 'inbound:order:update', name: '编辑入库单', module: 'inbound', type: 'button' },
  { code: 'inbound:order:delete', name: '删除入库单', module: 'inbound', type: 'button' },
  { code: 'inbound:order:confirm', name: '确认入库单', module: 'inbound', type: 'button' },
  { code: 'inbound:order:export', name: '导出入库单', module: 'inbound', type: 'button' },

  // Inventory
  { code: 'inventory:material:view', name: '查看饰品库存', module: 'inventory', type: 'menu' },
  { code: 'inventory:material:create', name: '创建饰品', module: 'inventory', type: 'button' },
  { code: 'inventory:material:update', name: '编辑饰品', module: 'inventory', type: 'button' },
  { code: 'inventory:material:delete', name: '删除饰品', module: 'inventory', type: 'button' },
  { code: 'inventory:material:export', name: '导出饰品', module: 'inventory', type: 'button' },
  { code: 'inventory:material:import', name: '导入饰品', module: 'inventory', type: 'button' },
  { code: 'inventory:material:search', name: '搜索饰品', module: 'inventory', type: 'button' },
  { code: 'inventory:material:trace', name: '饰品追溯', module: 'inventory', type: 'button' },
  { code: 'inventory:material:batch-price', name: '批量调价', module: 'inventory', type: 'button' },
  { code: 'inventory:material:batch-transfer', name: '批量调仓', module: 'inventory', type: 'button' },
  { code: 'inventory:material:batch-status', name: '批量状态变更', module: 'inventory', type: 'button' },

  // Inventory - Stock log
  { code: 'inventory:stock-log:view', name: '查看库存日志', module: 'inventory', type: 'menu' },
  { code: 'inventory:stock-log:export', name: '导出库存日志', module: 'inventory', type: 'button' },

  // Inventory - Check (盘点)
  { code: 'inventory:check:view', name: '查看盘点', module: 'inventory', type: 'menu' },

  // Sale
  { code: 'sale:order:view', name: '查看销售单', module: 'sale', type: 'menu' },
  { code: 'sale:order:create', name: '创建销售单', module: 'sale', type: 'button' },
  { code: 'sale:order:update', name: '编辑销售单', module: 'sale', type: 'button' },
  { code: 'sale:order:delete', name: '删除销售单', module: 'sale', type: 'button' },
  { code: 'sale:order:confirm', name: '确认销售单', module: 'sale', type: 'button' },
  { code: 'sale:order:cancel', name: '取消销售单', module: 'sale', type: 'button' },
  { code: 'sale:order:export', name: '导出销售单', module: 'sale', type: 'button' },
  { code: 'sale:payment:add', name: '添加收款', module: 'sale', type: 'button' },

  // Finance
  { code: 'finance:charge:view', name: '查看费用', module: 'finance', type: 'menu' },
  { code: 'finance:charge:create', name: '创建费用', module: 'finance', type: 'button' },
  { code: 'finance:charge:update', name: '编辑费用', module: 'finance', type: 'button' },
  { code: 'finance:charge:delete', name: '删除费用', module: 'finance', type: 'button' },
  { code: 'finance:charge:export', name: '导出费用', module: 'finance', type: 'button' },
  { code: 'finance:receivable:view', name: '应收查看', module: 'finance', type: 'menu' },
  { code: 'finance:payable:view', name: '应付查看', module: 'finance', type: 'menu' },
  { code: 'finance:transaction:view', name: '交易查看', module: 'finance', type: 'menu' },

  // Outbound
  { code: 'outbound:lend:view', name: '借出查看', module: 'outbound', type: 'menu' },
  { code: 'outbound:modify:view', name: '改款查看', module: 'outbound', type: 'menu' },
  { code: 'outbound:dispose:view', name: '处置查看', module: 'outbound', type: 'menu' },

  // Report
  { code: 'report:purchase:view', name: '查看采购报表', module: 'report', type: 'menu' },
  { code: 'report:purchase:export', name: '导出采购报表', module: 'report', type: 'button' },
  { code: 'report:sales-detail:view', name: '销售明细报表', module: 'report', type: 'menu' },
  { code: 'report:sales-monthly:view', name: '月度销售报表', module: 'report', type: 'menu' },
  { code: 'report:sales-category:view', name: '销售分类报表', module: 'report', type: 'menu' },
  { code: 'report:inventory-summary:view', name: '库存汇总报表', module: 'report', type: 'menu' },
  { code: 'report:flow-records:view', name: '流水记录报表', module: 'report', type: 'menu' },
  { code: 'report:receivables-analysis:view', name: '应收分析报表', module: 'report', type: 'menu' },
  { code: 'report:cashflow:view', name: '现金流报表', module: 'report', type: 'menu' },
];

export async function seedPermissions(
  queryRunner: QueryRunner,
): Promise<void> {
  for (let i = 0; i < permissions.length; i++) {
    const perm = permissions[i];
    await queryRunner.query(
      `INSERT INTO "permissions" ("code", "name", "module", "type", "sort_order")
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT ("code") DO NOTHING`,
      [perm.code, perm.name, perm.module, perm.type, i + 1],
    );
  }

  console.log(`  Seeded ${permissions.length} permissions`);
}
