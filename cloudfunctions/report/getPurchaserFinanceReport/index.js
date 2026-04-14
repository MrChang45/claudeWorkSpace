/**
 * @fileOverview 采购岗财务统计报表云函数
 * @module report/getPurchaserFinanceReport
 *
 * 功能说明:
 * - type='summary': 汇总统计（总采购成本、总销售金额、总利润、利润率等）
 * - type='byOrder': 按次统计（每次采购的财务明细）
 * - type='byProduct': 按商品统计（每个商品的采购成本和利润分析）
 * - type='byMonth': 按月统计
 * - type='byYear': 按年统计
 * - type='trend': 趋势数据（月度采购成本、销售金额、利润变化）
 */

const cloud = require('wx-server-sdk');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
  traceUser: true
});

const db = cloud.database();
const _ = db.command;

/**
 * 云函数入口
 */
exports.main = async (event, context) => {
  const {
    type = 'summary',
    startDate,
    endDate,
    status,
    storeId,
    minAmount,
    maxAmount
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

    if (user.role !== 'PURCHASER' && user.role !== 'SUPER_ADMIN') {
      return { code: 403, message: '您没有权限查看此报表' };
    }

    // 构建基础查询条件
    const query = buildQuery(startDate, endDate, status, storeId, minAmount, maxAmount);

    // 查询符合条件的订单
    const orders = await queryOrders(query);

    // 查询所有订单明细（用于按商品统计）
    const orderIds = orders.map(o => o._id);
    let allItems = [];
    if (orderIds.length > 0) {
      // 分批查询（每批最多100条）
      for (let i = 0; i < orderIds.length; i += 100) {
        const batchIds = orderIds.slice(i, i + 100);
        const itemsRes = await db.collection('purchase_order_item')
          .where({ order_id: _.in(batchIds) })
          .get();
        allItems = allItems.concat(itemsRes.data || []);
      }
    }

    // 根据类型返回数据
    switch (type) {
      case 'summary':
        return { code: 0, data: computeSummary(orders) };
      case 'byOrder':
        return { code: 0, data: { list: computeByOrder(orders) } };
      case 'byProduct':
        return { code: 0, data: { list: computeByProduct(orders, allItems) } };
      case 'byMonth':
        return { code: 0, data: { list: computeByMonth(orders) } };
      case 'byYear':
        return { code: 0, data: { list: computeByYear(orders) } };
      case 'trend':
        return { code: 0, data: computeTrend(orders) };
      default:
        return { code: 400, message: '不支持的报表类型' };
    }

  } catch (err) {
    console.error('GetPurchaserFinanceReport error:', err);
    return { code: 500, message: '服务器错误，请稍后重试' };
  }
};

/**
 * 构建查询条件
 */
function buildQuery(startDate, endDate, status, storeId, minAmount, maxAmount) {
  const query = {};

  // 时间范围
  if (startDate || endDate) {
    query.created_at = {};
    if (startDate) {
      query.created_at = _.gte(new Date(startDate));
    }
    if (endDate) {
      const end = new Date(endDate);
      end.setHours(23, 59, 59, 999);
      if (query.created_at === _.gte) {
        query.created_at = _.gte(new Date(startDate)).and(_.lte(end));
      } else {
        query.created_at = _.lte(end);
      }
    }
  }

  // 状态筛选
  if (status) {
    query.status = status;
  } else {
    // 默认排除待审核和已驳回
    query.status = _.in(['APPROVED', 'PURCHASING', 'PENDING_DELIVERY', 'DELIVERED']);
  }

  // 门店筛选
  if (storeId) {
    query.store_id = storeId;
  }

  // 金额范围（基于提报金额，单位：元 -> 分）
  if (minAmount !== undefined || maxAmount !== undefined) {
    query.report_amount = {};
    if (minAmount !== undefined) {
      query.report_amount = _.gte(Math.round(parseFloat(minAmount) * 100));
    }
    if (maxAmount !== undefined) {
      const maxFen = Math.round(parseFloat(maxAmount) * 100);
      if (query.report_amount === _.gte) {
        query.report_amount = _.gte(Math.round(parseFloat(minAmount) * 100)).and(_.lte(maxFen));
      } else {
        query.report_amount = _.lte(maxFen);
      }
    }
  }

  return query;
}

