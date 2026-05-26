import { QueryRunner } from 'typeorm';

interface LabelSeed {
  name: string;
  type: string;
  contentTemplate: string;
  variables: Record<string, string>;
  width: number;
  height: number;
  orientation: string;
  remark: string;
}

const labels: LabelSeed[] = [
  {
    name: '标准吊牌',
    type: 'hang_tag',
    contentTemplate:
      '饰品编码: {{mater_code}}\n名称: {{mater_name}}\n类别: {{category}}\n重量: {{weight}}g\n售价: ¥{{price}}\n条码: {{barcode}}',
    variables: {
      mater_code: '饰品编码',
      mater_name: '名称',
      category: '类别',
      weight: '重量(g)',
      price: '价格',
      barcode: '条码',
    },
    width: 50,
    height: 80,
    orientation: 'portrait',
    remark: '标准吊牌标签，用于悬挂在饰品上',
  },
  {
    name: '价格标签',
    type: 'price_tag',
    contentTemplate: '¥{{price}}\n{{mater_name}}',
    variables: {
      price: '价格',
      mater_name: '名称',
    },
    width: 30,
    height: 50,
    orientation: 'portrait',
    remark: '价格标签，突出显示价格',
  },
  {
    name: '条码标签',
    type: 'barcode',
    contentTemplate: '{{mater_code}}\n{{barcode}}',
    variables: {
      mater_code: '饰品编码',
      barcode: '条码',
    },
    width: 60,
    height: 30,
    orientation: 'landscape',
    remark: '条码标签，用于扫码识别',
  },
  {
    name: '证书标签',
    type: 'certificate',
    contentTemplate:
      '饰品编码: {{mater_code}}\n名称: {{mater_name}}\n证书号: {{barcode}}\n重量: {{weight}}g\n价格: ¥{{price}}',
    variables: {
      mater_code: '饰品编码',
      mater_name: '名称',
      barcode: '证书号',
      weight: '重量(g)',
      price: '价格',
    },
    width: 80,
    height: 100,
    orientation: 'portrait',
    remark: '证书标签，用于鉴定证书',
  },
  {
    name: '包装标签',
    type: 'package',
    contentTemplate:
      '饰品编码: {{mater_code}}\n名称: {{mater_name}}\n重量: {{weight}}g\n价格: ¥{{price}}\n包装日期: {{remark}}',
    variables: {
      mater_code: '饰品编码',
      mater_name: '名称',
      weight: '重量(g)',
      price: '价格',
      remark: '包装日期',
    },
    width: 70,
    height: 90,
    orientation: 'portrait',
    remark: '包装标签，贴在包装盒上',
  },
  {
    name: '入库标签',
    type: 'inbound',
    contentTemplate:
      '饰品编码: {{mater_code}}\n名称: {{mater_name}}\n入库日期: {{remark}}\n仓库: {{warehouse}}\n重量: {{weight}}g',
    variables: {
      mater_code: '饰品编码',
      mater_name: '名称',
      remark: '入库日期',
      warehouse: '仓库',
      weight: '重量(g)',
    },
    width: 60,
    height: 80,
    orientation: 'portrait',
    remark: '入库标签，记录入库信息',
  },
  {
    name: '出库标签',
    type: 'outbound',
    contentTemplate:
      '饰品编码: {{mater_code}}\n名称: {{mater_name}}\n出库日期: {{remark}}\n客户: {{vendor}}\n重量: {{weight}}g',
    variables: {
      mater_code: '饰品编码',
      mater_name: '名称',
      remark: '出库日期',
      vendor: '客户',
      weight: '重量(g)',
    },
    width: 60,
    height: 80,
    orientation: 'portrait',
    remark: '出库标签，记录出库信息',
  },
  {
    name: '盘点标签',
    type: 'stock_check',
    contentTemplate:
      '饰品编码: {{mater_code}}\n名称: {{mater_name}}\n盘点日期: {{remark}}\n盘点人: {{style}}\n状态: {{status}}',
    variables: {
      mater_code: '饰品编码',
      mater_name: '名称',
      remark: '盘点日期',
      style: '盘点人',
      status: '状态',
    },
    width: 60,
    height: 80,
    orientation: 'portrait',
    remark: '盘点标签，用于库存盘点',
  },
];

export async function seedLabels(queryRunner: QueryRunner): Promise<void> {
  for (const label of labels) {
    await queryRunner.query(
      `INSERT INTO "labels" ("name", "type", "content_template", "variables", "width", "height", "orientation", "status", "remark")
       VALUES ($1, $2, $3, $4, $5, $6, $7, 'active', $8)
       ON CONFLICT DO NOTHING`,
      [
        label.name,
        label.type,
        label.contentTemplate,
        JSON.stringify(label.variables),
        label.width,
        label.height,
        label.orientation,
        label.remark,
      ],
    );
  }

  console.log(`  Seeded ${labels.length} labels`);
}
