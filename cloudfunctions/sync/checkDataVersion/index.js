/**
 * @fileOverview 检测数据版本云函数
 * @module sync/checkDataVersion
 *
 * 功能说明:
 * - 客户端轮询调用检测数据版本变化
 * - 返回需要更新的模块列表
 * - 如果版本变化触发强制退出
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
  const { currentVersions } = event;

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

    // 获取服务器数据版本
    const versionRes = await db.collection('data_version').get();

    const serverVersions = {};
    const updatedModules = [];

    (versionRes.data || []).forEach(v => {
      serverVersions[v.version_type] = v.version;

      // 检查是否有更新
      if (currentVersions && currentVersions[v.version_type] !== undefined) {
        if (currentVersions[v.version_type] < v.version) {
          updatedModules.push(v.version_type);
        }
      }
    });

    // 检查用户token是否失效
    if (user.login_token === '') {
      return {
        code: 401,
        message: 'TOKEN失效，需要重新登录',
        data: {
          has_update: updatedModules.length > 0,
          updated_modules: updatedModules,
          versions: serverVersions,
          force_logout: true
        }
      };
    }

    return {
      code: 0,
      data: {
        has_update: updatedModules.length > 0,
        updated_modules: updatedModules,
        versions: serverVersions,
        force_logout: false
      }
    };

  } catch (err) {
    console.error('CheckDataVersion error:', err);
    return { code: 500, message: '服务器错误，请稍后重试' };
  }
};
