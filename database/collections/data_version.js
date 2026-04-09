/**
 * @fileOverview 数据版本集合 Schema 定义
 * @module database/collections/data_version
 *
 * 集合名称: data_version
 * 用途: 记录各模块数据版本号，用于本地缓存控制和强制退出机制
 *
 * 字段说明:
 * - version_type: 版本类型（products/categories/stores/config/permission）
 * - version: 当前版本号
 * - force_logout_enabled: 是否启用强制退出
 */

const dataVersionSchema = {
  collectionName: 'data_version',

  fields: {
    // 版本类型
    versionType: {
      type: 'string',
      required: true,
      unique: true,
      description: '版本类型：products|categories|stores|config|permission'
    },

    // 当前版本号
    version: {
      type: 'number',
      default: 1,
      description: '当前版本号'
    },

    // 最后更新时间
    updatedAt: {
      type: 'Date',
      default: 'now',
      description: '最后更新时间'
    },

    // 最后更新人
    updatedBy: {
      type: 'ObjectId',
      ref: 'user',
      description: '最后更新人ID'
    },

    // 是否启用强制退出
    forceLogoutEnabled: {
      type: 'boolean',
      default: true,
      description: '是否启用强制退出'
    },

    // 强制退出范围
    forceLogoutScope: {
      type: 'enum',
      enumValues: ['ALL', 'SPECIFIC_USERS'],
      default: 'ALL',
      description: 'ALL=全部用户，SPECIFIC_USERS=指定用户'
    },

    // 需要强制退出的用户ID列表
    forceLogoutUserIds: {
      type: 'array',
      items: 'ObjectId',
      description: '需要强制退出的用户ID列表'
    }
  },

  indexes: [
    { fields: { version_type: 1 }, unique: true, name: 'idx_version_type' }
  ],

  defaultPermissions: {
    read: 'auth != null',
    write: 'role == "SUPER_ADMIN"'
  }
};

// 版本类型枚举
dataVersionSchema.VERSION_TYPE = {
  PRODUCTS: 'products',       // 商品数据
  CATEGORIES: 'categories',   // 类别数据
  STORES: 'stores',          // 门店数据
  CONFIG: 'config',          // 系统配置
  PERMISSION: 'permission'   // 权限配置
};

// 初始化版本数据
dataVersionSchema.INIT_VERSIONS = [
  { versionType: 'products', version: 1 },
  { versionType: 'categories', version: 1 },
  { versionType: 'stores', version: 1 },
  { versionType: 'config', version: 1 },
  { versionType: 'permission', version: 1 }
];

module.exports = dataVersionSchema;
