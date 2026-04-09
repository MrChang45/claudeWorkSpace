/**
 * @fileOverview 获取系统配置云函数
 * @module system/getSystemConfig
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
  try {
    const configRes = await db.collection('system_config').get();

    const configs = {};
    let version = 0;

    (configRes.data || []).forEach(config => {
      let value = config.config_value;

      // 类型转换
      switch (config.value_type) {
        case 'BOOLEAN':
          value = value === 'true';
          break;
        case 'NUMBER':
          value = parseFloat(value, 10);
          break;
        case 'JSON':
          try {
            value = JSON.parse(value);
          } catch (e) {}
          break;
      }

      configs[config.config_key] = value;
      version = Math.max(version, config.version || 0);
    });

    return {
      code: 0,
      data: {
        configs,
        version
      }
    };

  } catch (err) {
    console.error('GetSystemConfig error:', err);
    return { code: 500, message: '服务器错误，请稍后重试' };
  }
};
