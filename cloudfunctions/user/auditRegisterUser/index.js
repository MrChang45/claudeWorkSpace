/**
 * @fileOverview 审核注册用户云函数
 * @module user/auditRegisterUser
 *
 * 功能说明:
 * - 超管审核新注册用户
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
  const { id, action, rejectReason } = event;

  try {
    // 1. 参数校验
    if (!id) {
      return { code: 400, message: '用户ID不能为空' };
    }

    if (!action || !['APPROVE', 'REJECT'].includes(action)) {
      return { code: 400, message: '操作类型不合法' };
    }

    if (action === 'REJECT' && !rejectReason) {
      return { code: 400, message: '请填写驳回原因' };
    }

    // 2. 查询用户
    const userRes = await db.collection('user')
      .doc(id)
      .get();

    if (!userRes.data) {
      return { code: 404, message: '用户不存在' };
    }

    const user = userRes.data;

    // 3. 验证状态
    if (user.status !== 'PENDING_AUDIT') {
      return { code: 400, message: '该用户不在待审核状态' };
    }

    // 4. 执行审核
    const updateData = {
      status: action === 'APPROVE' ? 'APPROVED' : 'REJECTED',
      updated_at: new Date()
    };

    if (action === 'REJECT') {
      updateData.registerRejectReason = rejectReason;
    }

    await db.collection('user')
      .doc(id)
      .update({
        data: updateData
      });

    // 5. 记录操作日志
    await db.collection('operation_log').add({
      data: {
        module: 'USER',
        action: action === 'APPROVE' ? 'AUDIT_APPROVE' : 'AUDIT_REJECT',
        target_type: 'user',
        target_id: id,
        target_desc: `${user.name}(${user.phone})`,
        after_value: JSON.stringify({ action, rejectReason }),
        created_at: new Date()
      }
    });

    return {
      code: 0,
      message: action === 'APPROVE' ? '审核通过' : '已驳回'
    };

  } catch (err) {
    console.error('AuditRegisterUser error:', err);
    return { code: 500, message: '服务器错误，请稍后重试' };
  }
};
