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
  const { orderId, auditorId } = event;
  const { OPENID } = cloud.getWXContext();

  try {
    // 传了orderId则查指定订单的审核记录
    if (orderId) {
      const auditRes = await db.collection('audit_log')
        .where({ order_id: orderId })
        .orderBy('created_at', 'asc')
        .get();

      return {
        code: 0,
        data: auditRes.data || []
      };
    }

    // 未传orderId则查当前审核员的所有审核记录
    const whereCondition = {};
    if (auditorId) {
      whereCondition.auditor_id = auditorId;
    } else {
      // 通过openid查找用户再查审核记录
      const userRes = await db.collection('user')
        .where({ openid: OPENID })
        .limit(1)
        .get();

      if (userRes.data && userRes.data.length > 0) {
        whereCondition.auditor_id = userRes.data[0]._id;
      } else {
        return { code: 0, data: [] };
      }
    }

    const auditRes = await db.collection('audit_log')
      .where(whereCondition)
      .orderBy('created_at', 'desc')
      .limit(200)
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
