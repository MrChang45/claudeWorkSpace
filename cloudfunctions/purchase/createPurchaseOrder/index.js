/**
 * @fileOverview 创建采购需求单云函数
 * @module purchase/createPurchaseOrder
 *
 * 功能说明:
 * - 门店店员/店长创建采购需求单
 * - 计算提报金额 = Σ(零售价 × 需求数量)
 * - 自动生成订单编号
 * - 验证商品数量不超过系统配置上限
 */

const cloud = require('wx-server-sdk');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
  traceUser: true
});

const db = cloud.database();

/**
 * 生成订单编号
 */
function generateOrderNo() {
  const now = new Date();
  const dateStr = now.toISOString().replace(/[-:T]/g, '').slice(0, 14);
  const random = Math.floor(Math.random() * 1000).toString().padStart(3, '0');
  return `PO_${dateStr}_${random}`;
}

/**
 * 云函数入口
 */
exports.main = async (event, context) => {
  const { items, remark, resubmitOrderId, storeId } = event;

  try {
    // 3. 获取当前用户信息（通过上下文）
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
        .where({
          _openid: openid,
          status: 'APPROVED'
        })
        .limit(1)
        .get();
      if (userRes.data && userRes.data.length > 0) {
        user = userRes.data[0];
      }
    }

    if (!user) {
      return { code: 401, message: '用户不存在或账号已停用' };
    }

    // 采购角色(PURCHASER)可以指定目标门店代门店提报
    // 其他角色必须使用自己的门店
    let targetStoreId = user.store_id;
    let targetStoreName = '';

    if (user.role === 'PURCHASER' && storeId) {
      // 采购角色允许指定门店
      targetStoreId = storeId;
    }

    if (!targetStoreId) {
      return { code: 400, message: '您没有关联门店，无法提报采购' };
    }

    // 3.5. 重新提报：验证原订单（移到获取用户之后）
    if (resubmitOrderId) {
      const oldOrderRes = await db.collection('purchase_order').doc(resubmitOrderId).get();
      const oldOrder = oldOrderRes.data;

      if (!oldOrder) {
        return { code: 404, message: '原订单不存在' };
      }
      if (oldOrder.status !== 'REJECTED') {
        return { code: 400, message: '该订单不是已驳回状态' };
      }
      if (oldOrder.applicant_id !== user._id) {
        return { code: 403, message: '无权操作此订单' };
      }
    }

    // 4. 参数校验
    if (!items || !Array.isArray(items) || items.length === 0) {
      return { code: 400, message: '请选择要采购的商品' };
    }

    // 5. 获取系统配置（单次提报上限）
    const configRes = await db.collection('system_config')
      .where({ config_key: 'max_products_per_order' })
      .limit(1)
      .get();

    const maxProducts = configRes.data && configRes.data[0]
      ? parseInt(configRes.data[0].config_value, 10)
      : 50;

    if (items.length > maxProducts) {
      return { code: 400, message: `单次提报商品种类不能超过${maxProducts}种` };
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

      const subtotal = product.retail_price * item.quantity;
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
        retail_price: product.retail_price,
        subtotal_report: subtotal
      });
    }

    // 7. 获取门店信息
    const storeRes = await db.collection('store')
      .doc(targetStoreId)
      .get();

    if (!storeRes.data) {
      return { code: 400, message: '门店不存在' };
    }

    // 8. 生成订单编号
    let orderNo = generateOrderNo();
    let exist = await db.collection('purchase_order')
      .where({ order_no: orderNo })
      .count();

    while (exist.total > 0) {
      orderNo = generateOrderNo();
      exist = await db.collection('purchase_order')
        .where({ order_no: orderNo })
        .count();
    }

    // 9. 删除原驳回订单及其明细（重新提报场景，先于创建新订单）
    if (resubmitOrderId) {
      await db.collection('purchase_order_item')
        .where({ order_id: resubmitOrderId })
        .remove();
      await db.collection('purchase_order')
        .doc(resubmitOrderId)
        .remove();
    }

    // 10. 创建采购订单
    const orderResult = await db.collection('purchase_order').add({
      data: {
        order_no: orderNo,
        store_id: targetStoreId,
        store_name: storeRes.data.name,
        applicant_id: user._id,
        applicant_name: user.name,
        status: 'PENDING_AUDIT',
        report_amount: totalAmount,
        actual_amount: 0,
        remark: remark || '',
        item_count: items.length,
        created_at: new Date(),
        updated_at: new Date()
      }
    });

    // 11. 创建订单明细
    for (const item of orderItems) {
      item.order_id = orderResult._id;
      item.created_at = new Date();
      item.updated_at = new Date();

      await db.collection('purchase_order_item').add({
        data: item
      });
    }

    return {
      code: 0,
      message: resubmitOrderId ? '重新提报成功' : '采购需求提交成功',
      data: {
        orderId: orderResult._id,
        orderNo
      }
    };

  } catch (err) {
    console.error('CreatePurchaseOrder error:', err);
    return { code: 500, message: '服务器错误，请稍后重试' };
  }
};
