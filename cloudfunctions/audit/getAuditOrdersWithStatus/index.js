/**
 * @fileOverview 获取审核订单列表（支持多状态筛选）
 * @module audit/getAuditOrdersWithStatus
 *
 * 功能说明:
 * - 返回所有状态订单，支持按状态筛选
 * - 支持AUDITOR/ SUPER_ADMIN/ BOSS角色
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
  const { status, page = 1, pageSize = 20, startDate, endDate, storeId } = event;

  try {
    const wxContext = cloud.getWXContext();
    const openid = wxContext.OPENID;
    const userId = event.userId || wxContext.USER_ID;

    // 获取当前用户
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

    // 权限校验：AUDITOR / SUPER_ADMIN / BOSS 可访问
    const allowedRoles = ['AUDITOR', 'SUPER_ADMIN', 'BOSS'];
    if (!allowedRoles.includes(user.role)) {
      return { code: 403, message: '无权访问此功能' };
    }

    // 构建查询条件
    const query = {};
    if (status) {
      query.status = status;
    }
    if (storeId) {
      query.store_id = storeId;
    }

    // 日期范围筛选（created_at 是 Date 对象）
    if (startDate && endDate) {
      const start = new Date(startDate + 'T00:00:00.000Z');
      const end = new Date(endDate + 'T23:59:59.999Z');
      query.created_at = db.command.gte(start).and(db.command.lte(end));
    } else if (startDate) {
      query.created_at = db.command.gte(new Date(startDate + 'T00:00:00.000Z'));
    }

    // 分页
    const skip = (page - 1) * pageSize;

    // 查询订单列表
    const orderRes = await db.collection('purchase_order')
      .where(query)
      .orderBy('created_at', 'desc')
      .skip(skip)
      .limit(pageSize)
      .get();

    // 转换金额（分转元）
    const list = (orderRes.data || []).map(order => ({
      ...order,
      report_amount: order.report_amount / 100,
      actual_amount: order.actual_amount / 100
    }));

    return {
      code: 0,
      data: {
        list,
        total: orderRes.total,
        page,
        pageSize
      }
    };

  } catch (err) {
    console.error('GetAuditOrdersWithStatus error:', err);
    return { code: 500, message: '服务器错误，请稍后重试' };
  }
};
