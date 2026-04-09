/**
 * @fileOverview 获取全部采购单云函数
 * @module purchasing/getAllPurchaseOrders
 *
 * 功能说明:
 * - 采购岗可查看所有采购单，不限状态
 * - 支持按状态/门店/时间筛选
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
    status,
    storeId,
    startDate,
    endDate,
    keyword
  } = event;

  try {
    const query = {};

    if (status) {
      query.status = status;
    }

    if (storeId) {
      query.store_id = storeId;
    }

    if (startDate || endDate) {
      query.created_at = {};
      if (startDate) {
        query.created_at.$gte = new Date(startDate);
      }
      if (endDate) {
        query.created_at.$lte = new Date(endDate + 'T23:59:59');
      }
    }

    if (keyword) {
      query.$or = [
        { order_no: db.RegExp({ regexp: keyword, options: 'i' }) },
        { store_name: db.RegExp({ regexp: keyword, options: 'i' }) }
      ];
    }

    // 查询总数
    const countResult = await db.collection('purchase_order')
      .where(query)
      .count();

    // 分页查询
    const skip = (page - 1) * pageSize;
    const listResult = await db.collection('purchase_order')
      .where(query)
      .orderBy('created_at', 'desc')
      .skip(skip)
      .limit(pageSize)
      .get();

    // 转换金额
    const list = (listResult.data || []).map(order => ({
      ...order,
      report_amount: order.report_amount / 100,
      actual_amount: order.actual_amount / 100
    }));

    return {
      code: 0,
      data: {
        list,
        total: countResult.total,
        page,
        pageSize
      }
    };

  } catch (err) {
    console.error('GetAllPurchaseOrders error:', err);
    return { code: 500, message: '服务器错误，请稍后重试' };
  }
};
