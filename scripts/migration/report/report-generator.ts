import { MigrationFramework } from '../migration-framework';
import * as fs from 'fs';
import * as path from 'path';

export async function generateValidationReport(
  framework: MigrationFramework,
  structuralResults: any,
  businessResults: any,
  outputPath: string = './migration-report',
): Promise<void> {
  const now = new Date().toISOString();

  const mdContent = generateMarkdownReport(structuralResults, businessResults, now);
  const htmlContent = generateHTMLReport(structuralResults, businessResults, now);

  // Write Markdown report
  const mdPath = `${outputPath}.md`;
  fs.writeFileSync(mdPath, mdContent, 'utf-8');
  console.log(`✓ Markdown report saved: ${mdPath}`);

  // Write HTML report
  const htmlPath = `${outputPath}.html`;
  fs.writeFileSync(htmlPath, htmlContent, 'utf-8');
  console.log(`✓ HTML report saved: ${htmlPath}`);

  // Write JSON detailed report
  const jsonPath = `${outputPath}.json`;
  const jsonData = {
    timestamp: now,
    structural: structuralResults,
    business: businessResults,
    errors: await framework.getErrorSummary(),
    progress: await framework.getOverallProgress(),
  };
  fs.writeFileSync(jsonPath, JSON.stringify(jsonData, null, 2), 'utf-8');
  console.log(`✓ JSON report saved: ${jsonPath}`);
}

function generateMarkdownReport(structural: any, business: any, timestamp: string): string {
  let md = `# 数据迁移校验报告\n\n`;
  md += `**生成时间**: ${timestamp}\n\n`;

  // Summary
  const totalPassed = structural.passed + structural.failed + business.passed + business.failed;
  const totalTests = totalPassed;
  const passedCount = structural.passed + business.passed;
  const failedCount = structural.failed + business.failed;
  const passRate = ((passedCount / totalTests) * 100).toFixed(2);

  md += `## 执行摘要\n\n`;
  md += `- **总检查项**: ${totalTests}\n`;
  md += `- **通过**: ${passedCount}\n`;
  md += `- **失败**: ${failedCount}\n`;
  md += `- **通过率**: ${passRate}%\n\n`;

  if (failedCount > 0) {
    md += `⚠️ 有 ${failedCount} 个检查项失败，请详细查看下方报告\n\n`;
  }

  // Structural Validation
  md += `## 1. 结构性校验\n\n`;
  md += `### 1.1 行数对比\n\n`;
  md += `| 表名 | 老系统数量 | 新系统数量 | 差异 | 差异% | 状态 |\n`;
  md += `|------|------------|------------|------|-------|------|\n`;

  for (const [table, result] of Object.entries(structural.rowCounts)) {
    const status = result.passed ? '✅' : '❌';
    md += `| ${table} | ${result.oldCount} | ${result.newCount} | ${result.diff} | ${result.diffPercent}% | ${status} |\n`;
  }

  md += `\n### 1.2 外键完整性\n\n`;
  md += `| 检查项 | 状态 |\n`;
  md += `|--------|------|\n`;

  for (const [name, result] of Object.entries(structural.foreignKeys)) {
    const status = result.passed ? '✅' : '❌';
    md += `| ${name} | ${status} |\n`;
  }

  md += `\n### 1.3 唯一约束\n\n`;
  md += `| 检查项 | 状态 |\n`;
  md += `|--------|------|\n`;

  for (const [name, result] of Object.entries(structural.uniqueConstraints)) {
    const status = result.passed ? '✅' : '❌';
    md += `| ${name} | ${status} |\n`;
  }

  md += `\n### 1.4 必填字段\n\n`;
  md += `| 检查项 | 状态 |\n`;
  md += `|--------|------|\n`;

  for (const [name, result] of Object.entries(structural.requiredFields)) {
    const status = result.passed ? '✅' : '❌';
    md += `| ${name} | ${status} |\n`;
  }

  // Business Validation
  md += `\n## 2. 业务性校验\n\n`;

  md += `### 2.1 库存余额\n\n`;
  md += `| 饰品编码 | 计算数量 | 实际数量 | 差异 | 差异% | 状态 |\n`;
  md += `|----------|----------|----------|------|-------|------|\n`;

  for (const [code, result] of Object.entries(business.inventoryBalance)) {
    const status = result.passed ? '✅' : '❌';
    md += `| ${code} | ${result.calculatedQuantity} | ${result.actualQuantity} | ${result.diff} | ${result.diffPercent}% | ${status} |\n`;
  }

  md += `\n### 2.2 应收应付总额\n\n`;
  md += `| 类型 | 老系统总额 | 新系统总额 | 差异 | 差异% | 状态 |\n`;
  md += `|------|------------|------------|------|-------|------|\n`;

  const receivable = business.receivablePayable.receivable;
  const payable = business.receivablePayable.payable;

  const receivableStatus = receivable.passed ? '✅' : '❌';
  const payableStatus = payable.passed ? '✅' : '❌';

  md += `| 应收账款 | ${receivable.oldTotal} | ${receivable.newTotal} | ${receivable.diff} | ${receivable.diffPercent}% | ${receivableStatus} |\n`;
  md += `| 应付账款 | ${payable.oldTotal} | ${payable.newTotal} | ${payable.diff} | ${payable.diffPercent}% | ${payableStatus} |\n`;

  md += `\n### 2.3 资产总额\n\n`;
  md += `| 类型 | 老系统总额 | 新系统总额 | 差异 | 差异% | 状态 |\n`;
  md += `|------|------------|------------|------|-------|------|\n`;

  const asset = business.assetValue.asset;
  const assetStatus = asset.passed ? '✅' : '❌';

  md += `| 库存资产 | ${asset.oldValue} | ${asset.newValue} | ${asset.diff} | ${asset.diffPercent}% | ${assetStatus} |\n`;

  md += `\n### 2.4 在途数据\n\n`;
  md += `| 类型 | 数量 | 状态 |\n`;
  md += `|------|------|------|\n`;

  const inTransit = business.inTransitData.pendingOrders;
  const status = inTransit.passed ? '✅' : '❌';

  md += `| 待处理采购单 | ${inTransit.purchases} | ${status} |\n`;
  md += `| 待处理入库单 | ${inTransit.inbounds} | ${status} |\n`;
  md += `| 待处理销售单 | ${inTransit.sales} | ${status} |\n`;
  md += `| **总计** | **${inTransit.total}** | ${status} |\n`;

  // Failed Items Detail
  if (structural.failed > 0 || business.failed > 0) {
    md += `\n## 3. 失败项详情\n\n`;
    const errors = await framework.getErrorSummary();

    if (errors.recentErrors.length > 0) {
      md += `### 3.1 最近错误\n\n`;
      for (const error of errors.recentErrors) {
        md += `**${error.tableName}**: ${error.errorMessage}\n\n`;
      }
    }

    if (errors.errorsByTable && Object.keys(errors.errorsByTable).length > 0) {
      md += `### 3.2 按表统计错误\n\n`;
      for (const [table, count] of Object.entries(errors.errorsByTable)) {
        md += `- ${table}: ${count} 个错误\n`;
      }
    }
  }

  md += `\n---\n`;
  md += `*报告由数据迁移工具自动生成*\n`;

  return md;
}

