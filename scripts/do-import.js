/**
 * @fileOverview 分批调用云函数导入产品数据
 */
const fs = require('fs');
const { execSync } = require('child_process');

const products = JSON.parse(fs.readFileSync('D:/claudeWorkSpace/scripts/import-products-formatted.json', 'utf-8'));

const batchSize = 20;
const ENV_ID = 'chj-2026-5gutcp1q678e8fe5';

console.log(`开始分批导入 ${products.length} 条数据...`);

let totalSuccess = 0;
let totalFailed = 0;
const allErrors = [];

for (let i = 0; i < products.length; i += batchSize) {
  const batch = products.slice(i, i + batchSize);
  const batchNum = Math.floor(i / batchSize) + 1;
  const totalBatches = Math.ceil(products.length / batchSize);

  console.log(`\n[${batchNum}/${totalBatches}] 导入第 ${i + 1} - ${i + batch.length} 条...`);

  try {
    // 将数据写入临时文件
    const tempFile = `D:/claudeWorkSpace/scripts/temp_batch_${batchNum}.json`;
    fs.writeFileSync(tempFile, JSON.stringify({ products: batch }));

    // 读取文件内容作为参数
    const batchData = JSON.parse(fs.readFileSync(tempFile, 'utf-8'));

    // 调用云函数
    const cmd = `tcb fn invoke batchImport -e ${ENV_ID} --params "${JSON.stringify(batchData).replace(/"/g, '\\"')}"`;
    const result = execSync(cmd, { encoding: 'utf-8', maxBuffer: 5 * 1024 * 1024 });

    // 清理临时文件
    fs.unlinkSync(tempFile);

    // 解析结果
    let output = result;
    try {
      // 尝试提取 JSON 结果
      const jsonMatch = output.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]);
        if (parsed.code === 0) {
          totalSuccess += batch.length;
          console.log(`  ✅ 成功导入 ${batch.length} 条`);
        } else {
          totalFailed += batch.length;
          console.log(`  ❌ 导入失败:`, parsed.message);
          allErrors.push({ batch: batchNum, ...parsed });
        }
      } else {
        totalFailed += batch.length;
        console.log(`  ❌ 无法解析结果`);
        allErrors.push({ batch: batchNum, message: '无法解析结果' });
      }
    } catch (e) {
      // 如果解析失败，尝试直接输出原始结果
      console.log(`  原始输出:`, output.substring(0, 500));
    }

  } catch (err) {
    console.log(`  ❌ 调用失败:`, err.message);
    totalFailed += batch.length;
    allErrors.push({ batch: batchNum, message: err.message });

    // 清理可能存在的临时文件
    try {
      const tempFile = `D:/claudeWorkSpace/scripts/temp_batch_${batchNum}.json`;
      if (fs.existsSync(tempFile)) fs.unlinkSync(tempFile);
    } catch (e) {}
  }

  // 批次间延迟，避免请求过快
  if (i + batchSize < products.length) {
    execSync('sleep 1', { encoding: 'utf-8' });
  }
}

console.log('\n========================================');
console.log('导入完成!');
console.log(`总计: 成功 ${totalSuccess} 条, 失败 ${totalFailed} 条`);
if (allErrors.length > 0) {
  console.log('\n错误详情:');
  allErrors.forEach(e => console.log(`  批次${e.batch}: ${e.message}`));
}
