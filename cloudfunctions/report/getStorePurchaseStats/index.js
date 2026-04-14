/**
 * @fileOverview 门店采购统计云函数
 * @module report/getStorePurchaseStats
 *
 * 功能说明:
 * - 店长权限：仅限查看本门店数据
 * - 老板权限：可查看指定门店数据（通过storeId参数）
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
  const { storeId, startDate, endDate } = event;

  try {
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

    // 权限检查：店长/超管/老板
    if (!['SHOP_MANAGER', 'SUPER_ADMIN', 'BOSS'].includes(user.role)) {
      return { code: 403, message: '您没有权限' };
    }

    // 确定要查询的门店ID
    let targetStoreId = user.store_id;

    // 老板可以查看指定门店
    if (user.role === 'BOSS' && storeId) {
      targetStoreId = storeId;
    }

    if (!targetStoreId) {
      return { code: 400, message: '请选择门店' };
    }

    // 查询门店名称
    let storeName = user.store_name || '';
    if (storeId && storeId !== user.store_id) {
      try {
        const storeRes = await db.collection('store').doc(storeId).get();
        if (storeRes.data) {
          storeName = storeRes.data.name;
        }
      } catch (e) {
        // 门店不存在，使用空名称
        storeName = '';
      }
    }

    // 构建时间查询
    const timeQuery = { store_id: targetStoreId };

    if (startDate && endDate) {
      const start = new Date(startDate + 'T00:00:00.000Z');
      const end = new Date(endDate + 'T23:59:59.999Z');
      timeQuery.created_at = db.command.gte(start).and(db.command.lte(end));
    } else if (startDate) {
      const start = new Date(startDate + 'T00:00:00.000Z');
      timeQuery.created_at = db.command.gte(start);
    } else if (endDate) {
      const end = new Date(endDate + 'T23:59:59.999Z');
      timeQuery.created_at = db.command.lte(end);
    }

    // 分页查询辅助函数
    async function getAllRecords(collection, query, fieldSpec) {
      const allData = [];
      let skip = 0;
      const limit = 100;
      let hasMore = true;
      while (hasMore) {
        let q = db.collection(collection).where(query).skip(skip).limit(limit);
        if (fieldSpec) q = q.field(fieldSpec);
        const res = await q.get();
        allData.push(...(res.data || []));
        if ((res.data || []).length < limit) {
          hasMore = false;
        } else {
          skip += limit;
        }
      }
      return allData;
    }

    // 统计各状态订单数量
    const statusCounts = {
      total: 0,
      pending_audit: 0,
      approved: 0,
      rejected: 0,
      purchased: 0,
      delivered: 0
    };

    const allOrders = await getAllRecords('purchase_order', timeQuery, { status: true, report_amount: true, actual_amount: true });

    let reportAmount = 0;
    let actualAmount = 0;

    allOrders.forEach(order => {
      // 订单数排除驳回订单
      if (order.status !== 'REJECTED') {
        statusCounts.total++;
        reportAmount += order.report_amount || 0;
      }
      actualAmount += order.actual_amount || 0;

      switch (order.status) {
        case 'PENDING_AUDIT': statusCounts.pending_audit++; break;
        case 'APPROVED': statusCounts.approved++; break;
        case 'REJECTED': statusCounts.rejected++; break;
        case 'PURCHASED': statusCounts.purchased++; break;
        case 'DELIVERED': statusCounts.delivered++; break;
      }
    });

    const difference = actualAmount - reportAmount;
    const differenceRate = reportAmount > 0
      ? (difference / reportAmount * 100).toFixed(2)
      : 0;

    // 月度趋势（近6个月）
    const now = new Date();
    const monthlyTrend = [];

    for (let i = 5; i >= 0; i--) {
      const monthDate = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const nextMonth = new Date(now.getFullYear(), now.getMonth() - i + 1, 0);

      const monthQuery = {
        store_id: targetStoreId,
        created_at: db.command.gte(monthDate).and(db.command.lte(nextMonth))
      };

      const monthReportData = await getAllRecords('purchase_order', {
        ...monthQuery,
        status: db.command.neq('REJECTED')
      }, { report_amount: true });

      const monthActualData = await getAllRecords('purchase_order', {
        ...monthQuery,
        status: db.command.in(['PURCHASED', 'DELIVERED'])
      }, { actual_amount: true });

      let monthReport = 0;
      monthReportData.forEach(o => monthReport += o.report_amount || 0);

      let monthActual = 0;
      monthActualData.forEach(o => monthActual += o.actual_amount || 0);

      monthlyTrend.push({
        month: `${monthDate.getFullYear()}-${(monthDate.getMonth() + 1).toString().padStart(2, '0')}`,
        report_amount: monthReport / 100,
        actual_amount: monthActual / 100
      });
    }

    // 按类别统计 - 排除驳回订单
    const nonRejectedQuery = { ...timeQuery, status: db.command.neq('REJECTED') };
    const ordersForItems = await getAllRecords('purchase_order', nonRejectedQuery, { _id: true });

    const orderIds = ordersForItems.map(o => o._id);
    const categoryStats = [];

    if (orderIds.length > 0) {
      // 分批查询order_item（in操作最多支持100个值）
      const itemData = [];
      for (let i = 0; i < orderIds.length; i += 100) {
        const batchIds = orderIds.slice(i, i + 100);
        const batchItems = await getAllRecords('purchase_order_item', { order_id: db.command.in(batchIds) });
        itemData.push(...batchItems);
      }

      const catMap = {};
      itemData.forEach(item => {
        const catName = item.category_name || '未知';
        if (!catMap[catName]) {
          catMap[catName] = {
            category_name: catName,
            order_count: 0,
            report_amount: 0,
            actual_amount: 0
          };
        }
        catMap[catName].order_count++;
        catMap[catName].report_amount += item.subtotal_report || 0;
        catMap[catName].actual_amount += item.subtotal_actual || 0;
      });

      Object.values(catMap).forEach(stat => {
        categoryStats.push({
          category_name: stat.category_name,
          order_count: stat.order_count,
          report_amount: stat.report_amount / 100,
          actual_amount: stat.actual_amount / 100
        });
      });

      categoryStats.sort((a, b) => b.actual_amount - a.actual_amount);
    }

    return {
      code: 0,
      data: {
        store_name: storeName,
        summary: {
          total_orders: statusCounts.total,
          pending_audit: statusCounts.pending_audit,
          approved: statusCounts.approved,
          rejected: statusCounts.rejected,
          purchased: statusCounts.purchased,
          delivered: statusCounts.delivered,
          report_amount: reportAmount / 100,
          actual_amount: actualAmount / 100,
          difference: difference / 100,
          difference_rate: differenceRate
        },
        monthly_trend: monthlyTrend,
        category_stats: categoryStats.slice(0, 10)
      }
    };

  } catch (err) {
    console.error('GetStorePurchaseStats error:', err);
    return { code: 500, message: '服务器错误，请稍后重试' };
  }
};
