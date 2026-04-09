/**
 * @fileOverview 数据库初始化脚本
 * @module database/init
 *
 * 功能说明:
 * - 初始化系统配置（system_config）
 * - 初始化数据版本（data_version）
 * - 初始化角色权限（role_permission）
 * - 初始化商品类别（product_category）
 * - 创建超管账户
 *
 * 执行方式:
 * - 云函数入口（单次执行）
 * - 或通过云开发控制台直接导入
 */

const cloud = require('wx-server-sdk');
const bcrypt = require('bcryptjs');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
  traceUser: true
});

const db = cloud.database();
const dbContext = cloud.database();

// 需要创建的集合列表
const COLLECTIONS = [
  'system_config',
  'data_version',
  'role_permission',
  'product_category',
  'store',
  'user',
  'product',
  'purchase_order',
  'purchase_order_item',
  'audit_log'
];

/**
 * 创建集合（如果不存在）
 */
async function createCollectionIfNotExists(collectionName) {
  try {
    // 尝试获取集合信息来判断是否存在
    await dbContext.collection(collectionName).count();
    console.log(`[Init] Collection ${collectionName} already exists`);
    return true;
  } catch (err) {
    if (err.errCode === -502005) {
      // 集合不存在，创建它
      try {
        await dbContext.createCollection(collectionName);
        console.log(`[Init] Created collection: ${collectionName}`);
        return true;
      } catch (createErr) {
        console.error(`[Init] Failed to create collection ${collectionName}:`, createErr);
        return false;
      }
    }
    return true; // 其他错误认为集合可能已存在
  }
}

/**
 * 初始化所有集合
 */
async function initCollections() {
  for (const coll of COLLECTIONS) {
    await createCollectionIfNotExists(coll);
  }
}

// 角色名称映射
const ROLE_NAME_MAP = {
  SUPER_ADMIN: '超级管理员',
  SHOP_ASSISTANT: '门店店员',
  SHOP_MANAGER: '门店店长',
  AUDITOR: '审核岗',
  PURCHASER: '采购岗',
  BOSS: '老板'
};

/**
 * 初始化系统配置
 */
async function initSystemConfig() {
  const configs = [
    {
      config_key: 'show_retail_price',
      config_value: 'false',
      value_type: 'BOOLEAN',
      description: '是否显示零售价（店员/店长浏览商品时）',
      version: 1,
      impact_scope: 'ALL_USERS'
    },
    {
      config_key: 'show_purchase_price',
      config_value: 'true',
      value_type: 'BOOLEAN',
      description: '是否显示采购价（店员/店长浏览商品时）',
      version: 1,
      impact_scope: 'ALL_USERS'
    },
    {
      config_key: 'max_products_per_order',
      config_value: '50',
      value_type: 'NUMBER',
      description: '单次提报需求最多添加的商品种类数',
      version: 1,
      impact_scope: 'ALL_USERS'
    },
    {
      config_key: 'auto_close_days',
      config_value: '30',
      value_type: 'NUMBER',
      description: '待采购订单超过此天数自动提醒（天）',
      version: 1,
      impact_scope: 'ALL_USERS'
    }
  ];

  for (const config of configs) {
    const exist = await db.collection('system_config')
      .where({ config_key: config.config_key })
      .count();

    if (exist.total === 0) {
      await db.collection('system_config').add({
        data: {
          ...config,
          updated_at: new Date()
        }
      });
      console.log(`[Init] Added system config: ${config.config_key}`);
    }
  }
}

/**
 * 初始化数据版本
 */
async function initDataVersion() {
  const versions = [
    { version_type: 'products', version: 1 },
    { version_type: 'categories', version: 1 },
    { version_type: 'stores', version: 1 },
    { version_type: 'config', version: 1 },
    { version_type: 'permission', version: 1 }
  ];

  for (const v of versions) {
    const exist = await db.collection('data_version')
      .where({ version_type: v.version_type })
      .count();

    if (exist.total === 0) {
      await db.collection('data_version').add({
        data: {
          ...v,
          updated_at: new Date(),
          force_logout_enabled: true,
          force_logout_scope: 'ALL'
        }
      });
      console.log(`[Init] Added data version: ${v.version_type}`);
    }
  }
}

/**
 * 初始化角色权限配置
 */
async function initRolePermission() {
  const permissions = [
    {
      role: 'SUPER_ADMIN',
      role_name: '超级管理员',
      menu_codes: ['*'],
      permissions: ['*'],
      data_scope: 'ALL'
    },
    {
      role: 'SHOP_ASSISTANT',
      role_name: '门店店员',
      menu_codes: ['index', 'product', 'purchase', 'my'],
      permissions: ['product.view', 'purchase.create', 'purchase.view.self'],
      data_scope: 'SELF'
    },
    {
      role: 'SHOP_MANAGER',
      role_name: '门店店长',
      menu_codes: ['index', 'product', 'purchase', 'report', 'my'],
      permissions: ['product.view', 'purchase.create', 'purchase.view.store', 'report.store'],
      data_scope: 'STORE'
    },
    {
      role: 'AUDITOR',
      role_name: '审核岗',
      menu_codes: ['index', 'audit', 'purchase', 'my'],
      permissions: ['audit.view', 'audit.approve', 'audit.reject', 'purchase.view.all'],
      data_scope: 'ALL'
    },
    {
      role: 'PURCHASER',
      role_name: '采购岗',
      menu_codes: ['index', 'product', 'purchase', 'my'],
      permissions: ['product.create', 'product.update', 'product.view', 'purchase.view.all', 'purchase.execute'],
      data_scope: 'ALL'
    },
    {
      role: 'BOSS',
      role_name: '老板',
      menu_codes: ['index', 'report', 'purchase', 'my'],
      permissions: ['report.view', 'report.export', 'purchase.view.all'],
      data_scope: 'ALL'
    }
  ];

  for (const perm of permissions) {
    const exist = await db.collection('role_permission')
      .where({ role: perm.role })
      .count();

    if (exist.total === 0) {
      await db.collection('role_permission').add({
        data: {
          ...perm,
          updated_at: new Date()
        }
      });
      console.log(`[Init] Added role permission: ${perm.role}`);
    }
  }
}

