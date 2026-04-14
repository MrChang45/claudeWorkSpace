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
    // 获取当前用户
    const wxContext = cloud.getWXContext();
    const openid = wxContext.OPENID;
    const userId = event.userId || wxContext.USER_ID;

    let user;

    if (userId) {
      const userByIdRes = await db.collection('user').doc(userId).get();
      if (userByIdRes.data) {
        user = userByIdRes.data;
      }
    }

    if (!user && openid) {
      const userRes = await db.collection('user')
        .where({ _openid: openid, status: 'APPROVED' })
        .limit(1)
        .get();
      if (userRes.data && userRes.data.length > 0) {
        user = userRes.data[0];
      }
    }

    if (!user) {
      return { code: 401, message: '用户不存在' };
    }

    // 验证权限：只有审核岗、采购岗、老板、超级管理员可以查看所有订单
    const allowedRoles = ['AUDITOR', 'PURCHASER', 'BOSS', 'SUPER_ADMIN'];
    if (!allowedRoles.includes(user.role)) {
      return { code: 403, message: '无权访问此功能' };
    }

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
