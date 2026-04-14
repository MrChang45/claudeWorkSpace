/**
 * @fileOverview 审核员采购统计云函数
 * @module report/getAuditorPurchaseStats
 *
 * 功能说明:
 * - 审核员权限：可查看所有门店数据
 * - 支持按门店和年月筛选
 * - 返回提报金额、实际执行、待执行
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
  const { storeId, yearMonth } = event;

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

    // 权限检查：AUDITOR / SUPER_ADMIN / BOSS
    const allowedRoles = ['AUDITOR', 'SUPER_ADMIN', 'BOSS'];
    if (!allowedRoles.includes(user.role)) {
      return { code: 403, message: '您没有权限' };
    }

    // 构建查询条件
    const query = {};

    // 按门店筛选
    if (storeId) {
      query.store_id = storeId;
    }

    // 按年月筛选
    if (yearMonth) {
      const [year, month] = yearMonth.split('-').map(Number);
      const startDate = new Date(year, month - 1, 1);
      const endDate = new Date(year, month, 0, 23, 59, 59);
      query.created_at = db.command.gte(startDate).and(db.command.lte(endDate));
    }

    // 查询所有符合条件的订单（分页）
    const allOrders = [];
    let skip = 0;
    const limit = 100;
    let hasMore = true;
    while (hasMore) {
      const res = await db.collection('purchase_order')
        .where(query)
        .field({
          status: true,
          report_amount: true,
          actual_amount: true
        })
        .skip(skip)
        .limit(limit)
        .get();
      allOrders.push(...(res.data || []));
      if ((res.data || []).length < limit) {
        hasMore = false;
      } else {
        skip += limit;
      }
    }

    // 统计计算
    let reportAmount = 0; // 提报金额
    let actualAmount = 0; // 实际执行金额
    let pendingAmount = 0; // 待执行金额

    // 已完成订单（已到货）的提报金额
    let completedReportAmount = 0;

    const statusCounts = {
      total: 0,
      pending_audit: 0,
      approved: 0,
      rejected: 0,
      purchasing: 0,
      pending_delivery: 0,
      delivered: 0
    };

    allOrders.forEach(order => {
      statusCounts.total++;
      const reportAmt = order.report_amount || 0;
      const actualAmt = order.actual_amount || 0;

      // 驳回的订单不计入提报金额
      if (order.status !== 'REJECTED') {
        reportAmount += reportAmt;
      }

      switch (order.status) {
        case 'PENDING_AUDIT':
          statusCounts.pending_audit++;
          pendingAmount += reportAmt; // 待审核的也算待执行
          break;
        case 'APPROVED':
          statusCounts.approved++;
          pendingAmount += reportAmt; // 待采购的也算待执行
          break;
        case 'REJECTED':
          statusCounts.rejected++;
          break;
        case 'PURCHASING':
          statusCounts.purchasing++;
          pendingAmount += reportAmt; // 采购中的算待执行
          break;
        case 'PENDING_DELIVERY':
          statusCounts.pending_delivery++;
          pendingAmount += reportAmt; // 待到货的算待执行
          break;
        case 'DELIVERED':
          statusCounts.delivered++;
          actualAmount += actualAmt > 0 ? actualAmt : reportAmt;
          completedReportAmount += reportAmt;
          break;
      }
    });

    // 如果实际金额没有，则用提报金额代替
    if (actualAmount === 0 && statusCounts.delivered > 0) {
      actualAmount = completedReportAmount;
    }

    // 获取门店列表（如果有storeId则只查该门店）
    let stores = [];
    if (storeId) {
      const storeRes = await db.collection('store').doc(storeId).get();
      if (storeRes.data) {
        stores = [{ _id: storeRes.data._id, name: storeRes.data.name }];
      }
    } else {
      const storeRes = await db.collection('store')
        .where({ status: 'ENABLED' })
        .field({ _id: true, name: true })
        .get();
      stores = storeRes.data || [];
    }

    return {
      code: 0,
      data: {
        store_name: storeId ? (stores[0]?.name || '') : '全部门店',
        summary: {
          total_orders: statusCounts.total,
          pending_audit: statusCounts.pending_audit,
          approved: statusCounts.approved,
          rejected: statusCounts.rejected,
          purchasing: statusCounts.purchasing,
          pending_delivery: statusCounts.pending_delivery,
          delivered: statusCounts.delivered,
          report_amount: reportAmount / 100, // 提报金额
          actual_amount: actualAmount / 100, // 实际执行金额
          pending_amount: pendingAmount / 100 // 待执行金额
        },
        stores
      }
    };

  } catch (err) {
    console.error('GetAuditorPurchaseStats error:', err);
    return { code: 500, message: '服务器错误，请稍后重试' };
  }
};