/**
 * 查询订单
 */
async function queryOrders(query) {
  const allOrders = [];
  let page = 0;
  const pageSize = 100;
  let hasMore = true;

  while (hasMore) {
    const res = await db.collection('purchase_order')
      .where(query)
      .orderBy('created_at', 'desc')
      .skip(page * pageSize)
      .limit(pageSize)
      .get();

    allOrders.push(...(res.data || []));
    hasMore = (res.data || []).length === pageSize;
    page++;

    // 安全限制，最多查询1000条
    if (page > 10) break;
  }

  return allOrders;
}

/**
 * 计算汇总统计
 */
function computeSummary(orders) {
  let totalPurchaseCost = 0;
  let totalActualAmount = 0;
  let totalReportAmount = 0;
  let totalProfit = 0;
  let orderCount = orders.length;
  let completedCount = 0;

  orders.forEach(order => {
    totalReportAmount += order.report_amount || 0;
    totalActualAmount += order.actual_amount || 0;
    totalPurchaseCost += order.purchase_cost || 0;

    if (['PENDING_DELIVERY', 'DELIVERED'].includes(order.status)) {
      completedCount++;
    }
  });

  totalProfit = totalActualAmount - totalPurchaseCost;

  const profitRate = totalActualAmount > 0
    ? Math.round(totalProfit / totalActualAmount * 10000) / 100
    : 0;

  const avgOrderCost = completedCount > 0
    ? Math.round(totalPurchaseCost / completedCount * 100) / 100
    : 0;

  // 成本控制偏差 = (采购成本 - 提报金额) / 提报金额
  const budgetVariance = totalReportAmount > 0
    ? Math.round((totalPurchaseCost - totalReportAmount) / totalReportAmount * 10000) / 100
    : 0;

  return {
    totalPurchaseCost: totalPurchaseCost / 100,
    totalActualAmount: totalActualAmount / 100,
    totalReportAmount: totalReportAmount / 100,
    totalProfit: totalProfit / 100,
    profitRate,
    avgOrderCost: avgOrderCost / 100,
    orderCount,
    completedCount,
    budgetVariance
  };
}

/**
 * 按次统计
 */
function computeByOrder(orders) {
  return orders.map(order => ({
    orderId: order._id,
    orderNo: order.order_no,
    storeName: order.store_name || '',
    applicantName: order.applicant_name || '',
    reportAmount: (order.report_amount || 0) / 100,
    actualAmount: (order.actual_amount || 0) / 100,
    purchaseCost: (order.purchase_cost || 0) / 100,
    profit: ((order.actual_amount || 0) - (order.purchase_cost || 0)) / 100,
    profitRate: order.actual_amount > 0
      ? Math.round(((order.actual_amount || 0) - (order.purchase_cost || 0)) / order.actual_amount * 10000) / 100
      : 0,
    status: order.status,
    createdAt: order.created_at
  }));
}

/**
 * 按商品统计
 */
