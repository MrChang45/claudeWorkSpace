/**
 * @fileOverview 更新系统配置云函数
 * @module system/updateSystemConfig
 *
 * 功能说明:
 * - 超管更新系统配置
 * - 配置变更触发强制退出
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
    showRetailPrice,
    showPurchasePrice,
    maxProductsPerOrder,
    autoCloseDays
  } = event;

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

    // 验证超管权限
    if (user.role !== 'SUPER_ADMIN') {
      return { code: 403, message: '您没有权限修改系统配置' };
    }

    // 更新配置
    const updates = [
      { key: 'show_retail_price', value: String(showRetailPrice), type: 'BOOLEAN' },
      { key: 'show_purchase_price', value: String(showPurchasePrice), type: 'BOOLEAN' },
      { key: 'max_products_per_order', value: String(maxProductsPerOrder), type: 'NUMBER' },
      { key: 'auto_close_days', value: String(autoCloseDays), type: 'NUMBER' }
    ];

    for (const update of updates) {
      if (update.value === undefined) continue;

      await db.collection('system_config')
        .where({ config_key: update.key })
        .update({
          data: {
            config_value: update.value,
            value_type: update.type,
            version: db.command.inc(1),
            updated_at: new Date()
          }
        });
    }

    // 更新数据版本
    await db.collection('data_version')
      .where({ version_type: 'config' })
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
      message: '系统配置更新成功'
    };

  } catch (err) {
    console.error('UpdateSystemConfig error:', err);
    return { code: 500, message: '服务器错误，请稍后重试' };
  }
};
