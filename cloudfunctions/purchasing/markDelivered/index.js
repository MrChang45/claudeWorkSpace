/**
 * @fileOverview 标记已到货云函数
 * @module purchasing/markDelivered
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
  const { orderId } = event;

  try {
    if (!orderId) {
      return { code: 400, message: '订单ID不能为空' };
    }

    // 获取当前用户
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

    // 验证采购岗权限
    if (user.role !== 'PURCHASER' && user.role !== 'SUPER_ADMIN') {
      return { code: 403, message: '您没有权限' };
    }

    // 查询订单
    const orderRes = await db.collection('purchase_order')
      .doc(orderId)
      .get();

    if (!orderRes.data) {
      return { code: 404, message: '订单不存在' };
    }

    const order = orderRes.data;

    // 验证订单状态
    if (event.markReceived) {
      // 签收确认：待到货 → 已到货
      if (order.status !== 'PENDING_DELIVERY') {
        return { code: 400, message: '该订单不是待到货状态，无法确认签收' };
      }

      // 更新订单状态：已到货
      await db.collection('purchase_order')
        .doc(orderId)
        .update({
          data: {
            status: 'DELIVERED',
            updated_at: new Date()
          }
        });

      return {
        code: 0,
        message: '已确认签收'
      };
    } else {
      // 标记待到货：采购中 → 待到货
      if (order.status !== 'PURCHASING') {
        return { code: 400, message: '该订单不是采购中状态，无法标记到货' };
      }

      // 更新订单状态：待到货
      await db.collection('purchase_order')
        .doc(orderId)
        .update({
          data: {
            status: 'PENDING_DELIVERY',
            updated_at: new Date()
          }
        });

      return {
        code: 0,
        message: '已标记为待到货'
      };
    }

  } catch (err) {
    console.error('MarkDelivered error:', err);
    return { code: 500, message: '服务器错误，请稍后重试' };
  }
};
