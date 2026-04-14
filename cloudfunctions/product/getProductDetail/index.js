/**
 * @fileOverview 获取商品详情云函数
 * @module product/getProductDetail
 */

const cloud = require('wx-server-sdk');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
  traceUser: true
});

const db = cloud.database();

/**
 * 云函数入口
 */
exports.main = async (event, context) => {
  const { id, productId } = event;
  const product_id = id || productId;

  try {
    if (!product_id) {
      return { code: 400, message: '商品ID不能为空' };
    }

    const productRes = await db.collection('product')
      .doc(product_id)
      .get();

    if (!productRes.data) {
      return { code: 404, message: '商品不存在' };
    }

    const product = productRes.data;

    // 转换价格从分到元
    product.retail_price = product.retail_price / 100;
    product.purchase_price = product.purchase_price / 100;

    return {
      code: 0,
      data: product
    };

  } catch (err) {
    console.error('GetProductDetail error:', err);
    return { code: 500, message: '服务器错误，请稍后重试' };
  }
};
