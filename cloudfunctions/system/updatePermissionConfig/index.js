/**
 * @fileOverview 更新权限配置云函数
 * @module system/updatePermissionConfig
 *
 * 功能说明:
 * - 超管更新角色权限配置
 * - 权限变更触发强制退出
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
  const { role, menuCodes, permissions, dataScope } = event;

  try {
    // 获取当前用户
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

    if (user.role !== 'SUPER_ADMIN') {
      return { code: 403, message: '您没有权限' };
    }

    if (!role) {
      return { code: 400, message: '角色不能为空' };
    }

    // 查询现有配置
    const permRes = await db.collection('role_permission')
      .where({ role })
      .limit(1)
      .get();

    if (permRes.data && permRes.data.length === 0) {
      return { code: 404, message: '角色配置不存在' };
    }

    // 构建更新数据
    const updateData = {
      updated_at: new Date()
    };

    if (menuCodes !== undefined) {
      updateData.menu_codes = menuCodes;
    }

    if (permissions !== undefined) {
      updateData.permissions = permissions;
    }

    if (dataScope) {
      updateData.data_scope = dataScope;
    }

    // 更新权限配置
    await db.collection('role_permission')
      .doc(permRes.data[0]._id)
      .update({
        data: updateData
      });

    // 更新数据版本
    await db.collection('data_version')
      .where({ version_type: 'permission' })
      .update({
        data: {
          version: db.command.inc(1),
          updated_at: new Date()
        }
      });

    // 触发强制退出
    await db.collection('user')
      .where({ status: 'APPROVED' })
      .update({
        data: {
          login_token: '',
          updated_at: new Date()
        }
      });

    return {
      code: 0,
      message: '权限配置更新成功'
    };

  } catch (err) {
    console.error('UpdatePermissionConfig error:', err);
    return { code: 500, message: '服务器错误，请稍后重试' };
  }
};
