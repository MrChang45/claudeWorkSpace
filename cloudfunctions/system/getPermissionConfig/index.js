/**
 * @fileOverview 获取权限配置云函数
 * @module system/getPermissionConfig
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
  const { role } = event;

  try {
    const query = role ? { role } : {};
    const permRes = await db.collection('role_permission')
      .where(query)
      .get();

    return {
      code: 0,
      data: {
        configs: permRes.data || []
      }
    };

  } catch (err) {
    console.error('GetPermissionConfig error:', err);
    return { code: 500, message: '服务器错误，请稍后重试' };
  }
};