/**
 * 初始化商品类别
 */
async function initProductCategories() {
  const categories = [
    // 化妆品类（14类）
    { category_no: 'SKIN_CARE', name: '护肤', category_type: 'COSMETIC', sort_order: 1 },
    { category_no: 'MAKEUP', name: '彩妆', category_type: 'COSMETIC', sort_order: 2 },
    { category_no: 'MASK', name: '面膜', category_type: 'COSMETIC', sort_order: 3 },
    { category_no: 'CLEANSING', name: '洁面', category_type: 'COSMETIC', sort_order: 4 },
    { category_no: 'MOISTURE', name: '爽肤水/精华水', category_type: 'COSMETIC', sort_order: 5 },
    { category_no: 'ESSENCE', name: '精华/精油', category_type: 'COSMETIC', sort_order: 6 },
    { category_no: 'LOTION_CREAM', name: '乳液/面霜', category_type: 'COSMETIC', sort_order: 7 },
    { category_no: 'SUN_CARE', name: '防晒', category_type: 'COSMETIC', sort_order: 8 },
    { category_no: 'EYE_CARE', name: '眼唇护理', category_type: 'COSMETIC', sort_order: 9 },
    { category_no: 'BODY_CARE', name: '身体护理', category_type: 'COSMETIC', sort_order: 10 },
    { category_no: 'MEN_CARE', name: '男士护理', category_type: 'COSMETIC', sort_order: 11 },
    { category_no: 'BABY_CARE', name: '婴幼护肤', category_type: 'COSMETIC', sort_order: 12 },
    { category_no: 'HAIR_CARE', name: '头发护理', category_type: 'COSMETIC', sort_order: 13 },
    { category_no: 'COSMETIC_TOOLS', name: '美容工具', category_type: 'COSMETIC', sort_order: 14 },
    // 门店经营类（3类）
    { category_no: 'SNACKS', name: '零食', category_type: 'OPERATION', sort_order: 21 },
    { category_no: 'SHOPPING_BAGS', name: '购物袋/包装', category_type: 'OPERATION', sort_order: 22 },
    { category_no: 'OTHER', name: '其它', category_type: 'OPERATION', sort_order: 23 }
  ];

  for (const cat of categories) {
    const exist = await db.collection('product_category')
      .where({ category_no: cat.category_no })
      .count();

    if (exist.total === 0) {
      await db.collection('product_category').add({
        data: {
          ...cat,
          level: 1,
          status: 'ENABLED',
          created_at: new Date(),
          updated_at: new Date()
        }
      });
      console.log(`[Init] Added category: ${cat.category_no}`);
    }
  }
}

/**
 * 初始化门店数据
 */
async function initStores() {
  const stores = [
    { store_no: 'STORE_001', name: '时光忆', address: '北京市朝阳区', manager_name: '', phone: '' },
    { store_no: 'STORE_002', name: '画中忆', address: '北京市', manager_name: '', phone: '' },
    { store_no: 'STORE_003', name: '北京西西子', address: '北京市海淀区', manager_name: '', phone: '' },
    { store_no: 'STORE_004', name: '杭州西子', address: '杭州市西湖区', manager_name: '', phone: '' }
  ];

  for (const store of stores) {
    const exist = await db.collection('store')
      .where({ store_no: store.store_no })
      .count();

    if (exist.total === 0) {
      await db.collection('store').add({
        data: {
          ...store,
          status: 'ENABLED',
          created_at: new Date(),
          updated_at: new Date()
        }
      });
      console.log(`[Init] Added store: ${store.name}`);
    }
  }
}

/**
 * 创建超管账户（如果不存在）
 */
async function createSuperAdmin() {
  const exist = await db.collection('user')
    .where({ phone: '14789513734' })
    .count();

  if (exist.total === 0) {
    const hashedPassword = await bcrypt.hash('Yw04250118.', 10);

    await db.collection('user').add({
      data: {
        phone: '14789513734',
        password: hashedPassword,
        name: '超级管理员',
        role: 'SUPER_ADMIN',
        roleName: '超级管理员',
        status: 'APPROVED',
        created_at: new Date(),
        updated_at: new Date()
      }
    });

    console.log('[Init] Created super admin account: 14789513734');
  }
}

/**
 * 云函数入口
 */
exports.main = async (event, context) => {
  try {
    console.log('[Init] Starting database initialization...');

    // 先创建所有集合
    await initCollections();

    await initSystemConfig();
    await initDataVersion();
    await initRolePermission();
    await initProductCategories();
    await initStores();
    await createSuperAdmin();

    console.log('[Init] Database initialization completed!');

    return {
      code: 0,
      message: '数据库初始化完成'
    };

  } catch (err) {
    console.error('[Init] Error:', err);
    return {
      code: 500,
      message: '初始化失败: ' + err.message
    };
  }
};
