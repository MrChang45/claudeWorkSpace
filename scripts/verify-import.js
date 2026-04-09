/**
 * 验证导入数据
 */
const fs = require('fs');
const { execSync } = require('child_process');

const products = JSON.parse(fs.readFileSync('D:/claudeWorkSpace/scripts/import-products-formatted.json', 'utf-8'));

console.log('导入数据验证:');
console.log('第1条:');
console.log('  name:', products[0].name);
console.log('  retailPrice:', products[0].retailPrice, '(分) =', products[0].retailPrice/100, '(元)');
console.log('  purchasePrice:', products[0].purchasePrice, '(分) =', products[0].purchasePrice/100, '(元)');
console.log('');
console.log('第2条:');
console.log('  name:', products[1].name);
console.log('  retailPrice:', products[1].retailPrice, '(分) =', products[1].retailPrice/100, '(元)');
console.log('  purchasePrice:', products[1].purchasePrice, '(分) =', products[1].purchasePrice/100, '(元)');
console.log('');
console.log('第10条:');
console.log('  name:', products[9].name);
console.log('  retailPrice:', products[9].retailPrice, '(分) =', products[9].retailPrice/100, '(元)');
console.log('  purchasePrice:', products[9].purchasePrice, '(分) =', products[9].purchasePrice/100, '(元)');

console.log('\n========================================');
console.log('通过 product-getProductList 验证数据库数据...');

// 保存参数到临时文件
const params = JSON.stringify({"limit": 5, "offset": 0, "showDisabled": true});
fs.writeFileSync('D:/claudeWorkSpace/scripts/verify_params.json', params);

try {
  const result = execSync('tcb fn invoke product-getProductList -e chj-2026-5gutcp1q678e8fe5 --params-file D:/claudeWorkSpace/scripts/verify_params.json', {
    encoding: 'utf-8',
    maxBuffer: 5 * 1024 * 1024
  });

  // 解析结果
  const jsonMatch = result.match(/RetMsg[\s\S]*?(\{[\s\S]*\})/);
  if (jsonMatch) {
    try {
      const parsed = JSON.parse(jsonMatch[1]);
      if (parsed.code === 0) {
        console.log('\n数据库中的数据（前5条）:');
        parsed.data.list.forEach((p, i) => {
          console.log(`${i+1}. ${p.name} | 零售价: ${p.retail_price}元 | 进价: ${p.purchase_price}元`);
        });
        console.log(`\n总计: ${parsed.data.total} 条产品`);
      }
    } catch (e) {
      console.log('解析结果失败');
    }
  }
} catch (err) {
  console.log('调用失败:', err.message);
}
