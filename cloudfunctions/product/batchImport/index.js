/**
 * @fileOverview 批量导入商品云函数（不触发强制退出）
 * @module product/batchImport
 *
 * 功能：
 * - 批量导入商品数据
 * - 不触发强制退出机制（区别于 createProduct）
 * - 直接操作数据库
 */
const cloud = require('wx-server-sdk');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
  traceUser: true
});

const db = cloud.database();

exports.main = async (event, context) => {
  const { products } = event;

  if (!products || !Array.isArray(products) || products.length === 0) {
    return { code: 400, message: '商品数据不能为空' };
  }

  try {
    let success = 0;
    const errors = [];

    // 批量插入，每批50条
    const batchSize = 50;
    for (let i = 0; i < products.length; i += batchSize) {
      const batch = products.slice(i, i + batchSize);
      try {
        // 转换字段名（cloudbaserc使用下划线，这里用驼峰）
        const batchData = batch.map(p => ({
          product_no: p.productNo || p.product_no,
          name: p.name,
          category_id: p.categoryId || p.categoryId,
          category_name: p.categoryName || p.categoryName,
          category_no: p.categoryNo || p.categoryNo,
          brand: p.brand || '',
          spec: p.spec || '',
          image_url: p.imageUrl || p.image_url || '',
          retail_price: p.retailPrice || p.retailPrice || 0,
          purchase_price: p.purchasePrice || p.purchasePrice || 0,
          version: 1,
          status: 'ENABLED',
          created_at: new Date(),
          updated_at: new Date()
        }));

        await db.collection('product').add({ data: batchData });
        success += batch.length;
      } catch (err) {
        console.error(`Batch ${i} error:`, err);
        errors.push({ batch: i, message: err.message || '批量插入失败' });
      }
    }

    return {
      code: 0,
      message: '批量导入完成',
      data: {
        total: products.length,
        success,
        failed: errors.length
      },
      errors
    };
  } catch (err) {
    console.error('BatchImport error:', err);
    return { code: 500, message: '服务器错误' };
  }
};
