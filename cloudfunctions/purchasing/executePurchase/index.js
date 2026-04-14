/**
 * @fileOverview 执行采购云函数
 * @module purchasing/executePurchase
 *
 * 功能说明:
 * - action='start': APPROVED → PURCHASING（仅改状态，不填金额）
 * - action='complete': PURCHASING → PENDING_DELIVERY（提交实际金额和数量）
 * - 无action: 兼容旧调用，APPROVED → PURCHASING（含明细和金额）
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
  let { orderId, action, items, actualAmount, purchaseCost, addProducts, removeItemId } = event;

  // 调试日志
  console.log('ExecutePurchase received:', { orderId, action, addProducts, removeItemId });

  try {
    if (!orderId) {
      return { code: 400, message: '订单ID不能为空' };
    }

    // 兼容：如果提供了 addProducts 但没有 action，自动设为 addItems
    if (!action && addProducts && Array.isArray(addProducts) && addProducts.length > 0) {
      action = 'addItems';
      console.log('Auto set action to addItems');
    }
    // 兼容：如果提供了 removeItemId 但没有 action，自动设为 removeItem
    if (!action && removeItemId) {
      action = 'removeItem';
      console.log('Auto set action to removeItem');
    }

    console.log('Final action:', action);

    // 查询订单
    const orderRes = await db.collection('purchase_order')
      .doc(orderId)
      .get();

    if (!orderRes.data) {
      return { code: 404, message: '订单不存在' };
    }

    const order = orderRes.data;
    console.log('Order status:', order.status, 'Expected: PURCHASING');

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

    // 验证采购岗权限
    if (user.role !== 'PURCHASER' && user.role !== 'SUPER_ADMIN') {
      return { code: 403, message: '您没有采购执行权限' };
    }

    // 根据 action 分发
    if (action === 'start') {
      return await handleStart(orderId, order);
    } else if (action === 'complete') {
      return await handleComplete(orderId, order, items, actualAmount, purchaseCost);
    } else if (action === 'save') {
      // 保存采购状态和实际数量/单价（不改变订单状态）
      return await handleSave(orderId, order, items, actualAmount, purchaseCost);
    } else if (action === 'addItems') {
      // 采购角色专属：添加商品到订单（无需审核）
      return await handleAddItems(orderId, order, addProducts, user);
    } else if (action === 'removeItem') {
      // 采购角色专属：从订单删除商品（无需审核）
      return await handleRemoveItem(orderId, order, removeItemId, user);
    } else {
      // 兼容旧调用：完整采购流程
      return await handleFullPurchase(orderId, order, items);
    }

  } catch (err) {
    console.error('ExecutePurchase error:', err);
    return { code: 500, message: '服务器错误，请稍后重试' };
  }
};

/**
 * 开始采购：APPROVED → PURCHASING（仅改状态）
 */
async function handleStart(orderId, order) {
  if (order.status !== 'APPROVED') {
    return { code: 400, message: '该订单不是已审核状态，无法开始采购' };
  }

  await db.collection('purchase_order')
    .doc(orderId)
    .update({
      data: {
        status: 'PURCHASING',
        updated_at: new Date()
      }
    });

  return {
    code: 0,
    message: '已开始采购',
    data: { status: 'PURCHASING' }
  };
}

/**
 * 保存采购状态：仅保存数据，订单保持 PURCHASING 状态
 * 支持：实际数量、实际单价、采购状态、整体实际金额、实际采购成本
 */
async function handleSave(orderId, order, items, actualAmount, purchaseCost) {
  if (order.status !== 'PURCHASING') {
    return { code: 400, message: '该订单不是采购中状态，无法保存' };
  }

  // 更新每个商品的实际数量、实际单价、采购状态
  if (items && Array.isArray(items) && items.length > 0) {
    for (const item of items) {
      const { itemId, actualQuantity, actualPrice, purchaseStatus } = item;
      if (!itemId) continue;

      const updateData = {
        updated_at: new Date()
      };

      // 更新实际数量
      if (actualQuantity !== undefined && actualQuantity >= 0) {
        updateData.actual_quantity = actualQuantity;
      }

      // 更新实际单价（元转分）
      if (actualPrice !== undefined && actualPrice >= 0) {
        updateData.actual_price = Math.round(parseFloat(actualPrice) * 100);
        // 重新计算实际小计
        const qty = actualQuantity !== undefined ? actualQuantity : (item.actual_quantity || 0);
        updateData.subtotal_actual = updateData.actual_price * qty;
      }

      // 更新采购状态
      if (purchaseStatus !== undefined) {
        updateData.purchase_status = purchaseStatus;
      }

      await db.collection('purchase_order_item')
        .doc(itemId)
        .update({ data: updateData });
    }
  }

  // 更新订单层面的整体实际金额和采购成本（如果有）
  const orderUpdateData = { updated_at: new Date() };

  if (actualAmount !== undefined && actualAmount !== null && !isNaN(parseFloat(actualAmount))) {
    orderUpdateData.actual_amount = Math.round(parseFloat(actualAmount) * 100);
  }

  if (purchaseCost !== undefined && purchaseCost !== null && !isNaN(parseFloat(purchaseCost))) {
    orderUpdateData.purchase_cost = Math.round(parseFloat(purchaseCost) * 100);
  }

  // 如果有需要更新的订单字段
  if (Object.keys(orderUpdateData).length > 1) {
    await db.collection('purchase_order')
      .doc(orderId)
      .update({ data: orderUpdateData });
  }

  return {
    code: 0,
    message: '保存成功',
    data: { saved: true }
  };
}

