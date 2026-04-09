/**
 * @fileOverview 检查商品数据更新云函数
 * @module product/checkUpdate
 *
 * 功能说明:
 * - 检查商品数据是否有更新
 * - 返回当前版本号和商品总数
 */

const cloud = require('wx-server-sdk');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
  traceUser: true
});

const db = cloud.database();

/**
 * 云函数入口
 * @param {Object} event - 请求参数
 * @param {string} event.currentVersion - 当前本地版本号
 * @returns {Object} { code, data: { hasUpdate, version, productCount } }
 */
exports.main = async (event, context) => {
  const { currentVersion = '' } = event;

  try {
    // 从 system_config 获取商品版本号
    const configRes = await db.collection('system_config')
      .where({ configKey: 'product_version' })
      .get();

    let serverVersion = '';

    if (configRes.data && configRes.data.length > 0) {
      serverVersion = configRes.data[0].configValue || '';
    }

    // 获取商品总数
    const countResult = await db.collection('product')
      .where({ status: 'ENABLED' })
      .count();

    const productCount = countResult.total;

    // 比较版本号
    const hasUpdate = serverVersion !== currentVersion;

    return {
      code: 0,
      data: {
        hasUpdate,
        version: serverVersion,
        productCount
      }
    };

  } catch (err) {
    console.error('CheckProductUpdate error:', err);
    return { code: 500, message: '服务器错误，请稍后重试' };
  }
};
