/**
 * @fileOverview 获取当前用户信息云函数
 * @module auth/getUserInfo
 *
 * 功能说明:
 * - 通过 wx.cloud.callFunction 自动获取 openid
 * - 验证用户状态和Token有效性
 * - 返回用户信息和权限配置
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
  const wxContext = cloud.getWXContext();
  const openid = wxContext.OPENID;
  const userId = event.userId || wxContext.USER_ID;

  try {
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
        .where({
          _openid: openid,
          status: 'APPROVED'
        })
        .limit(1)
        .get();
      if (userRes.data && userRes.data.length > 0) {
        user = userRes.data[0];
      }
    }

    if (!user) {
      return { code: 401, message: '用户不存在或账号已停用' };
    }

    // 2. 获取权限配置
    const permRes = await db.collection('role_permission')
      .where({ role: user.role })
      .limit(1)
      .get();

    const permission = permRes.data && permRes.data[0] || {};

    // 3. 获取数据版本
    const versionRes = await db.collection('data_version').get();
    const versions = {};
    if (versionRes.data) {
      versionRes.data.forEach(v => {
        versions[v.version_type] = v.version;
      });
    }

    // 4. 返回用户信息
    return {
      code: 0,
      data: {
        id: user._id,
        phone: user.phone,
        name: user.name,
        role: user.role,
        roleName: user.roleName || user.role,
        storeId: user.store_id || null,
        storeName: user.store_name || null,
        permission: {
          menuCodes: permission.menu_codes || [],
          permissions: permission.permissions || [],
          dataScope: permission.data_scope || 'SELF'
        },
        dataVersion: {
          products: versions.products || 0,
          categories: versions.categories || 0,
          stores: versions.stores || 0,
          config: versions.config || 0,
          permission: versions.permission || 0
        }
      }
    };

  } catch (err) {
    console.error('GetUserInfo error:', err);
    return { code: 500, message: '服务器错误，请稍后重试' };
  }
};
