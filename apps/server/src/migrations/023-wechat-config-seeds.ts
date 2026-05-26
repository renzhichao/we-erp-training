import { MigrationInterface, QueryRunner } from 'typeorm';

export class Migration1700000000023 implements MigrationInterface {
  name = 'Migration1700000000023';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      INSERT INTO "configs" ("key", "value", "group_name", "label", "type", "sort_order")
      VALUES
        ('wechat_app_id', '', 'wechat', '微信小程序 AppID', 'text', 1),
        ('wechat_app_secret', '', 'wechat', '微信小程序 AppSecret', 'text', 2),
        ('wechat_mch_id', '', 'wechat', '微信支付商户号', 'text', 3),
        ('wechat_mch_key', '', 'wechat', '微信支付 API 密钥', 'text', 4),
        ('wechat_notify_url', '', 'wechat', '微信支付回调 URL', 'text', 5),
        ('points_expire_months', '24', 'business', '积分过期月数', 'number', 5),
        ('sms_enabled', 'false', 'system', '短信功能启用', 'boolean', 7)
      ON CONFLICT ("key") DO NOTHING
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DELETE FROM "configs" WHERE "key" IN (
        'wechat_app_id',
        'wechat_app_secret',
        'wechat_mch_id',
        'wechat_mch_key',
        'wechat_notify_url',
        'points_expire_months',
        'sms_enabled'
      )
    `);
  }
}
