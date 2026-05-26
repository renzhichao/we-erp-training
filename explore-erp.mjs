import { chromium } from 'playwright';
import fs from 'fs';
import path from 'path';

const BASE_URL = 'http://203.0.113.1/liuy/web';
const SCREENSHOT_DIR = './docs/screenshots';
const DATA_DIR = './docs';

fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });

// 基于 HTML 源码提取的完整菜单结构
const MENU_STRUCTURE = [
  {
    group: '01_系统管理', root: 'root01', items: [
      { id: 'c0102', name: '角色管理', url: 'Role.php' },
      { id: 'c0103', name: '权限管理', url: 'Purview.php' },
      { id: 'c0104', name: '用户管理', url: 'OrgUser.php' },
      { id: 'c0109', name: '日志管理', url: 'Log.php' },
    ]
  },
  {
    group: '02_基础设置', root: 'root02', items: [
      { id: 'c0201', name: '图片上传', url: 'Upload_Pic.php' },
      { id: 'c0202', name: '分类维护', url: 'Cate.php' },
      { id: 'c0203', name: '款式维护', url: 'Style.php' },
      { id: 'c0205', name: '客商维护', url: 'Vendor.php' },
      { id: 'c0208', name: '配置管理', url: 'Config.php' },
      { id: 'c0209', name: '标签管理', url: 'Lable.php' },
    ]
  },
  {
    group: '03_采购管理', root: 'root03', items: [
      { id: 'c0301', name: '采购单', url: 'PurOrder_Index.php' },
      { id: 'c0302', name: '入库单', url: 'MaterHand_Index.php' },
    ]
  },
  {
    group: '05_出库管理', root: 'root05', items: [
      { id: 'c0501', name: '销售开单', url: 'Sale_Index.php' },
      { id: 'c0502', name: '事务发料单', url: 'SendOut_Index.php' },
      { id: 'c0503', name: '借出归还单', url: 'Lendreturn_Index.php' },
      { id: 'c0505', name: '客户需求单', url: 'Record_Index.php' },
      { id: 'c0506', name: '饰品改款单', url: 'Fang_Index.php' },
      { id: 'c0504', name: '处置单', url: 'SaleModify.php' },
      { id: 'c0511', name: '兑换记录', url: 'WxJuan_Index.php' },
      { id: 'c0512', name: '兑换管理', url: 'WxCent_Index.php' },
      { id: 'c0513', name: '电子保单', url: 'WxSale_Index.php' },
      { id: 'c0514', name: '绑定手机', url: 'Mobile_Index.php' },
    ]
  },
  {
    group: '06_库存管理', root: 'root06', items: [
      { id: 'c0601', name: '库存维护', url: 'Mater_Storelist.php' },
      { id: 'c0602', name: '库存明细', url: 'Report_Storelist.php' },
      { id: 'c0603', name: '盘点单', url: 'Check_Index.php' },
    ]
  },
  {
    group: '07_财务管理', root: 'root07', items: [
      { id: 'c0701', name: '费用输入', url: 'Charge_Index.php' },
      { id: 'c0702', name: '费用审核', url: 'Charge_Check.php' },
      { id: 'c0703', name: '费用查询', url: 'Charge_Find.php' },
      { id: 'c0704', name: '应收管理', url: 'Receive_Index.php' },
      { id: 'c0705', name: '费用报表', url: 'Charge_Rep.php' },
      { id: 'c0706', name: '收付列表', url: 'Recall_Index.php' },
      { id: 'c0708', name: '应付管理', url: 'Pay_Index.php' },
      { id: 'c0709', name: '已收统计', url: 'Receive_Group.php' },
    ]
  },
  {
    group: '08_统计报表', root: 'root08', items: [
      { id: 'c0801', name: '事务出库报表', url: 'Report_Sendout.php' },
      { id: 'c0803', name: '销售明细报表', url: 'Report_Salelist.php' },
      { id: 'c0805', name: '在库明细报表', url: 'Report_Stocklist.php' },
      { id: 'c0806', name: '月销售统计报表', url: 'Report_SaleMaoli.php' },
      { id: 'c0807', name: '销售分类统计报表', url: 'Report_Salesum.php' },
      { id: 'c0808', name: '会员管理表', url: 'Report_SaleRule.php' },
      { id: 'c0809', name: '流转记录', url: 'Report_OrnaLog.php' },
      { id: 'c0810', name: '销售礼品报表', url: 'Report_SaleLp.php' },
    ]
  },
  {
    group: '09_其他', root: 'other', items: [
      { id: 'home', name: '首页-发货列表', url: 'admin_start.php' },
      { id: 'org', name: '切换组织', url: 'Change_ORG.php' },
      { id: 'pwd', name: '修改密码', url: 'modifypassword.php' },
    ]
  }
];

