/**
 * @fileOverview 获取我的提报记录云函数
 * @module purchase/getMyPurchaseOrders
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
  const { page = 1, pageSize = 20, status, startDate, endDate } = event;

  try {
    const wxContext = cloud.getWXContext();
    const openid = wxContext.OPENID;
    const userId = event.userId || wxContext.USER_ID;

    let user;

    // 优先通过userId查找
    if (userId) {
      const userByIdRes = await db.collection('user').doc(userId).get();
      if (userByIdRes.data) {
        user = userByIdRes.data;
      }
    }

    // 如果没找到，尝试通过openid查找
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

    // 构建查询条件
    // 店长角色查询门店所有订单，其他角色只查自己的
    let query = {};
    if (user.role === 'SHOP_MANAGER' && user.store_id) {
      query.store_id = user.store_id;
    } else {
      query.applicant_id = user._id;
    }

    if (status) {
      query.status = status;
    }

    if (startDate || endDate) {
      if (startDate) {
        query.created_at = db.command.gte(new Date(startDate));
      }
      if (endDate) {
        if (query.created_at) {
          query.created_at = db.command.gte(new Date(startDate)).and(db.command.lte(new Date(endDate + 'T23:59:59')));
        } else {
          query.created_at = db.command.lte(new Date(endDate + 'T23:59:59'));
        }
      }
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

    // 转换金额从分到元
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
    console.error('GetMyPurchaseOrders error:', err);
    return { code: 500, message: '服务器错误，请稍后重试' };
  }
};
