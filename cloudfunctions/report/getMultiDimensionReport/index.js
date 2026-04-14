/**
 * @fileOverview 多维度分析报表云函数
 * @module report/getMultiDimensionReport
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
  const { dimension, startDate, endDate, topN = 10 } = event;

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

    // 构建时间查询
    const timeQuery = {};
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

    let result = [];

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

    if (dimension === 'STORE') {
      // 按门店统计 - 剔除驳回订单
      const storesRes = await db.collection('store')
        .where({ status: 'ENABLED' })
        .get();

      for (const store of storesRes.data || []) {
        const query = { ...timeQuery, store_id: store._id, status: db.command.neq('REJECTED') };

        const reportData = await getAllRecords('purchase_order', query, { report_amount: true, actual_amount: true });

        const pendingData = await getAllRecords('purchase_order', { ...query, status: 'APPROVED' }, { report_amount: true });

        let reportAmount = 0;
        let actualAmount = 0;
        reportData.forEach(o => {
          reportAmount += o.report_amount || 0;
          actualAmount += o.actual_amount || 0;
        });

        let pendingAmount = 0;
        pendingData.forEach(o => pendingAmount += o.report_amount || 0);

        const diff = actualAmount - reportAmount;

        result.push({
          store_id: store._id,
          store_name: store.name,
          order_count: reportData.length,
          report_amount: reportAmount / 100,
          actual_amount: actualAmount / 100,
          pending_amount: pendingAmount / 100,
          difference: diff / 100,
          difference_rate: reportAmount > 0 ? (diff / reportAmount * 100).toFixed(2) : 0
        });
      }

      // 按实际金额排序
      result.sort((a, b) => b.actual_amount - a.actual_amount);

    } else if (dimension === 'BRAND') {
      // 按品牌统计 - 剔除驳回订单
      const nonRejectedQuery = { ...timeQuery, status: db.command.neq('REJECTED') };
      const orderData = await getAllRecords('purchase_order', nonRejectedQuery, { _id: true });

      const orderIds = orderData.map(o => o._id);

      if (orderIds.length > 0) {
        // 分批查询order_item（in操作最多支持100个值）
        const itemData = [];
        for (let i = 0; i < orderIds.length; i += 100) {
          const batchIds = orderIds.slice(i, i + 100);
          const batchItems = await getAllRecords('purchase_order_item', { order_id: db.command.in(batchIds) });
          itemData.push(...batchItems);
        }

        const brandStats = {};
        itemData.forEach(item => {
          if (!item.brand) return;

          if (!brandStats[item.brand]) {
            brandStats[item.brand] = {
              brand: item.brand,
              order_count: 0,
              purchase_quantity: 0,
              actual_amount: 0
            };
          }

          brandStats[item.brand].order_count++;
          brandStats[item.brand].purchase_quantity += item.actual_quantity || item.quantity || 0;
          brandStats[item.brand].actual_amount += item.subtotal_actual || 0;
        });

        result = Object.values(brandStats);
        result.sort((a, b) => b.actual_amount - a.actual_amount);

        // 计算总金额和占比
        const totalAmount = result.reduce((sum, r) => sum + r.actual_amount, 0);
        result.forEach(r => {
          r.actual_amount /= 100;
          r.proportion = totalAmount > 0 ? (r.actual_amount / (totalAmount / 100) * 100).toFixed(2) : 0;
        });
      }

    } else if (dimension === 'CATEGORY') {
      // 按类别统计 - 剔除驳回订单
      const nonRejectedQuery = { ...timeQuery, status: db.command.neq('REJECTED') };
      const orderData = await getAllRecords('purchase_order', nonRejectedQuery, { _id: true });

      const orderIds = orderData.map(o => o._id);

      if (orderIds.length > 0) {
        // 分批查询order_item
        const itemData = [];
        for (let i = 0; i < orderIds.length; i += 100) {
          const batchIds = orderIds.slice(i, i + 100);
          const batchItems = await getAllRecords('purchase_order_item', { order_id: db.command.in(batchIds) });
          itemData.push(...batchItems);
        }

        const catStats = {};
        itemData.forEach(item => {
          const catName = item.category_name || '未知';

          if (!catStats[catName]) {
            catStats[catName] = {
              category_name: catName,
              order_count: 0,
              purchase_quantity: 0,
              actual_amount: 0,
              pending_amount: 0
            };
          }

          catStats[catName].order_count++;
          catStats[catName].purchase_quantity += item.actual_quantity || item.quantity || 0;
          catStats[catName].actual_amount += item.subtotal_actual || 0;
          if (!item.actual_quantity) {
            catStats[catName].pending_amount += item.subtotal_report || 0;
          }
        });

        result = Object.values(catStats);
        result.sort((a, b) => b.actual_amount - a.actual_amount);

        const totalAmount = result.reduce((sum, r) => sum + r.actual_amount, 0);
        result.forEach(r => {
          r.actual_amount /= 100;
          r.pending_amount /= 100;
          r.proportion = totalAmount > 0 ? (r.actual_amount / (totalAmount / 100) * 100).toFixed(2) : 0;
        });
      }

    } else if (dimension === 'DIFFERENCE') {
      // 执行差异分析
      const threshold = 20;

      const orderData = await getAllRecords('purchase_order', {
        ...timeQuery,
        status: db.command.in(['PURCHASED', 'DELIVERED'])
      }, { order_no: true, store_id: true, store_name: true, report_amount: true, actual_amount: true });

      orderData.forEach(order => {
        const diff = (order.actual_amount || 0) - (order.report_amount || 0);
        const diffRate = order.report_amount > 0
          ? Math.abs(diff / order.report_amount * 100)
          : 0;

        if (diffRate > threshold) {
          result.push({
            order_no: order.order_no,
            store_name: order.store_name,
            report_amount: (order.report_amount || 0) / 100,
            actual_amount: (order.actual_amount || 0) / 100,
            difference: diff / 100,
            difference_rate: diffRate.toFixed(2)
          });
        }
      });

      result.sort((a, b) => b.difference_rate - a.difference_rate);
    }

    // 限制返回数量
    result = result.slice(0, topN);

    return {
      code: 0,
      data: result
    };

  } catch (err) {
    console.error('GetMultiDimensionReport error:', err);
    return { code: 500, message: '服务器错误，请稍后重试' };
  }
};
