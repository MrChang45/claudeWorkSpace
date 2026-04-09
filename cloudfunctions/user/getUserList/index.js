/**
 * @fileOverview 获取用户列表云函数
 * @module user/getUserList
 *
 * 功能说明:
 * - 分页展示用户列表
 * - 支持按角色/门店/状态筛选
 * - 支持按姓名/手机号搜索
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
  const {
    page = 1,
    pageSize = 20,
    role,
    store_id,
    status,
    keyword
  } = event;

  try {
    // 构建查询条件
    const query = {};

    if (role) {
      query.role = role;
    }

    if (store_id) {
      query.store_id = store_id;
    }

    if (status) {
      query.status = status;
    }

    if (keyword) {
      // 按姓名或手机号搜索
      query.$or = [
        { name: db.RegExp({ regexp: keyword, options: 'i' }) },
        { phone: db.RegExp({ regexp: keyword, options: 'i' }) }
      ];
    }

    // 查询总数
    const countResult = await db.collection('user')
      .where(query)
      .count();

    const total = countResult.total;

    // 分页查询
    const skip = (page - 1) * pageSize;
    const listResult = await db.collection('user')
      .where(query)
      .orderBy('created_at', 'desc')
      .skip(skip)
      .limit(pageSize)
      .field({
        password: false, // 不返回密码
        login_token: false // 不返回token
      })
      .get();

    return {
      code: 0,
      data: {
        list: listResult.data || [],
        total,
        page,
        pageSize
      }
    };

  } catch (err) {
    console.error('GetUserList error:', err);
    return { code: 500, message: '服务器错误，请稍后重试' };
  }
};
