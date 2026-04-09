/**
 * @fileOverview 门店集合 Schema 定义
 * @module database/collections/store
 *
 * 集合名称: store
 * 用途: 存储门店信息
 *
 * 字段说明:
 * - store_no: 门店编号，格式：STORE_YYYYMMDD_XXX
 * - name: 门店名称
 * - address: 门店地址
 * - status: 门店状态
 *
 * 索引:
 * - { store_no: 1 } - 编号唯一索引
 * - { status: 1, name: 1 } - 状态+名称联合索引
 */

const storeSchema = {
  collectionName: 'store',

  fields: {
    // 门店编号
    storeNo: {
      type: 'string',
      required: true,
      unique: true,
      description: '门店编号，格式：STORE_YYYYMMDD_XXX'
    },

    // 门店名称
    name: {
      type: 'string',
      required: true,
      minLength: 2,
      maxLength: 100,
      description: '门店名称'
    },

    // 门店地址
    address: {
      type: 'string',
      required: true,
      minLength: 2,
      maxLength: 255,
      description: '门店地址'
    },

    // 负责人姓名
    managerName: {
      type: 'string',
      maxLength: 50,
      description: '负责人姓名'
    },

    // 联系电话
    phone: {
      type: 'string',
      maxLength: 20,
      description: '联系电话'
    },

    // 门店状态
    status: {
      type: 'enum',
      enumValues: ['ENABLED', 'DISABLED'],
      default: 'ENABLED',
      description: '门店状态'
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

  indexes: [
    { fields: { store_no: 1 }, unique: true, name: 'idx_store_no' },
    { fields: { status: 1, name: 1 }, name: 'idx_status_name' },
    { fields: { created_at: -1 }, name: 'idx_created_at' }
  ],

  defaultPermissions: {
    read: 'auth != null',
    write: 'role == "SUPER_ADMIN"'
  }
};

// 状态枚举
storeSchema.STATUS = {
  ENABLED: 'ENABLED',
  DISABLED: 'DISABLED'
};

module.exports = storeSchema;
