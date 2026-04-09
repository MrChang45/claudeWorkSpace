/**
 * @fileOverview 重新提报被驳回订单云函数
 * @module purchase/resubmitPurchaseOrder
 *
 * 功能说明:
 * - 重新提报被驳回的订单
 * - 仅原申请人可操作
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
  const { id, items, remark } = event;

  try {
    // 1. 参数校验
    if (!id) {
      return { code: 400, message: '订单ID不能为空' };
    }

    if (!items || !Array.isArray(items) || items.length === 0) {
      return { code: 400, message: '请选择要采购的商品' };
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

    // 3. 查询订单
    const orderRes = await db.collection('purchase_order')
      .doc(id)
      .get();

    if (!orderRes.data) {
      return { code: 404, message: '订单不存在' };
    }

    const order = orderRes.data;

    // 4. 验证权限
    if (order.applicant_id !== user._id) {
      return { code: 403, message: '无权操作此订单' };
    }

    // 5. 验证订单状态
    if (order.status !== 'REJECTED') {
      return { code: 400, message: '该订单不是已驳回状态' };
    }

    // 6. 验证商品并计算金额
    const productIds = items.map(item => item.product_id);
    const productsRes = await db.collection('product')
      .where({
        _id: db.command.in(productIds),
        status: 'ENABLED'
      })
      .get();

    const productsMap = {};
    (productsRes.data || []).forEach(p => {
      productsMap[p._id] = p;
    });

    let totalAmount = 0;
    const orderItems = [];

    for (const item of items) {
      const product = productsMap[item.product_id];

      if (!product) {
        return { code: 400, message: `商品不存在或已下架: ${item.product_id}` };
      }

      if (!item.quantity || item.quantity < 1) {
        return { code: 400, message: `${product.name}的需求数量至少为1` };
      }

      const subtotal = product.purchase_price * item.quantity;
      totalAmount += subtotal;

      orderItems.push({
        product_id: product._id,
        product_no: product.product_no,
        product_name: product.name,
        category_name: product.category_name,
        brand: product.brand,
        spec: product.spec,
        image_url: product.image_url || '',
        quantity: item.quantity,
        purchase_price: product.purchase_price,
        subtotal_report: subtotal
      });
    }

    // 7. 删除原有明细
    await db.collection('purchase_order_item')
      .where({ order_id: id })
      .remove();

    // 8. 创建新明细
    for (const item of orderItems) {
      item.order_id = id;
      item.created_at = new Date();
      item.updated_at = new Date();

      await db.collection('purchase_order_item').add({
        data: item
      });
    }

    // 9. 更新订单
    await db.collection('purchase_order')
      .doc(id)
      .update({
        data: {
          status: 'PENDING_AUDIT',
          report_amount: totalAmount,
          remark: remark || '',
          item_count: items.length,
          reject_reason: '',
          updated_at: new Date()
        }
      });

    return {
      code: 0,
      message: '重新提报成功'
    };

  } catch (err) {
    console.error('ResubmitPurchaseOrder error:', err);
    return { code: 500, message: '服务器错误，请稍后重试' };
  }
};
