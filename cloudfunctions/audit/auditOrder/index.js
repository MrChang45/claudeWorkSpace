/**
 * @fileOverview 审核订单云函数
 * @module audit/auditOrder
 *
 * 功能说明:
 * - 审核岗/老板审核采购订单
 * - 通过：状态改为APPROVED
 * - 驳回：状态改为REJECTED，记录驳回原因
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
  const { orderId, action, remark, rejectReason } = event;

  try {
    // 1. 参数校验
    if (!orderId) {
      return { code: 400, message: '订单ID不能为空' };
    }

    if (!action || !['APPROVE', 'REJECT'].includes(action)) {
      return { code: 400, message: '操作类型不合法' };
    }

    if (action === 'REJECT' && !rejectReason) {
      return { code: 400, message: '请填写驳回原因' };
    }

    // 2. 获取当前用户
    const wxContext = cloud.getWXContext();
    const openid = wxContext.OPENID;
    const userId = event.userId || wxContext.USER_ID;

    let user;

    // 优先通过userId查找（超管场景）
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

    // 3. 验证审核岗权限（审核岗/超管/老板均可审核）
    if (!['AUDITOR', 'SUPER_ADMIN', 'BOSS'].includes(user.role)) {
      return { code: 403, message: '您没有审核权限' };
    }

    // 4. 查询订单
    const orderRes = await db.collection('purchase_order')
      .doc(orderId)
      .get();

    if (!orderRes.data) {
      return { code: 404, message: '订单不存在' };
    }

    const order = orderRes.data;

    // 5. 验证订单状态
    if (order.status !== 'PENDING_AUDIT') {
      return { code: 400, message: '该订单不在待审核状态' };
    }

    // 6. 执行审核
    const newStatus = action === 'APPROVE' ? 'APPROVED' : 'REJECTED';

    await db.collection('purchase_order')
      .doc(orderId)
      .update({
        data: {
          status: newStatus,
          audit_remark: remark || '',
          reject_reason: action === 'REJECT' ? rejectReason : '',
          reject_count: action === 'REJECT' ? (order.reject_count || 0) + 1 : order.reject_count,
          updated_at: new Date()
        }
      });

    // 7. 记录审核日志
    await db.collection('audit_log').add({
      data: {
        order_id: orderId,
        order_no: order.order_no,
        auditor_id: user._id,
        auditor_name: user.name,
        action,
        remark: remark || '',
        reject_reason: action === 'REJECT' ? rejectReason : '',
        created_at: new Date()
      }
    });

    return {
      code: 0,
      message: action === 'APPROVE' ? '审核通过' : '已驳回'
    };

  } catch (err) {
    console.error('AuditOrder error:', err);
    return { code: 500, message: '服务器错误，请稍后重试' };
  }
};
