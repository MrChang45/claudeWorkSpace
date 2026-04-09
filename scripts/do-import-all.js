/**
 * @fileOverview 分批导入产品数据
 */
const fs = require('fs');
const { execSync } = require('child_process');

const products = JSON.parse(fs.readFileSync('D:/claudeWorkSpace/scripts/import-products-formatted.json', 'utf-8'));
const ENV_ID = 'chj-2026-5gutcp1q678e8fe5';

const batchSize = 20; // 每批数量
let successTotal = 0;
let failedTotal = 0;

console.log(`开始分批导入 ${products.length} 条数据，每批 ${batchSize} 条...\n`);

for (let i = 0; i < products.length; i += batchSize) {
  const batch = products.slice(i, i + batchSize);
  const batchNum = Math.floor(i / batchSize) + 1;
  const totalBatches = Math.ceil(products.length / batchSize);

  const batchData = JSON.stringify({ products: batch });
  const escapedData = batchData.replace(/"/g, '\\"');

  process.stdout.write(`[${batchNum}/${totalBatches}] ${i + 1}-${i + batch.length}... `);

  try {
    const result = execSync(`tcb fn invoke batchImport -e ${ENV_ID} --params "${escapedData}"`, {
      encoding: 'utf-8',
      maxBuffer: 5 * 1024 * 1024,
      timeout: 60000
    });

    // 解析结果
    const jsonMatch = result.match(/"code":\s*(\d+)/);
    if (jsonMatch && jsonMatch[1] === '0') {
      const successMatch = result.match(/"success":\s*(\d+)/);
      const success = successMatch ? parseInt(successMatch[1]) : batch.length;
      successTotal += success;
      console.log(`✅ 成功 ${success} 条`);
    } else {
      failedTotal += batch.length;
      console.log(`❌ 失败`);
    }
  } catch (err) {
    failedTotal += batch.length;
    console.log(`❌ 错误: ${err.message.substring(0, 50)}`);
  }

  // 批次间延迟
  if (i + batchSize < products.length) {
    execSync('sleep 2', { encoding: 'utf-8' });
  }
}

console.log('\n========================================');
console.log('导入完成!');
console.log(`总计: 成功 ${successTotal} 条, 失败 ${failedTotal} 条`);
console.log(`总计: ${successTotal + failedTotal}/${products.length} 条`);