/**
 * 完成采购：PURCHASING → PENDING_DELIVERY
 * 支持整体实际金额输入 + 实际采购成本 + 可选的商品数量/单价/采购状态
 */
async function handleComplete(orderId, order, items, actualAmount, purchaseCost) {
  if (order.status !== 'PURCHASING') {
    return { code: 400, message: '该订单不是采购中状态，无法完成采购' };
  }

  // 校验实际金额
  if (actualAmount === undefined || actualAmount === null || isNaN(parseFloat(actualAmount))) {
    return { code: 400, message: '请输入实际执行金额' };
  }

  const actualAmountFen = Math.round(parseFloat(actualAmount) * 100);
  if (actualAmountFen < 0) {
    return { code: 400, message: '实际金额不能为负数' };
  }

  // 处理实际采购成本
  let purchaseCostFen = 0;
  if (purchaseCost !== undefined && purchaseCost !== null && !isNaN(parseFloat(purchaseCost))) {
    purchaseCostFen = Math.round(parseFloat(purchaseCost) * 100);
    if (purchaseCostFen < 0) {
      return { code: 400, message: '实际采购总价不能为负数' };
    }
  }

  // 计算利润和利润率
  const profit = actualAmountFen - purchaseCostFen;
  const profitRate = actualAmountFen > 0 ? Math.round(profit / actualAmountFen * 10000) / 100 : 0;

  // 更新商品明细的实际数量、实际单价、采购状态（可选）
  if (items && Array.isArray(items) && items.length > 0) {
    for (const item of items) {
      const { itemId, actualQuantity, actualPrice, purchaseStatus } = item;
      if (!itemId) continue;

      const updateData = { updated_at: new Date() };

      if (actualQuantity !== undefined && actualQuantity >= 0) {
        updateData.actual_quantity = actualQuantity;
      }
      if (actualPrice !== undefined && actualPrice >= 0) {
        updateData.actual_price = Math.round(parseFloat(actualPrice) * 100);
        // 重新计算实际小计
        const qty = actualQuantity !== undefined ? actualQuantity : (item.actual_quantity || 0);
        updateData.subtotal_actual = updateData.actual_price * qty;
      }
      if (purchaseStatus !== undefined) {
        updateData.purchase_status = purchaseStatus;
      }

      await db.collection('purchase_order_item')
        .doc(itemId)
        .update({ data: updateData });
    }
  }

  // 更新订单状态、实际金额、采购成本和利润
  await db.collection('purchase_order')
    .doc(orderId)
    .update({
      data: {
        status: 'PENDING_DELIVERY',
        actual_amount: actualAmountFen,
        purchase_cost: purchaseCostFen,
        profit: profit,
        profit_rate: profitRate,
        updated_at: new Date()
      }
    });

  return {
    code: 0,
    message: '采购完成，等待到货',
    data: {
      status: 'PENDING_DELIVERY',
      actualAmount: actualAmountFen / 100,
      purchaseCost: purchaseCostFen / 100,
      profit: profit / 100,
      profitRate: profitRate
    }
  };
}

/**
 * 兼容旧调用：完整采购流程 APPROVED → PURCHASING
 */
