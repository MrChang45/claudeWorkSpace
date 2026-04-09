/**
 * @fileOverview 执行采购云函数
 * @module purchasing/executePurchase
 *
 * 功能说明:
 * - 采购岗执行采购
 * - 计算实际执行金额
 * - 更新订单状态为PURCHASED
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
  const { orderId, items } = event;

  try {
    // 1. 参数校验
    if (!orderId) {
      return { code: 400, message: '订单ID不能为空' };
    }

    if (!items || !Array.isArray(items) || items.length === 0) {
      return { code: 400, message: '请填写采购执行信息' };
    }

    // 2. 获取当前用户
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

    // 3. 验证采购岗权限
    if (user.role !== 'PURCHASER' && user.role !== 'SUPER_ADMIN') {
      return { code: 403, message: '您没有采购执行权限' };
    }

    // 4. 查询订单
    const orderRes = await db.collection('purchase_order')
      .doc(orderId)
      .get();

    if (!orderRes.data) {
      return { code: 404, message: '订单不存在' };
    }

    const order = orderRes.data;

    // 5. 验证订单状态
    if (order.status !== 'APPROVED') {
      return { code: 400, message: '该订单不是已审核状态，无法执行采购' };
    }

    // 6. 更新订单明细
    let totalActualAmount = 0;

    for (const item of items) {
      const { itemId, actualQuantity, actualPrice, purchaseRemark } = item;

      if (!itemId) {
        return { code: 400, message: '订单明细ID不能为空' };
      }

      if (actualQuantity === undefined || actualQuantity < 0) {
        return { code: 400, message: '实际采购数量不能为空或为负数' };
      }

      // 查询原明细
      const itemRes = await db.collection('purchase_order_item')
        .doc(itemId)
        .get();

      if (!itemRes.data) {
        return { code: 400, message: `订单明细不存在: ${itemId}` };
      }

      const originalItem = itemRes.data;
      const execPrice = actualPrice !== undefined ? actualPrice * 100 : originalItem.purchase_price;
      const execQuantity = actualQuantity;
      const subtotal = execPrice * execQuantity;

      totalActualAmount += subtotal;

      // 更新明细
      await db.collection('purchase_order_item')
        .doc(itemId)
        .update({
          data: {
            actual_quantity: execQuantity,
            actual_price: execPrice,
            subtotal_actual: subtotal,
            purchase_remark: purchaseRemark || '',
            updated_at: new Date()
          }
        });
    }

    // 7. 更新订单状态：采购中
    await db.collection('purchase_order')
      .doc(orderId)
      .update({
        data: {
          status: 'PURCHASING',
          actual_amount: totalActualAmount,
          updated_at: new Date()
        }
      });

    return {
      code: 0,
      message: '采购执行完成',
      data: {
        actualAmount: totalActualAmount / 100
      }
    };

  } catch (err) {
    console.error('ExecutePurchase error:', err);
    return { code: 500, message: '服务器错误，请稍后重试' };
  }
};
