/**
 * @fileOverview 修改密码云函数
 * @module user/updatePassword
 *
 * 功能说明:
 * - 用户修改自己的密码
 * - 验证旧密码
 * - 密码bcrypt加密
 *
 * 请求参数:
 * - oldPassword: string - 旧密码
 * - newPassword: string - 新密码
 * - confirmPassword: string - 确认新密码
 *
 * 返回数据:
 * - code: number - 0=成功
 * - message: string - 结果描述
 */

const cloud = require('wx-server-sdk');
const bcrypt = require('bcryptjs');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
  traceUser: true
});

const db = cloud.database();

/**
 * 验证密码复杂度（6-20位字母数字组合）
 */
function isValidPassword(password) {
  return /^[a-zA-Z0-9]{6,20}$/.test(password);
}

/**
 * 云函数入口
 */
exports.main = async (event, context) => {
  const { oldPassword, newPassword, confirmPassword, userId } = event;

  // 获取当前用户信息
  const wxContext = cloud.getWXContext();
  const openid = wxContext.OPENID;

  if (!userId && !openid) {
    return { code: 401, message: '未登录或登录已失效' };
  }

  try {
    // 1. 参数校验
    if (!oldPassword) {
      return { code: 400, message: '请输入旧密码' };
    }

    if (!isValidPassword(newPassword)) {
      return { code: 400, message: '新密码为6-20位字母数字组合' };
    }

    if (newPassword !== confirmPassword) {
      return { code: 400, message: '两次新密码输入不一致' };
    }

    if (oldPassword === newPassword) {
      return { code: 400, message: '新密码不能与旧密码相同' };
    }

    // 2. 查询当前用户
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
        .where({ _openid: openid })
        .get();
      if (userRes.data && userRes.data.length > 0) {
        user = userRes.data[0];
      }
    }

    if (!user) {
      return { code: 404, message: '用户不存在' };
    }

    // 3. 验证旧密码
    const isMatch = await bcrypt.compare(oldPassword, user.password);
    if (!isMatch) {
      return { code: 400, message: '旧密码输入错误' };
    }

    // 4. 新密码加密
    const hashedPassword = await bcrypt.hash(newPassword, 10);

    // 5. 更新密码
    await db.collection('user')
      .doc(user._id)
      .update({
        data: {
          password: hashedPassword,
          updated_at: new Date()
        }
      });

    return {
      code: 0,
      message: '密码修改成功'
    };

  } catch (err) {
    console.error('UpdatePassword error:', err);
    return { code: 500, message: '服务器错误，请稍后重试' };
  }
};
