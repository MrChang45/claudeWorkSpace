/**
 * @fileOverview 系统配置集合 Schema 定义
 * @module database/collections/system_config
 *
 * 集合名称: system_config
 * 用途: 存储系统配置参数
 *
 * 配置项:
 * - show_retail_price: 是否显示零售价
 * - show_purchase_price: 是否显示采购价
 * - max_products_per_order: 单次提报商品上限
 * - auto_close_days: 采购单自动关闭天数
 */

const systemConfigSchema = {
  collectionName: 'system_config',

  fields: {
    // 配置键
    configKey: {
      type: 'string',
      required: true,
      unique: true,
      description: '配置键，唯一索引'
    },

    // 配置值
    configValue: {
      type: 'string',
      description: '配置值'
    },

    // 值类型
    valueType: {
      type: 'enum',
      enumValues: ['BOOLEAN', 'NUMBER', 'STRING', 'JSON'],
      default: 'STRING',
      description: '值类型'
    },

    // 配置说明
    description: {
      type: 'string',
      maxLength: 200,
      description: '配置说明'
    },

    // 版本号（用于强制退出检测）
    version: {
      type: 'number',
      default: 1,
      description: '版本号，每次修改+1'
    },

    // 影响范围
    impactScope: {
      type: 'enum',
      enumValues: ['ALL_USERS', 'STORE_SPECIFIC'],
      default: 'ALL_USERS',
      description: 'ALL_USERS=全部用户，STORE_SPECIFIC=指定门店'
    },

    // 影响的门店ID列表
    impactStoreIds: {
      type: 'array',
      items: 'ObjectId',
      description: '当impact_scope=STORE_SPECIFIC时，指定门店ID列表'
    },

    // 更新时间
    updatedAt: {
      type: 'Date',
      default: 'now',
      description: '更新时间'
    }
  },

  indexes: [
    { fields: { config_key: 1 }, unique: true, name: 'idx_config_key' }
  ],

  defaultPermissions: {
    read: 'auth != null',
    write: 'role == "SUPER_ADMIN"'
  }
};

// 配置键枚举
systemConfigSchema.CONFIG_KEYS = {
  SHOW_RETAIL_PRICE: 'show_retail_price',           // 是否显示零售价
  SHOW_PURCHASE_PRICE: 'show_purchase_price',       // 是否显示采购价
  MAX_PRODUCTS_PER_ORDER: 'max_products_per_order', // 单次提报商品上限
  AUTO_CLOSE_DAYS: 'auto_close_days'               // 采购单自动关闭天数
};

// 默认配置值
systemConfigSchema.DEFAULT_CONFIGS = [
  {
    configKey: 'show_retail_price',
    configValue: 'false',
    valueType: 'BOOLEAN',
    description: '是否显示零售价（店员/店长浏览商品时）',
    impactScope: 'ALL_USERS'
  },
  {
    configKey: 'show_purchase_price',
    configValue: 'true',
    valueType: 'BOOLEAN',
    description: '是否显示采购价（店员/店长浏览商品时）',
    impactScope: 'ALL_USERS'
  },
  {
    configKey: 'max_products_per_order',
    configValue: '50',
    valueType: 'NUMBER',
    description: '单次提报需求最多添加的商品种类数',
    impactScope: 'ALL_USERS'
  },
  {
    configKey: 'auto_close_days',
    configValue: '30',
    valueType: 'NUMBER',
    description: '待采购订单超过此天数自动提醒（天）',
    impactScope: 'ALL_USERS'
  }
];

module.exports = systemConfigSchema;