async function main() {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();

  // 1. 登录
  console.log('=== 登录 ===');
  await page.goto(`${BASE_URL}/indexmain.php`, { waitUntil: 'networkidle', timeout: 30000 });
  await page.fill('input[name="AdminName"]', 'LYTS888');
  await page.fill('input[name="AdminPassword"]', 'LYTS888');
  await page.click('input[name="Submit"]');
  await page.waitForLoadState('networkidle', { timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(2000);
  console.log('登录成功, URL:', page.url());

  // 2. 逐个模块访问
  const allModuleData = [];
  let totalIdx = 0;

  for (const group of MENU_STRUCTURE) {
    console.log(`\n=== ${group.group} ===`);

    for (const item of group.items) {
      const fullUrl = `${BASE_URL}/${item.url}`;
      console.log(`\n[${++totalIdx}] ${item.name} -> ${fullUrl}`);

      try {
        const subPage = await context.newPage();
        await subPage.goto(fullUrl, { waitUntil: 'networkidle', timeout: 20000 }).catch(() => {});
        await subPage.waitForTimeout(1500);

        // 截图
        const safeName = item.name.replace(/[^a-zA-Z0-9一-鿿]/g, '_');
        const screenshotPath = path.join(SCREENSHOT_DIR, `${String(totalIdx).padStart(2, '0')}_${group.group}_${safeName}.png`);
        await subPage.screenshot({ path: screenshotPath, fullPage: true });

        // 提取页面数据
        const pageData = await subPage.evaluate(() => {
          // 提取表单字段
          const fields = [];
          document.querySelectorAll('input, select, textarea').forEach(el => {
            // 找到字段标签
            let label = '';
            const parentTr = el.closest('tr');
            if (parentTr) {
              const firstTd = parentTr.querySelector('td:first-child');
              if (firstTd) label = firstTd.textContent?.trim() || '';
            }
            if (!label) {
              const parentDiv = el.closest('div');
              if (parentDiv) {
                const labelEl = parentDiv.querySelector('label');
                if (labelEl) label = labelEl.textContent?.trim() || '';
              }
            }

            fields.push({
              tag: el.tagName.toLowerCase(),
              type: el.type || '',
              name: el.name || '',
              id: el.id || '',
              label: label.substring(0, 60),
              className: el.className?.substring(0, 50) || ''
            });
          });

          // 提取表格结构和数据
          const tables = [];
          document.querySelectorAll('table').forEach((table, idx) => {
            const headers = [];
            table.querySelectorAll('th').forEach(th => {
              const text = th.textContent?.trim();
              if (text && text.length < 40) headers.push(text);
            });

            // 如果没有 th，尝试从第一行获取 td 作为表头
            if (headers.length === 0) {
              const firstRow = table.querySelector('tr');
              if (firstRow) {
                firstRow.querySelectorAll('td').forEach(td => {
                  const text = td.textContent?.trim();
                  if (text && text.length < 40) headers.push(text);
                });
              }
            }

            const rowCount = table.querySelectorAll('tr').length;
            if (rowCount > 1 || headers.length > 0) {
              // 获取几行示例数据
              const sampleRows = [];
              const rows = table.querySelectorAll('tr');
              for (let i = 1; i < Math.min(4, rows.length); i++) {
                const cells = [];
                rows[i].querySelectorAll('td').forEach(td => {
                  cells.push(td.textContent?.trim()?.substring(0, 30) || '');
                });
                if (cells.length > 0) sampleRows.push(cells);
              }

              tables.push({ headers, rowCount, sampleRows, index: idx });
            }
          });

          // 提取按钮
          const buttons = [];
          document.querySelectorAll('button, input[type="button"], input[type="submit"], a[class*="button"], .x-btn').forEach(btn => {
            const text = btn.textContent?.trim() || btn.value || '';
            if (text && text.length < 30) {
              buttons.push(text);
            }
          });

          // 提取 Ext JS 组件信息
          const extComponents = [];
          document.querySelectorAll('[class*="x-"]').forEach(el => {
            const cls = el.className;
            if (cls.includes('x-grid') || cls.includes('x-form') || cls.includes('x-panel') || cls.includes('x-tab')) {
              extComponents.push(cls.substring(0, 80));
            }
          });

          return {
            fields,
            tables,
            buttons: [...new Set(buttons)],
            extComponents: [...new Set(extComponents)].slice(0, 20),
            bodyText: document.body?.innerText?.substring(0, 5000) || '',
            title: document.title
          };
        });

        pageData.moduleName = item.name;
        pageData.groupName = group.group;
        pageData.url = fullUrl;
        pageData.menuId = item.id;
        allModuleData.push(pageData);

        console.log(`  Title: ${pageData.title}`);
        console.log(`  Fields: ${pageData.fields.length}, Tables: ${pageData.tables.length}, Buttons: ${pageData.buttons.length}`);
        if (pageData.tables.length > 0) {
          for (const t of pageData) {
            if (t.headers?.length > 0) {
              console.log(`  Table headers: ${t.headers.join(' | ')}`);
            }
          }
        }

        await subPage.close();
      } catch (e) {
        console.log(`  Error: ${e.message}`);
      }
    }
  }

  // 3. 保存所有数据
  console.log(`\n=== 完成: 共探索 ${allModuleData.length} 个模块 ===`);
  fs.writeFileSync(path.join(DATA_DIR, 'all_modules_data.json'), JSON.stringify(allModuleData, null, 2));

  // 生成摘要
  const summary = allModuleData.map(m => ({
    group: m.groupName,
    name: m.moduleName,
    url: m.url,
    title: m.title,
    fieldCount: m.fields?.length || 0,
    tableCount: m.tables?.length || 0,
    buttons: m.buttons,
    tableHeaders: m.tables?.map(t => t.headers).filter(h => h.length > 0) || [],
    fields: m.fields?.filter(f => f.name).map(f => ({ name: f.name, label: f.label, type: f.type })) || [],
    bodyPreview: m.bodyText?.substring(0, 150) || ''
  }));
  fs.writeFileSync(path.join(DATA_DIR, 'modules_summary.json'), JSON.stringify(summary, null, 2));

  // 生成菜单结构
  const menuStructure = MENU_STRUCTURE.map(g => ({
    group: g.group,
    items: g.items.map(i => ({ id: i.id, name: i.name, url: i.url }))
  }));
  fs.writeFileSync(path.join(DATA_DIR, 'menu_structure.json'), JSON.stringify(menuStructure, null, 2));

  await browser.close();
  console.log('数据已保存到 docs/ 目录');
}

main().catch(err => {
  console.error('Fatal error:', err);
  process.exit(1);
});
