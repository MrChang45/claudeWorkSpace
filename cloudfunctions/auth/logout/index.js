/**
 * @fileOverview 退出登录云函数
 * @module auth/logout
 *
 * 功能说明:
 * - 清空用户登录Token
 * - 记录退出日志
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
    // 优先通过userId更新
    if (userId) {
      await db.collection('user')
        .doc(userId)
        .update({
          data: {
            login_token: '',
            updated_at: new Date()
          }
        });
    } else if (openid) {
      // 如果没有userId，尝试通过openid更新
      await db.collection('user')
        .where({ _openid: openid })
        .update({
          data: {
            login_token: '',
            updated_at: new Date()
          }
        });
    }

    return {
      code: 0,
      message: '退出成功'
    };

  } catch (err) {
    console.error('Logout error:', err);
    return { code: 500, message: '服务器错误，请稍后重试' };
  }
};
