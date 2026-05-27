import { QueryRunner } from 'typeorm';

interface ConfigSeed {
  key: string;
  value: string;
  group_name: string;
  label: string;
  type: string;
  sort_order: number;
  options?: Record<string, unknown>;
}

const configs: ConfigSeed[] = [
  // Company info group
  {
    key: 'company_name',
    value: '示例珠宝公司',
    group_name: 'company_info',
    label: '公司名称',
    type: 'text',
    sort_order: 1,
  },
  {
    key: 'company_address',
    value: '',
    group_name: 'company_info',
    label: '公司地址',
    type: 'text',
    sort_order: 2,
  },
  {
    key: 'company_phone',
    value: '',
    group_name: 'company_info',
    label: '公司电话',
    type: 'text',
    sort_order: 3,
  },

  // Business rules group
  {
    key: 'default_currency',
    value: 'CNY',
    group_name: 'business_rules',
    label: '默认币种',
    type: 'select',
    sort_order: 1,
    options: {
      choices: [
        { label: '人民币 (CNY)', value: 'CNY' },
        { label: '美元 (USD)', value: 'USD' },
        { label: '港币 (HKD)', value: 'HKD' },
      ],
    },
  },
  {
    key: 'tax_rate',
    value: '13',
    group_name: 'business_rules',
    label: '税率 (%)',
    type: 'number',
    sort_order: 2,
  },
  {
    key: 'points_rate',
    value: '1',
    group_name: 'business_rules',
    label: '积分比率 (每消费1元获得积分)',
    type: 'number',
    sort_order: 3,
  },
  {
    key: 'points_expire_days',
    value: '365',
    group_name: 'business_rules',
    label: '积分有效期 (天)',
    type: 'number',
    sort_order: 4,
  },
  {
    key: 'points_expire_months',
    value: '24',
    group_name: 'business_rules',
    label: '积分过期月数',
    type: 'number',
    sort_order: 5,
  },

  // Finance settings group
  {
    key: 'payment_methods',
    value: '["cash","wechat","alipay","card","other"]',
    group_name: 'finance_settings',
    label: '支付方式',
    type: 'json',
    sort_order: 1,
  },

  // Print templates group
  {
    key: 'default_print_copies',
    value: '1',
    group_name: 'print_templates',
    label: '默认打印份数',
    type: 'number',
    sort_order: 1,
  },
  {
    key: 'print_paper_size',
    value: 'A4',
    group_name: 'print_templates',
    label: '打印纸张大小',
    type: 'select',
    sort_order: 2,
    options: {
      choices: [
        { label: 'A4', value: 'A4' },
        { label: 'A5', value: 'A5' },
        { label: '热敏纸 (80mm)', value: 'thermal_80' },
        { label: '热敏纸 (58mm)', value: 'thermal_58' },
      ],
    },
  },
  {
    key: 'print_show_footer',
    value: 'true',
    group_name: 'print_templates',
    label: '打印显示页脚',
    type: 'boolean',
    sort_order: 3,
  },

  // Label settings group
  {
    key: 'label_template',
    value: 'default',
    group_name: 'label_settings',
    label: '标签模板',
    type: 'select',
    sort_order: 1,
    options: {
      choices: [
        { label: '默认模板', value: 'default' },
        { label: '精简模板', value: 'simple' },
        { label: '详细模板', value: 'detailed' },
      ],
    },
  },
  {
    key: 'label_width',
    value: '40',
    group_name: 'label_settings',
    label: '标签宽度 (mm)',
    type: 'number',
    sort_order: 2,
  },
  {
    key: 'label_height',
    value: '30',
    group_name: 'label_settings',
    label: '标签高度 (mm)',
    type: 'number',
    sort_order: 3,
  },
  {
    key: 'label_show_price',
    value: 'true',
    group_name: 'label_settings',
    label: '标签显示价格',
    type: 'boolean',
    sort_order: 4,
  },

  // System params group
  {
    key: 'upload_max_size',
    value: '10485760',
    group_name: 'system_params',
    label: '上传文件最大大小 (字节)',
    type: 'number',
    sort_order: 1,
  },
  {
    key: 'upload_allowed_types',
    value: '[".jpg",".jpeg",".png",".gif",".pdf",".xlsx",".xls"]',
    group_name: 'system_params',
    label: '允许上传的文件类型',
    type: 'json',
    sort_order: 2,
  },
  {
    key: 'login_max_fail_count',
    value: '5',
    group_name: 'system_params',
    label: '登录最大失败次数',
    type: 'number',
    sort_order: 3,
  },
  {
    key: 'login_lock_minutes',
    value: '30',
    group_name: 'system_params',
    label: '锁定时长 (分钟)',
    type: 'number',
    sort_order: 4,
  },
  {
    key: 'token_expire_minutes',
    value: '15',
    group_name: 'system_params',
    label: 'Token过期时间 (分钟)',
    type: 'number',
    sort_order: 5,
  },
  {
    key: 'refresh_token_expire_days',
    value: '7',
    group_name: 'system_params',
    label: '刷新Token过期时间 (天)',
    type: 'number',
    sort_order: 6,
  },
  {
    key: 'sms_enabled',
    value: 'false',
    group_name: 'system_params',
    label: '短信功能启用',
    type: 'boolean',
    sort_order: 7,
  },

  // WeChat group (kept for backend use, no frontend tab yet)
  {
    key: 'wechat_app_id',
    value: '',
    group_name: 'wechat',
    label: '微信小程序 AppID',
    type: 'text',
    sort_order: 1,
  },
  {
    key: 'wechat_app_secret',
    value: '',
    group_name: 'wechat',
    label: '微信小程序 AppSecret',
    type: 'text',
    sort_order: 2,
  },
  {
    key: 'wechat_mch_id',
    value: '',
    group_name: 'wechat',
    label: '微信支付商户号',
    type: 'text',
    sort_order: 3,
  },
  {
    key: 'wechat_mch_key',
    value: '',
    group_name: 'wechat',
    label: '微信支付 API 密钥',
    type: 'text',
    sort_order: 4,
  },
  {
    key: 'wechat_notify_url',
    value: '',
    group_name: 'wechat',
    label: '微信支付回调 URL',
    type: 'text',
    sort_order: 5,
  },
];

export async function seedConfigs(queryRunner: QueryRunner): Promise<void> {
  for (const cfg of configs) {
    await queryRunner.query(
      `INSERT INTO "configs" ("key", "value", "group_name", "label", "type", "options", "sort_order")
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       ON CONFLICT ("key") DO NOTHING`,
      [
        cfg.key,
        cfg.value,
        cfg.group_name,
        cfg.label,
        cfg.type,
        cfg.options ? JSON.stringify(cfg.options) : null,
        cfg.sort_order,
      ],
    );
  }

  console.log(`  Seeded ${configs.length} system configs`);
}
