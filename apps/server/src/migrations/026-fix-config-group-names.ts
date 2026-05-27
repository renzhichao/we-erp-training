import { MigrationInterface, QueryRunner } from 'typeorm';

export class FixConfigGroupNames026 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    const renames: [string, string][] = [
      ['company', 'company_info'],
      ['business', 'business_rules'],
      ['finance', 'finance_settings'],
      ['system', 'system_params'],
    ];

    for (const [oldName, newName] of renames) {
      await queryRunner.query(
        `UPDATE "configs" SET "group_name" = $1 WHERE "group_name" = $2`,
        [newName, oldName],
      );
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    const renames: [string, string][] = [
      ['company_info', 'company'],
      ['business_rules', 'business'],
      ['finance_settings', 'finance'],
      ['system_params', 'system'],
    ];

    for (const [oldName, newName] of renames) {
      await queryRunner.query(
        `UPDATE "configs" SET "group_name" = $1 WHERE "group_name" = $2`,
        [newName, oldName],
      );
    }
  }
}
