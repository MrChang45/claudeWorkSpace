/**
 * @fileOverview 同步基础数据云函数
 * @module sync/syncBaseData
 *
 * 功能说明:
 * - 同步商品、类别、门店、配置等基础数据
 * - 支持按模块选择性同步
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
  const { modules } = event;

  try {
    // 默认同步所有模块
    const syncModules = modules || ['products', 'categories', 'stores', 'config', 'permission'];

    const result = {};

    // 同步商品
    if (syncModules.includes('products')) {
      const productsRes = await db.collection('product')
        .where({ status: 'ENABLED' })
        .field({
          _id: true,
          product_no: true,
          name: true,
          category_id: true,
          category_name: true,
          category_no: true,
          brand: true,
          spec: true,
          image_url: true,
          retail_price: true,
          purchase_price: true,
          version: true
        })
        .get();

      result.products = (productsRes.data || []).map(p => ({
        ...p,
        retail_price: p.retail_price / 100,
        purchase_price: p.purchase_price / 100
      }));
    }

    // 同步类别
    if (syncModules.includes('categories')) {
      const categoriesRes = await db.collection('product_category')
        .where({ status: 'ENABLED' })
        .orderBy('sort_order', 'asc')
        .field({
          _id: true,
          category_no: true,
          name: true,
          category_type: true,
          sort_order: true
        })
        .get();

      result.categories = categoriesRes.data || [];
    }

    // 同步门店
    if (syncModules.includes('stores')) {
      const storesRes = await db.collection('store')
        .where({ status: 'ENABLED' })
        .field({
          _id: true,
          store_no: true,
          name: true,
          address: true,
          manager_name: true,
          phone: true
        })
        .get();

      result.stores = storesRes.data || [];
    }

    // 同步配置
    if (syncModules.includes('config')) {
      const configRes = await db.collection('system_config').get();

      const configs = {};
      (configRes.data || []).forEach(config => {
        let value = config.config_value;

        switch (config.value_type) {
          case 'BOOLEAN':
            value = value === 'true';
            break;
          case 'NUMBER':
            value = parseFloat(value, 10);
            break;
        }

        configs[config.config_key] = value;
      });

      result.config = configs;
    }

    // 同步权限
    if (syncModules.includes('permission')) {
      const permRes = await db.collection('role_permission')
        .where({ role: db.command.in(['SHOP_ASSISTANT', 'SHOP_MANAGER', 'AUDITOR', 'PURCHASER', 'BOSS']) })
        .get();

      result.permission = (permRes.data || []).map(p => ({
        role: p.role,
        role_name: p.role_name,
        menu_codes: p.menu_codes || [],
        permissions: p.permissions || [],
        data_scope: p.data_scope
      }));
    }

    // 获取版本信息
    const versionRes = await db.collection('data_version').get();
    const versions = {};
    (versionRes.data || []).forEach(v => {
      versions[v.version_type] = v.version;
    });

    return {
      code: 0,
      data: {
        ...result,
        versions
      }
    };

  } catch (err) {
    console.error('SyncBaseData error:', err);
    return { code: 500, message: '服务器错误，请稍后重试' };
  }
};