async function handleFullPurchase(orderId, order, items) {
  if (order.status !== 'APPROVED') {
    return { code: 400, message: '该订单不是已审核状态，无法执行采购' };
  }

  if (!items || !Array.isArray(items) || items.length === 0) {
    return { code: 400, message: '请填写采购执行信息' };
  }

  let totalActualAmount = 0;

  for (const item of items) {
    const { itemId, actualQuantity, actualPrice, purchaseRemark } = item;

    if (!itemId) {
      return { code: 400, message: '订单明细ID不能为空' };
    }

    if (actualQuantity === undefined || actualQuantity < 0) {
      return { code: 400, message: '实际采购数量不能为空或为负数' };
    }

    const itemRes = await db.collection('purchase_order_item')
      .doc(itemId)
      .get();

    if (!itemRes.data) {
      return { code: 400, message: `订单明细不存在: ${itemId}` };
    }

    const originalItem = itemRes.data;
    const execPrice = actualPrice !== undefined ? actualPrice * 100 : originalItem.retail_price || 0;
    const execQuantity = actualQuantity;
    const subtotal = execPrice * execQuantity;

    totalActualAmount += subtotal;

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
}

/**
 * 采购角色添加商品到订单（无需审核，直接生效）
 * 订单状态需为 PURCHASING
 */
async function handleAddItems(orderId, order, addProducts, user) {
  // 只有采购中状态才能添加商品
  if (order.status !== 'PURCHASING') {
    return { code: 400, message: '该订单不是采购中状态，无法添加商品' };
  }

  if (!addProducts || !Array.isArray(addProducts) || addProducts.length === 0) {
    return { code: 400, message: '请选择要添加的商品' };
  }

  // 获取商品ID列表
  const productIds = addProducts.map(p => p.productId);
  if (productIds.length === 0) {
    return { code: 400, message: '商品ID不能为空' };
  }

  // 查询商品信息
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

  // 查询现有订单明细，避免重复添加
  const existingItemsRes = await db.collection('purchase_order_item')
    .where({ order_id: orderId })
    .get();
  const existingProductIds = new Set((existingItemsRes.data || []).map(item => item.product_id));

  // 计算新增商品后的提报金额变化
  let addedAmount = 0;
  const newItems = [];

  for (const p of addProducts) {
    const productId = p.productId;
    const quantity = p.quantity || 1;

    // 检查商品是否存在
    const product = productsMap[productId];
    if (!product) {
      return { code: 400, message: `商品不存在或已下架: ${productId}` };
    }

    // 检查是否已在订单中
    if (existingProductIds.has(productId)) {
      return { code: 400, message: `${product.name} 已在订单中，不能重复添加` };
    }

    const subtotal = product.retail_price * quantity;
    addedAmount += subtotal;

    newItems.push({
      order_id: orderId,
      product_id: product._id,
      product_no: product.product_no || '',
      product_name: product.name,
      category_name: product.category_name || '',
      brand: product.brand || '',
      spec: product.spec || '',
      image_url: product.image_url || '',
      quantity: quantity,
      purchase_price: product.purchase_price || 0,
      retail_price: product.retail_price || 0,
      subtotal_report: subtotal,
      actual_quantity: 0,
      actual_price: 0,
      subtotal_actual: 0,
      created_at: new Date(),
      updated_at: new Date()
    });
  }

  // 批量添加订单明细
  for (const item of newItems) {
    await db.collection('purchase_order_item').add({ data: item });
  }

  // 更新订单的提报金额和商品种类数
  const currentReportAmount = order.report_amount || 0;
  const currentItemCount = order.item_count || 0;

  await db.collection('purchase_order')
    .doc(orderId)
    .update({
      data: {
        report_amount: currentReportAmount + addedAmount,
        item_count: currentItemCount + newItems.length,
        updated_at: new Date()
      }
    });

  return {
    code: 0,
    message: `已添加 ${newItems.length} 种商品`,
    data: {
      addedCount: newItems.length,
      addedAmount: addedAmount / 100
    }
  };
}

/**
 * 采购角色从订单删除商品（无需审核，直接生效）
 * 订单状态需为 PURCHASING
 */
async function handleRemoveItem(orderId, order, removeItemId, user) {
  // 只有采购中状态才能删除商品
  if (order.status !== 'PURCHASING') {
    return { code: 400, message: '该订单不是采购中状态，无法删除商品' };
  }

  if (!removeItemId) {
    return { code: 400, message: '请选择要删除的商品' };
  }

  // 查询要删除的明细
  const itemRes = await db.collection('purchase_order_item')
    .doc(removeItemId)
    .get();

  if (!itemRes.data) {
    return { code: 404, message: '订单明细不存在' };
  }

  const item = itemRes.data;

  // 检查是否属于该订单
  if (item.order_id !== orderId) {
    return { code: 403, message: '该商品不属于此订单' };
  }

  // 计算金额变化
  const removedAmount = item.subtotal_report || 0;

  // 删除订单明细
  await db.collection('purchase_order_item')
    .doc(removeItemId)
    .remove();

  // 更新订单的提报金额和商品种类数
  const currentReportAmount = order.report_amount || 0;
  const currentItemCount = order.item_count || 0;

  await db.collection('purchase_order')
    .doc(orderId)
    .update({
      data: {
        report_amount: Math.max(0, currentReportAmount - removedAmount),
        item_count: Math.max(0, currentItemCount - 1),
        updated_at: new Date()
      }
    });

  return {
    code: 0,
    message: '已删除商品',
    data: {
      removedAmount: removedAmount / 100
    }
  };
}
