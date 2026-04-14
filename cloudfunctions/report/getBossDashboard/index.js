/**
 * @fileOverview 老板大盘数据云函数
 * @module report/getBossDashboard
 *
 * 功能说明:
 * - 返回全局采购数据大盘
 * - 今日数据、本月数据、年趋势
 */

const cloud = require('wx-server-sdk');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
  traceUser: true
});

const db = cloud.database();

/**
 * 获取本月开始和结束时间
 */
function getMonthRange(year, month) {
  const start = new Date(year, month - 1, 1);
  const end = new Date(year, month, 0, 23, 59, 59);
  return { start, end };
}

/**
 * 获取今年开始时间
 */
function getYearStart(year) {
  return new Date(year, 0, 1);
}

/**
 * 云函数入口
 */
exports.main = async (event, context) => {
  try {
    // 获取当前用户
    const wxContext = cloud.getWXContext();
    const openid = wxContext.OPENID;
    const userId = event.userId || wxContext.USER_ID;

    let user;

    // 优先通过userId查找（超管场景）
    if (userId) {
      const userByIdRes = await db.collection('user')
        .doc(userId)
        .get();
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

    // 验证老板权限
    if (user.role !== 'BOSS' && user.role !== 'SUPER_ADMIN') {
      return { code: 403, message: '您没有权限查看此报表' };
    }

    const now = new Date();
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth() + 1;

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

    // 今日统计数据
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const todayEnd = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59);

    // 今日统计 - 剔除驳回订单
    const todayCountRes = await db.collection('purchase_order')
      .where({
        created_at: db.command.gte(todayStart).and(db.command.lte(todayEnd)),
        status: db.command.neq('REJECTED')
      })
      .count();

    const pendingAuditRes = await db.collection('purchase_order')
      .where({ status: 'PENDING_AUDIT' })
      .count();

    const pendingPurchaseRes = await db.collection('purchase_order')
      .where({ status: 'APPROVED' })
      .count();

    // 本月统计数据
    const monthRange = getMonthRange(currentYear, currentMonth);

    // 本月提报金额 - 剔除驳回订单
    const monthReportData = await getAllRecords('purchase_order', {
      created_at: db.command.gte(monthRange.start).and(db.command.lte(monthRange.end)),
      status: db.command.neq('REJECTED')
    }, { report_amount: true, status: true });

    let monthReportAmount = 0;
    monthReportData.forEach(order => {
      monthReportAmount += order.report_amount || 0;
    });

    // 本月实际执行金额（已采购+已到货）
    const monthActualData = await getAllRecords('purchase_order', {
      status: db.command.in(['PURCHASED', 'DELIVERED']),
      created_at: db.command.gte(monthRange.start).and(db.command.lte(monthRange.end))
    }, { actual_amount: true });

    let monthActualAmount = 0;
    monthActualData.forEach(order => {
      monthActualAmount += order.actual_amount || 0;
    });

    // 本月待执行金额（已通过审核但未采购）
    const monthPendingData = await getAllRecords('purchase_order', {
      status: 'APPROVED',
      created_at: db.command.gte(monthRange.start).and(db.command.lte(monthRange.end))
    }, { report_amount: true });

    let monthPendingAmount = 0;
    monthPendingData.forEach(order => {
      monthPendingAmount += order.report_amount || 0;
    });

    // 年度趋势（近12个月）
    const yearStart = getYearStart(currentYear);
    const yearTrend = [];

    for (let i = 0; i < 12; i++) {
      const monthDate = new Date(currentYear, currentMonth - 1 - i, 1);
      if (monthDate < yearStart) break;

      const m = monthDate.getMonth() + 1;
      const range = getMonthRange(monthDate.getFullYear(), m);

      // 提报金额 - 剔除驳回订单
      const reportData = await getAllRecords('purchase_order', {
        created_at: db.command.gte(range.start).and(db.command.lte(range.end)),
        status: db.command.neq('REJECTED')
      }, { report_amount: true });

      const actualData = await getAllRecords('purchase_order', {
        status: db.command.in(['PURCHASED', 'DELIVERED']),
        created_at: db.command.gte(range.start).and(db.command.lte(range.end))
      }, { actual_amount: true });

      const pendingData = await getAllRecords('purchase_order', {
        status: 'APPROVED',
        created_at: db.command.gte(range.start).and(db.command.lte(range.end))
      }, { report_amount: true });

      let reportAmount = 0;
      reportData.forEach(o => reportAmount += o.report_amount || 0);

      let actualAmount = 0;
      actualData.forEach(o => actualAmount += o.actual_amount || 0);

      let pendingAmount = 0;
      pendingData.forEach(o => pendingAmount += o.report_amount || 0);

      yearTrend.unshift({
        month: `${monthDate.getFullYear()}-${m.toString().padStart(2, '0')}`,
        report_amount: reportAmount / 100,
        actual_amount: actualAmount / 100,
        pending_amount: pendingAmount / 100
      });
    }

    return {
      code: 0,
      data: {
        today: {
          new_orders: todayCountRes.total,
          pending_audit: pendingAuditRes.total,
          pending_purchase: pendingPurchaseRes.total
        },
        month: {
          report_amount: monthReportAmount / 100,
          actual_amount: monthActualAmount / 100,
          pending_amount: monthPendingAmount / 100,
          order_count: monthReportData.length
        },
        year_trend: yearTrend
      }
    };

  } catch (err) {
    console.error('GetBossDashboard error:', err);
    return { code: 500, message: '服务器错误，请稍后重试' };
  }
};
