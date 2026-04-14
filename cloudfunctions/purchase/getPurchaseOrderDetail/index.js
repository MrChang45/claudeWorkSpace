/**
 * @fileOverview 获取采购单详情云函数
 * @module purchase/getPurchaseOrderDetail
 *
 * 功能说明:
 * - 返回订单信息、商品明细、审核历史
 * - 权限校验：店员仅能查看自己订单，店长可查看本门店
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
  const { id } = event;

  try {
    if (!id) {
      return { code: 400, message: '订单ID不能为空' };
    }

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

    // 查询订单
    const orderRes = await db.collection('purchase_order')
      .doc(id)
      .get();

    if (!orderRes.data) {
      return { code: 404, message: '订单不存在' };
    }

    const order = orderRes.data;

    // 权限校验
    if (user.role === 'SHOP_ASSISTANT' && order.applicant_id !== user._id) {
      return { code: 403, message: '无权查看此订单' };
    }

    if (user.role === 'SHOP_MANAGER' && order.store_id !== user.store_id) {
      return { code: 403, message: '无权查看此订单' };
    }

    // 查询订单明细
    const itemsRes = await db.collection('purchase_order_item')
      .where({ order_id: id })
      .get();

    // 查询审核历史
    const auditRes = await db.collection('audit_log')
      .where({ order_id: id })
      .orderBy('created_at', 'asc')
      .get();

    // 转换金额
    order.report_amount = order.report_amount / 100;
    order.actual_amount = order.actual_amount / 100;
    order.purchase_cost = order.purchase_cost ? order.purchase_cost / 100 : 0;
    order.profit = order.profit ? order.profit / 100 : 0;
    order.profit_rate = order.profit_rate || 0;

    const items = (itemsRes.data || []).map(item => ({
      ...item,
      purchase_price: item.purchase_price / 100,
      retail_price: item.retail_price ? item.retail_price / 100 : null,
      subtotal_report: item.subtotal_report / 100,
      actual_price: item.actual_price ? item.actual_price / 100 : null,
      actual_price_display: item.actual_price ? (item.actual_price / 100).toFixed(2) : null,
      subtotal_actual: item.subtotal_actual ? item.subtotal_actual / 100 : null,
      purchase_status: item.purchase_status || 'NOT_PURCHASED'
    }));

    return {
      code: 0,
      data: {
        order,
        items,
        auditHistory: auditRes.data || []
      }
    };

  } catch (err) {
    console.error('GetPurchaseOrderDetail error:', err);
    return { code: 500, message: '服务器错误，请稍后重试' };
  }
};