function computeByProduct(orders, allItems) {
  // 构建orderId -> order映射
  const orderMap = {};
  orders.forEach(o => { orderMap[o._id] = o; });

  // 按商品聚合
  const productMap = {};
  allItems.forEach(item => {
    const order = orderMap[item.order_id];
    if (!order) return;

    const pid = item.product_id;
    if (!productMap[pid]) {
      productMap[pid] = {
        productId: pid,
        productName: item.product_name || '',
        brand: item.brand || '',
        spec: item.spec || '',
        totalQuantity: 0,
        totalActualQuantity: 0,
        totalRetailAmount: 0,
        totalPurchaseCost: 0,
        orderCount: 0
      };
    }

    const p = productMap[pid];
    p.totalQuantity += item.quantity || 0;
    p.totalActualQuantity += item.actual_quantity || 0;
    // 零售金额 = 零售单价 * 数量（分）
    p.totalRetailAmount += (item.retail_price || 0) * (item.quantity || 0);

    // 如果订单有采购成本，按比例分摊
    if (order.purchase_cost > 0 && order.actual_amount > 0) {
      // 按此商品的零售金额占比分摊采购成本
      const itemRetail = (item.retail_price || 0) * (item.quantity || 0);
      const ratio = itemRetail / (order.report_amount || 1);
      p.totalPurchaseCost += Math.round(order.purchase_cost * ratio);
    }

    p.orderCount++;
  });

  // 转为数组并计算利润
  const list = Object.values(productMap).map(p => {
    const profit = p.totalRetailAmount - p.totalPurchaseCost;
    const profitRate = p.totalRetailAmount > 0
      ? Math.round(profit / p.totalRetailAmount * 10000) / 100
      : 0;

    return {
      ...p,
      totalRetailAmount: p.totalRetailAmount / 100,
      totalPurchaseCost: p.totalPurchaseCost / 100,
      profit: profit / 100,
      profitRate
    };
  });

  // 按采购成本降序
  list.sort((a, b) => b.totalPurchaseCost - a.totalPurchaseCost);

  return list;
}

/**
 * 按月统计
 */
function computeByMonth(orders) {
  const monthMap = {};

  orders.forEach(order => {
    const d = new Date(order.created_at);
    const month = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;

    if (!monthMap[month]) {
      monthMap[month] = {
        month,
        purchaseCost: 0,
        actualAmount: 0,
        reportAmount: 0,
        profit: 0,
        orderCount: 0
      };
    }

    const m = monthMap[month];
    m.purchaseCost += order.purchase_cost || 0;
    m.actualAmount += order.actual_amount || 0;
    m.reportAmount += order.report_amount || 0;
    m.profit += (order.actual_amount || 0) - (order.purchase_cost || 0);
    m.orderCount++;
  });

  // 转为数组并计算利润率
  const list = Object.values(monthMap).map(m => ({
    ...m,
    purchaseCost: m.purchaseCost / 100,
    actualAmount: m.actualAmount / 100,
    reportAmount: m.reportAmount / 100,
    profit: m.profit / 100,
    profitRate: m.actualAmount > 0
      ? Math.round(m.profit / m.actualAmount * 10000) / 100
      : 0
  }));

  // 按月份升序
  list.sort((a, b) => a.month.localeCompare(b.month));

  return list;
}

/**
 * 按年统计
 */
function computeByYear(orders) {
  const yearMap = {};

  orders.forEach(order => {
    const d = new Date(order.created_at);
    const year = `${d.getFullYear()}`;

    if (!yearMap[year]) {
      yearMap[year] = {
        year,
        purchaseCost: 0,
        actualAmount: 0,
        reportAmount: 0,
        profit: 0,
        orderCount: 0
      };
    }

    const y = yearMap[year];
    y.purchaseCost += order.purchase_cost || 0;
    y.actualAmount += order.actual_amount || 0;
    y.reportAmount += order.report_amount || 0;
    y.profit += (order.actual_amount || 0) - (order.purchase_cost || 0);
    y.orderCount++;
  });

  const list = Object.values(yearMap).map(y => ({
    ...y,
    purchaseCost: y.purchaseCost / 100,
    actualAmount: y.actualAmount / 100,
    reportAmount: y.reportAmount / 100,
    profit: y.profit / 100,
    profitRate: y.actualAmount > 0
      ? Math.round(y.profit / y.actualAmount * 10000) / 100
      : 0
  }));

  list.sort((a, b) => a.year.localeCompare(b.year));

  return list;
}

/**
 * 趋势数据
 */
function computeTrend(orders) {
  const monthData = computeByMonth(orders);

  return {
    months: monthData.map(m => m.month),
    purchaseCosts: monthData.map(m => m.purchaseCost),
    actualAmounts: monthData.map(m => m.actualAmount),
    profits: monthData.map(m => m.profit)
  };
}
