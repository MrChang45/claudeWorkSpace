/**
 * @fileOverview 获取商品类别列表云函数
 * @module category/getCategoryList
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
  const { categoryType, status, includeDisabled = false } = event;

  try {
    const query = {};

    if (categoryType) {
      query.category_type = categoryType;
    }

    // 默认不显示禁用的类别
    if (!includeDisabled) {
      query.status = 'ENABLED';
    } else if (status) {
      query.status = status;
    }

    // 查询列表
    const listResult = await db.collection('product_category')
      .where(query)
      .orderBy('sort_order', 'asc')
      .get();

    // 构树形结构（如果有parent_id支持）
    const list = listResult.data || [];

    // 按层级分组
    const rootCategories = list.filter(c => !c.parent_id || c.level === 1);
    const childCategories = list.filter(c => c.parent_id && c.level > 1);

    // 构建树
    const tree = rootCategories.map(root => ({
      ...root,
      children: childCategories.filter(c => c.parent_id === root._id)
    }));

    return {
      code: 0,
      data: {
        list,
        tree,
        total: list.length
      }
    };

  } catch (err) {
    console.error('GetCategoryList error:', err);
    return { code: 500, message: '服务器错误，请稍后重试' };
  }
};
