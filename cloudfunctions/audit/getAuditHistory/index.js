/**
 * @fileOverview 获取审核历史云函数
 * @module audit/getAuditHistory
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
  const { orderId } = event;

  try {
    if (!orderId) {
      return { code: 400, message: '订单ID不能为空' };
    }

    const auditRes = await db.collection('audit_log')
      .where({ order_id: orderId })
      .orderBy('created_at', 'asc')
      .get();

    return {
      code: 0,
      data: auditRes.data || []
    };

  } catch (err) {
    console.error('GetAuditHistory error:', err);
    return { code: 500, message: '服务器错误，请稍后重试' };
  }
};
