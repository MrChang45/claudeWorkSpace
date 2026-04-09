/**
 * @fileOverview 批量更新商品图片URL
 * @description 将旧环境ID的图片URL替换为新环境ID
 */

const cloud = require('wx-server-sdk');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
  traceUser: true
});

const db = cloud.database();

const OLD_PREFIX = 'cloud://chj-2026-5gutcp1q678e8fe5/';
const NEW_PREFIX = 'cloud://chj-2026-5gutcp1q678e8fe5.6368-chj-2026-5gutcp1q678e8fe5-1416399494/';

exports.main = async (event, context) => {
  try {
    console.log('Starting batch update product image URLs...');
    console.log('OLD_PREFIX:', OLD_PREFIX);
    console.log('NEW_PREFIX:', NEW_PREFIX);

    // 1. 查询所有需要更新的商品
    const countResult = await db.collection('product')
      .where({
        image_url: db.RegExp({
          regexp: '^' + OLD_PREFIX.replace(/\./g, '\\.'),
          options: 'i'
        })
      })
      .count();

    const total = countResult.total;
    console.log('Products to update:', total);

    if (total === 0) {
      return {
        code: 0,
        message: '没有需要更新的商品'
      };
    }

    // 2. 批量更新（云数据库每次最多更新100条，需要分页）
    let updatedCount = 0;
    const BATCH_SIZE = 100;
    let hasMore = true;

    while (hasMore) {
      const listRes = await db.collection('product')
        .where({
          image_url: db.RegExp({
            regexp: '^' + OLD_PREFIX.replace(/\./g, '\\.'),
            options: 'i'
          })
        })
        .limit(BATCH_SIZE)
        .get();

      const products = listRes.data;
      console.log('Fetching batch, count:', products.length);

      for (const product of products) {
        if (product.image_url && product.image_url.startsWith(OLD_PREFIX)) {
          const newImageUrl = product.image_url.replace(OLD_PREFIX, NEW_PREFIX);
          console.log(`Updating ${product._id}: ${product.image_url} -> ${newImageUrl}`);

          await db.collection('product').doc(product._id).update({
            data: {
              image_url: newImageUrl
            }
          });
          updatedCount++;
        }
      }

      hasMore = products.length === BATCH_SIZE;
    }

    console.log('Batch update completed. Total updated:', updatedCount);

    return {
      code: 0,
      message: '更新成功',
      data: {
        total: total,
        updated: updatedCount
      }
    };

  } catch (err) {
    console.error('Batch update error:', err);
    return {
      code: -1,
      message: err.message || '更新失败'
    };
  }
};
