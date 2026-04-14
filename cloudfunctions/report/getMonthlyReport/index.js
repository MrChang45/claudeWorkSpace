/**
 * @fileOverview 月度收支报表云函数
 * @module report/getMonthlyReport
 */

const cloud = require('wx-server-sdk');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
  traceUser: true
});

const db = cloud.database();

/**
 * 获取指定月份的时间范围
 */
function getMonthRange(year, month) {
  const start = new Date(year, month - 1, 1);
  const end = new Date(year, month, 0, 23, 59, 59);
  return { start, end };
}

/**
 * 云函数入口
 */
exports.main = async (event, context) => {
  const { year, month, viewType = 'MONTH' } = event;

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

    if (user.role !== 'BOSS' && user.role !== 'SUPER_ADMIN') {
      return { code: 403, message: '您没有权限' };
    }

    const currentYear = year || new Date().getFullYear();
    const currentMonth = month || new Date().getMonth() + 1;

    // 构建查询结果
    let overview = {
      report_amount: 0,
      actual_amount: 0,
      pending_amount: 0,
      difference: 0,
      difference_rate: 0
    };

    const trend = [];
    const composition = [];
    const details = [];

    // 根据viewType确定查询范围
    let startMonth, endMonth;

    if (viewType === 'MONTH') {
      startMonth = currentMonth;
      endMonth = currentMonth;
    } else if (viewType === 'QUARTER') {
      startMonth = Math.floor((currentMonth - 1) / 3) * 3 + 1;
      endMonth = startMonth + 2;
    } else { // YEAR
      startMonth = 1;
      endMonth = 12;
    }

    // 遍历查询
    for (let m = startMonth; m <= endMonth; m++) {
      const range = getMonthRange(currentYear, m);

      // 提报金额 - 剔除驳回订单
      const reportRes = await db.collection('purchase_order')
        .where({
          created_at: db.command.gte(range.start).and(db.command.lte(range.end)),
          status: db.command.neq('REJECTED')
        })
        .field({ report_amount: true })
        .get();

      // 实际执行金额
      const actualRes = await db.collection('purchase_order')
        .where({
          status: db.command.in(['PURCHASED', 'DELIVERED']),
          created_at: db.command.gte(range.start).and(db.command.lte(range.end))
        })
        .field({ actual_amount: true, report_amount: true })
        .get();

      // 待执行金额
      const pendingRes = await db.collection('purchase_order')
        .where({
          status: 'APPROVED',
          created_at: db.command.gte(range.start).and(db.command.lte(range.end))
        })
        .field({ report_amount: true })
        .get();

      let reportAmount = 0;
      (reportRes.data || []).forEach(o => reportAmount += o.report_amount || 0);

      let actualAmount = 0;
      (actualRes.data || []).forEach(o => actualAmount += o.actual_amount || 0);

      let pendingAmount = 0;
      (pendingRes.data || []).forEach(o => pendingAmount += o.report_amount || 0);

      const period = `${currentYear}-${m.toString().padStart(2, '0')}`;

      trend.push({
        period,
        report_amount: reportAmount / 100,
        actual_amount: actualAmount / 100,
        pending_amount: pendingAmount / 100
      });

      composition.push({
        period,
        actual_amount: actualAmount / 100,
        pending_amount: pendingAmount / 100
      });

      // 累计
      overview.report_amount += reportAmount;
      overview.actual_amount += actualAmount;
      overview.pending_amount += pendingAmount;
    }

    // 计算差异
    overview.difference = overview.actual_amount - overview.report_amount;
    overview.difference_rate = overview.report_amount > 0
      ? (overview.difference / overview.report_amount * 100).toFixed(2)
      : 0;

    // 转换为元
    overview.report_amount /= 100;
    overview.actual_amount /= 100;
    overview.pending_amount /= 100;
    overview.difference /= 100;

    // 按门店统计明细 - 剔除驳回订单
    const storesRes = await db.collection('store')
      .where({ status: 'ENABLED' })
      .get();

    for (const store of storesRes.data || []) {
      const storeReportRes = await db.collection('purchase_order')
        .where({
          store_id: store._id,
          created_at: db.command.gte(new Date(currentYear, startMonth - 1, 1))
            .and(db.command.lte(new Date(currentYear, endMonth, 0, 23, 59, 59))),
          status: db.command.neq('REJECTED')
        })
        .field({ report_amount: true, actual_amount: true })
        .get();

      let storeReport = 0;
      let storeActual = 0;
      let storePending = 0;

      (storeReportRes.data || []).forEach(o => {
        storeReport += o.report_amount || 0;
        storeActual += o.actual_amount || 0;
      });

      // 待执行
      const storePendingRes = await db.collection('purchase_order')
        .where({
          store_id: store._id,
          status: 'APPROVED',
          created_at: db.command.gte(new Date(currentYear, startMonth - 1, 1))
            .and(db.command.lte(new Date(currentYear, endMonth, 0, 23, 59, 59)))
        })
        .field({ report_amount: true })
        .get();

      (storePendingRes.data || []).forEach(o => storePending += o.report_amount || 0);

      if (storeReport > 0 || storePending > 0) {
        const diff = storeActual - storeReport;
        details.push({
          store_name: store.name,
          report_amount: storeReport / 100,
          actual_amount: storeActual / 100,
          pending_amount: storePending / 100,
          difference: diff / 100,
          difference_rate: storeReport > 0 ? (diff / storeReport * 100).toFixed(2) : 0
        });
      }
    }

    return {
      code: 0,
      data: {
        overview,
        trend,
        composition,
        details
      }
    };

  } catch (err) {
    console.error('GetMonthlyReport error:', err);
    return { code: 500, message: '服务器错误，请稍后重试' };
  }
};
