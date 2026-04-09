/**
 * @fileOverview 获取门店列表云函数
 * @module store/getStoreList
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
  const { page = 1, pageSize = 50, status, keyword } = event;

  try {
    const query = {};

    if (status) {
      query.status = status;
    }

    if (keyword) {
      query.$or = [
        { name: db.RegExp({ regexp: keyword, options: 'i' }) },
        { store_no: db.RegExp({ regexp: keyword, options: 'i' }) }
      ];
    }

    // 查询总数
    const countResult = await db.collection('store')
      .where(query)
      .count();

    // 分页查询
    const skip = (page - 1) * pageSize;
    const listResult = await db.collection('store')
      .where(query)
      .orderBy('created_at', 'desc')
      .skip(skip)
      .limit(pageSize)
      .get();

    return {
      code: 0,
      data: {
        list: listResult.data || [],
        total: countResult.total,
        page,
        pageSize
      }
    };

  } catch (err) {
    console.error('GetStoreList error:', err);
    return { code: 500, message: '服务器错误，请稍后重试' };
  }
};
