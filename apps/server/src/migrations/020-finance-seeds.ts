import { MigrationInterface, QueryRunner } from 'typeorm';

export class Migration1700000000020 implements MigrationInterface {
  name = 'Migration1700000000020';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      INSERT INTO "configs" ("key", "value", "group_name", "label", "type", "sort_order", "remark")
      VALUES
        ('finance_default_currency', 'CNY', 'finance', '默认币种', 'string', 1, '财务模块默认货币'),
        ('finance_overdue_days', '30', 'finance', '逾期判断天数', 'number', 2, '应收逾期判断天数'),
        ('finance_tax_rate', '13', 'finance', '默认税率', 'number', 3, '默认税率百分比'),
        ('finance_revenue_account', '主营业务收入', 'finance', '收入科目', 'string', 4, '收入会计科目'),
        ('finance_cost_account', '主营业务成本', 'finance', '成本科目', 'string', 5, '成本会计科目'),
        ('finance_enable_auto_receivable', 'true', 'finance', '自动生成应收', 'boolean', 6, '销售确认时自动生成应收'),
        ('finance_enable_auto_payable', 'true', 'finance', '自动生成应付', 'boolean', 7, '入库确认时自动生成应付')
      ON CONFLICT ("key") DO NOTHING
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DELETE FROM "configs" WHERE "group_name" = 'finance'
    `);
  }
}
