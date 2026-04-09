/**
 * @fileOverview 角色权限配置集合 Schema 定义
 * @module database/collections/role_permission
 *
 * 集合名称: role_permission
 * 用途: 存储各角色的菜单权限、功能权限和数据权限
 *
 * 字段说明:
 * - role: 角色编码
 * - menu_codes: 可访问的菜单编码列表
 * - permissions: 功能权限列表
 * - data_scope: 数据权限范围（SELF/STORE/ALL）
 */

const rolePermissionSchema = {
  collectionName: 'role_permission',

  fields: {
    // 角色编码
    role: {
      type: 'string',
      required: true,
      unique: true,
      description: '角色编码，唯一索引'
    },

    // 角色名称
    roleName: {
      type: 'string',
      description: '角色名称'
    },

    // 菜单权限编码列表
    menuCodes: {
      type: 'array',
      items: 'string',
      description: '可访问的菜单编码列表'
    },

    // 功能权限列表
    permissions: {
      type: 'array',
      items: 'string',
      description: '可执行的操作权限列表'
    },

    // 数据权限范围
    dataScope: {
      type: 'enum',
      enumValues: ['SELF', 'STORE', 'ALL'],
      default: 'SELF',
      description: 'SELF=仅本人，STORE=本门店，ALL=所有'
    },

    // 更新时间
    updatedAt: {
      type: 'Date',
      default: 'now',
      description: '更新时间'
    }
  },

  indexes: [
    { fields: { role: 1 }, unique: true, name: 'idx_role' },
    { fields: { updated_at: -1 }, name: 'idx_updated_at' }
  ],

  defaultPermissions: {
    read: 'auth != null',
    write: 'role == "SUPER_ADMIN"'
  }
};

// 角色枚举
rolePermissionSchema.ROLE = {
  SUPER_ADMIN: 'SUPER_ADMIN',
  SHOP_ASSISTANT: 'SHOP_ASSISTANT',
  SHOP_MANAGER: 'SHOP_MANAGER',
  AUDITOR: 'AUDITOR',
  PURCHASER: 'PURCHASER',
  BOSS: 'BOSS'
};

// 数据权限范围枚举
rolePermissionSchema.DATA_SCOPE = {
  SELF: 'SELF',     // 仅本人数据
  STORE: 'STORE',   // 本门店数据
  ALL: 'ALL'        // 所有数据
};

// 默认权限配置
rolePermissionSchema.DEFAULT_PERMISSIONS = {
  SUPER_ADMIN: {
    roleName: '超级管理员',
    menuCodes: ['*'],
    permissions: ['*'],
    dataScope: 'ALL'
  },
  SHOP_ASSISTANT: {
    roleName: '门店店员',
    menuCodes: ['index', 'product', 'purchase', 'my'],
    permissions: ['product.view', 'purchase.create', 'purchase.view.self'],
    dataScope: 'SELF'
  },
  SHOP_MANAGER: {
    roleName: '门店店长',
    menuCodes: ['index', 'product', 'purchase', 'report', 'my'],
    permissions: ['product.view', 'purchase.create', 'purchase.view.store', 'report.store'],
    dataScope: 'STORE'
  },
  AUDITOR: {
    roleName: '审核岗',
    menuCodes: ['index', 'audit', 'purchase', 'my'],
    permissions: ['audit.view', 'audit.approve', 'audit.reject', 'purchase.view.all'],
    dataScope: 'ALL'
  },
  PURCHASER: {
    roleName: '采购岗',
    menuCodes: ['index', 'product', 'purchase', 'my'],
    permissions: ['product.create', 'product.update', 'product.view', 'purchase.view.all', 'purchase.execute'],
    dataScope: 'ALL'
  },
  BOSS: {
    roleName: '老板',
    menuCodes: ['index', 'report', 'purchase', 'my'],
    permissions: ['report.view', 'report.export', 'purchase.view.all'],
    dataScope: 'ALL'
  }
};

// 菜单编码定义
rolePermissionSchema.MENU_CODES = {
  INDEX: 'index',                 // 首页
  PRODUCT: 'product',             // 商品
  PURCHASE: 'purchase',           // 采购需求
  AUDIT: 'audit',                // 审核
  REPORT: 'report',              // 报表
  USER: 'user',                  // 用户管理
  STORE: 'store',               // 门店管理
  CATEGORY: 'category',          // 类别管理
  PERMISSION: 'permission',      // 权限配置
  SYSTEM: 'system',             // 系统配置
  MY: 'my'                     // 我的
};

module.exports = rolePermissionSchema;