function generateHTMLReport(structural: any, business: any, timestamp: string): string {
  const totalPassed = structural.passed + structural.failed + business.passed + business.failed;
  const passedCount = structural.passed + business.passed;
  const failedCount = structural.failed + business.failed;
  const passRate = ((passedCount / totalTests) * 100).toFixed(2);

  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>数据迁移校验报告</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; margin: 20px; line-height: 1.6; color: #333; }
    .container { max-width: 1200px; margin: 0 auto; }
    h1 { border-bottom: 3px solid #1890ff; padding-bottom: 10px; }
    h2 { color: #1890ff; margin-top: 30px; }
    h3 { color: #333; margin-top: 25px; }
    table { width: 100%; border-collapse: collapse; margin: 20px 0; }
    th, td { border: 1px solid #ddd; padding: 8px 12px; text-align: left; }
    th { background-color: #f5f5f5; }
    tr:nth-child(even) { background-color: #f9f9f9; }
    .pass { color: #28a745; font-weight: bold; }
    .fail { color: #dc3545; font-weight: bold; }
    .summary-box { background: #f8f9fa; padding: 20px; border-radius: 8px; margin: 20px 0; }
    .summary-item { display: flex; justify-content: space-between; margin: 10px 0; }
    .pass-rate { font-size: 1.2em; font-weight: bold; }
    .green { color: #28a745; }
    .red { color: #dc3545; }
  </style>
</head>
<body>
  <div class="container">
    <h1>数据迁移校验报告</h1>
    <p><strong>生成时间:</strong> ${timestamp}</p>

    <div class="summary-box">
      <h2>执行摘要</h2>
      <div class="summary-item">
        <span>总检查项:</span>
        <span>${totalTests}</span>
      </div>
      <div class="summary-item">
        <span>通过:</span>
        <span class="pass">${passedCount}</span>
      </div>
      <div class="summary-item">
        <span>失败:</span>
        <span class="fail">${failedCount}</span>
      </div>
      <div class="summary-item pass-rate">
        <span>通过率:</span>
        <span class="${passedCount >= totalTests * 0.8 ? 'green' : 'red'}">${passRate}%</span>
      </div>
    </div>

    <h2>1. 结构性校验</h2>
    <h3>1.1 行数对比</h3>
    <table>
      <tr><th>表名</th><th>老系统数量</th><th>新系统数量</th><th>差异</th><th>差异%</th><th>状态</th></tr>
      ${Object.entries(structural.rowCounts).map(([table, result]) => `
        <tr>
          <td>${table}</td>
          <td>${result.oldCount}</td>
          <td>${result.newCount}</td>
          <td>${result.diff}</td>
          <td>${result.diffPercent}%</td>
          <td class="${result.passed ? 'pass' : 'fail'}">${result.passed ? '✅' : '❌'}</td>
        </tr>
      `).join('')}
    </table>

    <h3>1.2 外键完整性</h3>
    <table>
      <tr><th>检查项</th><th>状态</th></tr>
      ${Object.entries(structural.foreignKeys).map(([name, result]) => `
        <tr>
          <td>${name}</td>
          <td class="${result.passed ? 'pass' : 'fail'}">${result.passed ? '✅ 通过' : '❌ 失败'}</td>
        </tr>
      `).join('')}
    </table>

    <h3>1.3 唯一约束</h3>
    <table>
      <tr><th>检查项</th><th>状态</th></tr>
      ${Object.entries(structural.uniqueConstraints).map(([name, result]) => `
        <tr>
          <td>${name}</td>
          <td class="${result.passed ? 'pass' : 'fail'}">${result.passed ? '✅ 通过' : '❌ 失败'}</td>
        </tr>
      `).join('')}
    </table>

    <h3>1.4 必填字段</h3>
    <table>
      <tr><th>检查项</th><th>状态</th></tr>
      ${Object.entries(structural.requiredFields).map(([name, result]) => `
        <tr>
          <td>${name}</td>
          <td class="${result.passed ? 'pass' : 'fail'}">${result.passed ? '✅ 通过' : '❌ 失败'}</td>
        </tr>
      `).join('')}
    </table>

    <h2>2. 业务性校验</h2>
    <h3>2.1 库存余额</h3>
    <table>
      <tr><th>饰品编码</th><th>计算数量</th><th>实际数量</th><th>差异</th><th>差异%</th><th>状态</th></tr>
      ${Object.entries(business.inventoryBalance).slice(0, 20).map(([code, result]) => `
        <tr>
          <td>${code}</td>
          <td>${result.calculatedQuantity}</td>
          <td>${result.actualQuantity}</td>
          <td>${result.diff}</td>
          <td>${result.diffPercent}%</td>
          <td class="${result.passed ? 'pass' : 'fail'}">${result.passed ? '✅ 通过' : '❌ 失败'}</td>
        </tr>
      `).join('')}
    </table>

    <h3>2.2 应收应付总额</h3>
    <table>
      <tr><th>类型</th><th>老系统总额</th><th>新系统总额</th><th>差异</th><th>差异%</th><th>状态</th></tr>
      <tr>
        <td>应收账款</td>
        <td>${structural.receivable?.oldTotal || '0'}</td>
        <td>${structural.receivable?.newTotal || '0'}</td>
        <td>${business.receivablePayable.receivable.diff}</td>
        <td>${business.receivablePayable.receivable.diffPercent}%</td>
        <td class="${business.receivablePayable.receivable.passed ? 'pass' : 'fail'}">${business.receivablePayable.receivable.passed ? '✅ 通过' : '❌ 失败'}</td>
      </tr>
      <tr>
        <td>应付账款</td>
        <td>${structural.payable?.oldTotal || '0'}</td>
        <td>${structural.payable?.newTotal || '0'}</td>
        <td>${business.receivablePayable.payable.diff}</td>
        <td>${business.receivablePayable.payable.diffPercent}%</td>
        <td class="${business.receivablePayable.payable.passed ? 'pass' : 'fail'}">${business.receivablePayable.payable.passed ? '✅ 通过' : '❌ 失败'}</td>
      </tr>
    </table>

    <h3>2.3 资产总额</h3>
    <table>
      <tr><th>类型</th><th>老系统总额</th><th>新系统总额</th><th>差异</th><th>差异%</th><th>状态</th></tr>
      <tr>
        <td>库存资产</td>
        <td>${business.assetValue.asset.oldValue}</td>
        <td>${business.assetValue.asset.newValue}</td>
        <td>${business.assetValue.asset.diff}</td>
        <td>${business.assetValue.asset.diffPercent}%</td>
        <td class="${business.assetValue.asset.passed ? 'pass' : 'fail'}">${business.assetValue.asset.passed ? '✅ 通过' : '❌ 失败'}</td>
      </tr>
    </table>

    <h3>2.4 在途数据</h3>
    <table>
      <tr><th>类型</th><th>数量</th><th>状态</th></tr>
      <tr>
        <td>待处理采购单</td>
        <td>${business.inTransitData.pendingOrders.purchases}</td>
        <td class="${business.inTransitData.pendingOrders.passed ? 'pass' : 'fail'}">✅ 正常</td>
      </tr>
      <tr>
        <td>待处理入库单</td>
        <td>${business.inTransitData.pendingOrders.inbounds}</td>
        <td class="${business.inTransitData.pendingOrders.passed ? 'pass' : 'fail'}">✅ 正常</td>
      </tr>
      <tr>
        <td> `待处理销售单</td>
        <td>${business.inTransitData.pendingOrders.sales}</td>
        <td class="${business.inTransitData.pendingOrders.passed ? 'pass' : 'fail'}">✅ 正常</td>
      </tr>
      <tr>
        <td><strong>总计</strong></td>
        <td><strong>${business.inTransitData.pendingOrders.total}</strong></td>
        <td class="${business.inTransitData.pendingOrders.passed ? 'pass' : 'fail'}">✅ 正常</td>
      </tr>
    </table>

    <p><small>*报告由数据迁移工具自动生成</small></p>
  </div>
</body>
</html>`;
}