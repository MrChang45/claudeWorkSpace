/**
 * @fileOverview 获取商品列表云函数
 * @module product/getProductList
 *
 * 功能说明:
 * - 支持按类别/品牌/名称/编号筛选
 * - 支持分页
 * - 默认仅返回启用状态的商品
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
  const {
    page = 1,
    pageSize = 20,
    categoryId,
    brand,
    keyword,
    status,
    showDisabled = false
  } = event;

  try {
    const query = {};

    if (categoryId) {
      query.category_id = categoryId;
    }

    if (brand) {
      query.brand = db.RegExp({ regexp: brand, options: 'i' });
    }

    if (keyword) {
      query.$or = [
        { name: db.RegExp({ regexp: keyword, options: 'i' }) },
        { product_no: db.RegExp({ regexp: keyword, options: 'i' }) }
      ];
    }

    // 默认不显示禁用的商品
    if (!showDisabled) {
      query.status = 'ENABLED';
    } else if (status) {
      query.status = status;
    }

    // 查询总数
    const countResult = await db.collection('product')
      .where(query)
      .count();

    const total = countResult.total;

    // 分页查询
    const skip = (page - 1) * pageSize;
    const listResult = await db.collection('product')
      .where(query)
      .orderBy('created_at', 'desc')
      .skip(skip)
      .limit(pageSize)
      .get();

    // 转换价格从分到元
    const list = (listResult.data || []).map(p => ({
      ...p,
      retail_price: p.retail_price / 100,
      purchase_price: p.purchase_price / 100
    }));

    return {
      code: 0,
      data: {
        list,
        total,
        page,
        pageSize
      }
    };

  } catch (err) {
    console.error('GetProductList error:', err);
    return { code: 500, message: '服务器错误，请稍后重试' };
  }
};
