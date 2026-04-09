/**
 * @fileOverview 批量更新商品图片URL为云存储fileId格式
 * @module product/updateImageUrls
 */
const cloud = require('wx-server-sdk');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
  traceUser: true
});

const db = cloud.database();

exports.main = async (event, context) => {
  try {
    // 查询所有商品
    const countResult = await db.collection('product').count();
    const total = countResult.total;

    let updated = 0;
    let skip = 0;
    const batchSize = 100;

    // 分批处理
    while (skip < total) {
      const res = await db.collection('product')
        .skip(skip)
        .limit(batchSize)
        .get();

      const products = res.data || [];

      for (const product of products) {
        if (product.image_url && product.image_url.startsWith('https://')) {
          // 转换URL格式
          // 原始: https://cos.chj-2026-5gutcp1q678e8fe5.cos.ap-shanghai.myqcloud.com/products/1.jpg
          // 新格式: cloud://chj-2026-5gutcp1q678e8fe5/products/1.jpg

          const envId = process.env.SCF_ENVId || 'chj-2026-5gutcp1q678e8fe5';
          const newUrl = product.image_url
            .replace(/https:\/\/cos\.[^/]+\//, `cloud://${envId}/`);

          await db.collection('product').doc(product._id).update({
            data: {
              image_url: newUrl,
              updated_at: new Date()
            }
          });

          updated++;
        }
      }

      skip += batchSize;
    }

    return {
      code: 0,
      message: '更新完成',
      data: { total, updated }
    };

  } catch (err) {
    console.error('UpdateImageUrls error:', err);
    return { code: 500, message: '服务器错误', error: err.message };
  }
};
