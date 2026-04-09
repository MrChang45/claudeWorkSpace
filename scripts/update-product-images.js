/**
 * @fileOverview 更新商品图片URL为云存储fileId格式
 *
 * 原始URL: https://cos.chj-2026-5gutcp1q678e8fe5.cos.ap-shanghai.myqcloud.com/products/1.jpg
 * 新URL格式: cloud://chj-2026-5gutcp1q678e8fe5/products/1.jpg
 */

const { execSync } = require('child_process');

const ENV_ID = 'chj-2026-5gutcp1q678e8fe5';

// 先查询所有产品，获取当前图片URL
console.log('正在获取商品列表...');

const products = [];

// 分批查询（每批100条）
for (let offset = 0; ; offset += 100) {
  const params = JSON.stringify({ "limit": 100, "offset": offset, "showDisabled": true });
  require('fs').writeFileSync('D:/claudeWorkSpace/scripts/update_img_params.json', params);

  try {
    const result = execSync('tcb fn invoke product-getProductList -e ' + ENV_ID + ' --params-file D:/claudeWorkSpace/scripts/update_img_params.json', {
      encoding: 'utf-8',
      maxBuffer: 10 * 1024 * 1024
    });

    const jsonMatch = result.match(/RetMsg[\s\S]*?(\{[\s\S]*\})/);
    if (jsonMatch) {
      const parsed = JSON.parse(jsonMatch[1]);
      if (parsed.code === 0 && parsed.data && parsed.data.list) {
        products.push(...parsed.data.list);
        if (parsed.data.list.length < 100) break;
      } else {
        break;
      }
    } else {
      break;
    }
  } catch (err) {
    console.log('查询失败:', err.message);
    break;
  }
}

console.log(`获取到 ${products.length} 个商品`);

// 需要更新的商品
const toUpdate = products.filter(p => p.image_url && p.image_url.startsWith('https://'));

console.log(`需要更新图片URL的商品: ${toUpdate.length} 个`);

if (toUpdate.length === 0) {
  console.log('没有需要更新的商品图片URL');
  process.exit(0);
}

// 显示前5个示例
console.log('\n更新示例:');
toUpdate.slice(0, 5).forEach(p => {
  const oldUrl = p.image_url;
  const newUrl = oldUrl.replace('https://cos.' + ENV_ID + '.cos.ap-shanghai.myqcloud.com/', 'cloud://' + ENV_ID + '/');
  console.log(`  ${p.name}: ${oldUrl.substring(0, 60)}...`);
  console.log(`  -> ${newUrl}`);
});

console.log('\n开始更新...');
