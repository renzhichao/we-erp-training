import { QueryRunner } from 'typeorm';

interface CategorySeed {
  name: string;
  code: string;
  children: { name: string; code: string }[];
}

const categories: CategorySeed[] = [
  {
    name: '珍珠',
    code: 'ZZ',
    children: [
      { name: '淡水珍珠', code: 'ZZ-DS' },
      { name: '海水珍珠', code: 'ZZ-HS' },
      { name: '异形珍珠', code: 'ZZ-YX' },
    ],
  },
  {
    name: '钻石',
    code: 'ZS',
    children: [
      { name: '白钻', code: 'ZS-BZ' },
      { name: '彩钻', code: 'ZS-CZ' },
      { name: '碎钻', code: 'ZS-SZ' },
    ],
  },
  {
    name: '翡翠',
    code: 'FC',
    children: [
      { name: 'A货翡翠', code: 'FC-A' },
      { name: 'B货翡翠', code: 'FC-B' },
      { name: 'C货翡翠', code: 'FC-C' },
    ],
  },
  {
    name: '足金',
    code: 'ZJ',
    children: [
      { name: '足金项链', code: 'ZJ-XL' },
      { name: '足金手镯', code: 'ZJ-SZ' },
      { name: '足金戒指', code: 'ZJ-JZ' },
    ],
  },
  {
    name: 'K金',
    code: 'KJ',
    children: [
      { name: '18K金', code: 'KJ-18' },
      { name: '14K金', code: 'KJ-14' },
      { name: '9K金', code: 'KJ-9' },
    ],
  },
  {
    name: '铂金',
    code: 'BJ',
    children: [
      { name: 'Pt950', code: 'BJ-950' },
      { name: 'Pt900', code: 'BJ-900' },
    ],
  },
  {
    name: '银',
    code: 'YI',
    children: [
      { name: 'S925银', code: 'YI-925' },
      { name: '足银', code: 'YI-ZY' },
      { name: '泰银', code: 'YI-TY' },
    ],
  },
  {
    name: '彩宝',
    code: 'CB',
    children: [
      { name: '红宝石', code: 'CB-HB' },
      { name: '蓝宝石', code: 'CB-LB' },
      { name: '祖母绿', code: 'CB-ZML' },
    ],
  },
  {
    name: '玉石',
    code: 'YS',
    children: [
      { name: '和田玉', code: 'YS-HT' },
      { name: '岫玉', code: 'YS-XY' },
      { name: '独山玉', code: 'YS-DSY' },
    ],
  },
  {
    name: '水晶',
    code: 'SJ',
    children: [
      { name: '白水晶', code: 'SJ-BS' },
      { name: '紫水晶', code: 'SJ-ZS' },
      { name: '粉水晶', code: 'SJ-FS' },
    ],
  },
  {
    name: '琥珀',
    code: 'HP',
    children: [
      { name: '蜜蜡', code: 'HP-ML' },
      { name: '血珀', code: 'HP-XP' },
      { name: '金珀', code: 'HP-JP' },
    ],
  },
  {
    name: '珊瑚',
    code: 'SH',
    children: [
      { name: '红珊瑚', code: 'SH-HS' },
      { name: '白珊瑚', code: 'SH-BS' },
    ],
  },
  {
    name: '玛瑙',
    code: 'MN',
    children: [
      { name: '红玛瑙', code: 'MN-HM' },
      { name: '南红玛瑙', code: 'MN-NH' },
      { name: '绿玛瑙', code: 'MN-LM' },
    ],
  },
  {
    name: '碧玺',
    code: 'BX',
    children: [
      { name: '红碧玺', code: 'BX-HB' },
      { name: '绿碧玺', code: 'BX-LB' },
      { name: '西瓜碧玺', code: 'BX-XG' },
    ],
  },
  {
    name: '南红',
    code: 'NH',
    children: [
      { name: '保山南红', code: 'NH-BS' },
      { name: '凉山南红', code: 'NH-LS' },
    ],
  },
  {
    name: '其他',
    code: 'QT',
    children: [
      { name: '钛钢', code: 'QT-TG' },
      { name: '木饰', code: 'QT-MS' },
      { name: '绳饰', code: 'QT-SS' },
    ],
  },
];

export async function seedCategories(
  queryRunner: QueryRunner,
): Promise<void> {
  for (let i = 0; i < categories.length; i++) {
    const cat = categories[i];

    const parentResult = await queryRunner.query(
      `INSERT INTO "categories" ("name", "code", "level", "sort_order", "status")
       VALUES ($1, $2, 1, $3, 'active')
       ON CONFLICT ("code") DO UPDATE SET "name" = EXCLUDED."name"
       RETURNING "id"`,
      [cat.name, cat.code, i + 1],
    );
    const parentId = parentResult[0].id;

    for (let j = 0; j < cat.children.length; j++) {
      const child = cat.children[j];
      await queryRunner.query(
        `INSERT INTO "categories" ("name", "code", "parent_id", "level", "sort_order", "status")
         VALUES ($1, $2, $3, 2, $4, 'active')
         ON CONFLICT ("code") DO NOTHING`,
        [child.name, child.code, parentId, j + 1],
      );
    }
  }

  console.log(`  Seeded ${categories.length} major categories with sub-categories`);
}
