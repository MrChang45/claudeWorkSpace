/**
 * @fileOverview 获取全部商品列表
 * @description 用于全量同步商品数据
 */

const cloud = require('wx-server-sdk');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
});

const db = cloud.database();

/**
 * 获取商品列表（支持分页）
 */
async function getProducts(batchOffset = 0, batchSize = 100) {
  const res = await db.collection('product')
    .skip(batchOffset)
    .limit(batchSize)
    .get();
  return res.data;
}

/**
 * 获取商品总数
 */
async function getProductCount() {
  const res = await db.collection('product').count();
  return res.total;
}

/**
 * 获取系统配置中的版本号
 */
async function getProductVersion() {
  const res = await db.collection('system_config')
    .where({ configKey: 'product_version' })
    .limit(1)
    .get();

  if (res.data && res.data.length > 0) {
    return res.data[0].configValue;
  }
  return '1.0.0';
}

exports.main = async (event, context) => {
  try {
    const { page = 1, pageSize = 100 } = event;
    const offset = (page - 1) * pageSize;

    // 获取版本号
    const version = await getProductVersion();

    // 获取商品列表
    const products = await getProducts(offset, pageSize);

    // 获取总数
    const total = await getProductCount();

    return {
      code: 0,
      message: 'success',
      data: {
        version,
        products,
        total,
        page,
        pageSize,
        hasMore: offset + products.length < total
      }
    };
  } catch (err) {
    console.error('getAllProducts error:', err);
    return {
      code: -1,
      message: err.message || '获取商品列表失败'
    };
  }
};
