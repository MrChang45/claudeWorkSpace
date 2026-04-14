/**
 * @fileOverview 商品集合 Schema 定义
 * @module database/collections/product
 *
 * 集合名称: product
 * 用途: 存储商品信息
 *
 * 字段说明:
 * - product_no: 商品编号，格式：PROD_YYYYMMDD_XXX
 * - purchase_price: 采购价（单位：分，避免浮点数精度问题）
 * - version: 数据版本号（用于本地缓存控制）
 * - status: 启用/禁用状态
 */

const productSchema = {
  collectionName: 'product',

  fields: {
    // 商品编号
    productNo: {
      type: 'string',
      required: true,
      unique: true,
      description: '商品编号，格式：PROD_YYYYMMDD_XXX'
    },

    // 商品名称
    name: {
      type: 'string',
      required: true,
      maxLength: 100,
      description: '商品名称'
    },

    // 商品类别ID
    categoryId: {
      type: 'ObjectId',
      ref: 'product_category',
      required: true,
      description: '商品类别ID'
    },

    // 类别名称（冗余）
    categoryName: {
      type: 'string',
      description: '类别名称'
    },

    // 类别编码（冗余）
    categoryNo: {
      type: 'string',
      description: '类别编码'
    },

    // 品牌
    brand: {
      type: 'string',
      maxLength: 100,
      description: '品牌，化妆品类别必填'
    },

    // 规格
    spec: {
      type: 'string',
      required: true,
      maxLength: 50,
      description: '规格，如 50ml'
    },

    // 商品图片URL
    imageUrl: {
      type: 'string',
      description: '商品主图URL'
    },

    // 零售价（单位：分）
    retailPrice: {
      type: 'number',
      required: true,
      min: 0,
      description: '零售价/销售价，单位：分'
    },

    // 数据版本号（用于缓存控制）
    version: {
      type: 'number',
      default: 1,
      description: '数据版本号，每次修改+1'
    },

    // 状态
    status: {
      type: 'enum',
      enumValues: ['ENABLED', 'DISABLED', 'PENDING_REVIEW'],
      default: 'ENABLED',
      description: '状态: ENABLED=启用, DISABLED=禁用, PENDING_REVIEW=待审核'
    },

    // 提交人ID
    submittedBy: {
      type: 'string',
      description: '商品提交人ID（店员/店长创建时记录）'
    },

    // 提交人姓名
    submittedByName: {
      type: 'string',
      description: '商品提交人姓名'
    },

    // 提交时间
    submittedAt: {
      type: 'Date',
      description: '商品提交时间'
    },

    // 审核人ID
    reviewedBy: {
      type: 'string',
      description: '审核人ID（采购岗审核时记录）'
    },

    // 审核人姓名
    reviewedByName: {
      type: 'string',
      description: '审核人姓名'
    },

    // 审核时间
    reviewedAt: {
      type: 'Date',
      description: '审核时间'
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
    { fields: { product_no: 1 }, unique: true, name: 'idx_product_no' },
    { fields: { category_id: 1, status: 1 }, name: 'idx_category_status' },
    { fields: { brand: 1, status: 1 }, name: 'idx_brand_status' },
    { fields: { name: 1 }, name: 'idx_name' },
    { fields: { status: 1, version: -1 }, name: 'idx_status_version' },
    { fields: { status: 1, submitted_at: -1 }, name: 'idx_status_submitted_at' },
    { fields: { submitted_by: 1, submitted_at: -1 }, name: 'idx_submitted_by_at' }
  ],

  defaultPermissions: {
    read: 'auth != null',
    write: 'role == "SUPER_ADMIN" || role == "PURCHASER"'
  }
};

// 状态枚举
productSchema.STATUS = {
  ENABLED: 'ENABLED',
  DISABLED: 'DISABLED',
  PENDING_REVIEW: 'PENDING_REVIEW'
};

module.exports = productSchema;
