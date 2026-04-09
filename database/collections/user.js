/**
 * @fileOverview 用户集合 Schema 定义
 * @module database/collections/user
 *
 * 集合名称: user
 * 用途: 存储所有用户信息
 *
 * 字段说明:
 * - phone: 手机号（登录账号），唯一索引
 * - password: 密码（bcrypt加密存储）
 * - role: 角色枚举
 * - store_id: 所属门店（店员/店长必填）
 * - status: 用户状态
 * - login_token: 当前登录Token（用于强制退出）
 *
 * 索引:
 * - { phone: 1 } - 手机号唯一索引
 * - { role: 1, status: 1 } - 角色+状态筛选
 * - { store_id: 1, status: 1 } - 门店+状态筛选
 */

const userSchema = {
  // 集合名称
  collectionName: 'user',

  // 字段定义
  fields: {
    // 手机号（登录账号）
    phone: {
      type: 'string',
      required: true,
      unique: true,
      validation: /^1[3-9]\d{9}$/, // 11位手机号
      description: '手机号，唯一索引'
    },

    // 密码（bcrypt加密存储）
    password: {
      type: 'string',
      required: true,
      description: '密码，bcrypt加密存储'
    },

    // 姓名
    name: {
      type: 'string',
      required: true,
      minLength: 2,
      maxLength: 50,
      description: '姓名，2-50字符'
    },

    // 角色
    role: {
      type: 'enum',
      enumValues: ['SUPER_ADMIN', 'SHOP_ASSISTANT', 'SHOP_MANAGER', 'AUDITOR', 'PURCHASER', 'BOSS'],
      required: true,
      description: '角色编码'
    },

    // 角色名称（冗余存储，便于显示）
    roleName: {
      type: 'string',
      description: '角色名称'
    },

    // 所属门店ID
    store_id: {
      type: 'ObjectId',
      ref: 'store',
      description: '所属门店ID，店员/店长必填'
    },

    // 门店名称（冗余存储）
    storeName: {
      type: 'string',
      description: '门店名称'
    },

    // 用户状态
    status: {
      type: 'enum',
      enumValues: ['PENDING_AUDIT', 'APPROVED', 'DISABLED', 'DELETED'],
      default: 'PENDING_AUDIT',
      description: '用户状态'
    },

    // 注册审核备注
    registerAuditRemark: {
      type: 'string',
      maxLength: 200,
      description: '注册审核备注'
    },

    // 注册驳回原因
    registerRejectReason: {
      type: 'string',
      maxLength: 200,
      description: '注册驳回原因'
    },

    // 密码最后修改时间
    passwordChangedAt: {
      type: 'Date',
      description: '密码最后修改时间'
    },

    // 当前登录Token
    loginToken: {
      type: 'string',
      description: '当前登录Token，用于强制退出'
    },

    // Token过期时间
    loginTokenExpire: {
      type: 'Date',
      description: 'Token过期时间'
    },

    // 创建时间
    createdAt: {
      type: 'Date',
      default: 'now',
      description: '创建时间'
    },

    // 更新时间
    updatedAt: {
      type: 'Date',
      default: 'now',
      description: '更新时间'
    }
  },

  // 索引定义
  indexes: [
    { fields: { phone: 1 }, unique: true, name: 'idx_phone' },
    { fields: { role: 1, status: 1 }, name: 'idx_role_status' },
    { fields: { store_id: 1, status: 1 }, name: 'idx_store_status' },
    { fields: { created_at: -1 }, name: 'idx_created_at' }
  ],

  // 默认权限
  defaultPermissions: {
    read: 'doc._openid == auth.uid || role == "SUPER_ADMIN"',
    write: 'role == "SUPER_ADMIN"'
  }
};

// 导出角色枚举值
userSchema.ROLE = {
  SUPER_ADMIN: 'SUPER_ADMIN',
  SHOP_ASSISTANT: 'SHOP_ASSISTANT',
  SHOP_MANAGER: 'SHOP_MANAGER',
  AUDITOR: 'AUDITOR',
  PURCHASER: 'PURCHASER',
  BOSS: 'BOSS'
};

// 导出状态枚举值
userSchema.STATUS = {
  PENDING_AUDIT: 'PENDING_AUDIT',
  APPROVED: 'APPROVED',
  DISABLED: 'DISABLED',
  DELETED: 'DELETED'
};

// 导出角色名称映射
userSchema.ROLE_NAME_MAP = {
  SUPER_ADMIN: '超级管理员',
  SHOP_ASSISTANT: '门店店员',
  SHOP_MANAGER: '门店店长',
  AUDITOR: '审核岗',
  PURCHASER: '采购岗',
  BOSS: '老板'
};

module.exports = userSchema;
