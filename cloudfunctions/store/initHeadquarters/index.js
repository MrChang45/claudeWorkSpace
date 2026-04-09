/**
 * @fileOverview 初始化总部门店数据
 * @module store/initHeadquarters
 */

const cloud = require('wx-server-sdk');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
  traceUser: true
});

const db = cloud.database();

exports.main = async (event, context) => {
  try {
    // 检查是否已存在总部
    const existing = await db.collection('store')
      .where({ name: '总部' })
      .limit(1)
      .get();

    if (existing.data && existing.data.length > 0) {
      return {
        code: 0,
        message: '总部已存在',
        data: existing.data[0]
      };
    }

    // 创建总部
    const result = await db.collection('store').add({
      data: {
        store_no: 'STORE_20260401_001',
        name: '总部',
        address: '总部地址',
        status: 'ENABLED',
        created_at: new Date(),
        updated_at: new Date()
      }
    });

    return {
      code: 0,
      message: '总部创建成功',
      data: { _id: result._id }
    };

  } catch (err) {
    console.error('Init headquarters error:', err);
    return { code: 500, message: '服务器错误' };
  }
};
