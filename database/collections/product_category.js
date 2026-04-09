/**
 * @fileOverview 商品类别集合 Schema 定义
 * @module database/collections/product_category
 *
 * 集合名称: product_category
 * 用途: 存储商品类别信息（17类商品）
 *
 * 字段说明:
 * - category_no: 类别编码，如 SKIN_CARE, MAKEUP 等
 * - category_type: 类别类型（COSMETIC/OPERATION）
 * - parent_id: 父级ID（支持二级分类）
 *
 * 索引:
 * - { category_no: 1 } - 编码唯一索引
 * - { parent_id: 1, sort_order: 1 } - 父级+排序
 */

const productCategorySchema = {
  collectionName: 'product_category',

  fields: {
    // 类别编码
    categoryNo: {
      type: 'string',
      required: true,
      unique: true,
      description: '类别编码，如 SKIN_CARE'
    },

    // 类别名称
    name: {
      type: 'string',
      required: true,
      maxLength: 100,
      description: '类别名称'
    },

    // 类别类型
    categoryType: {
      type: 'enum',
      enumValues: ['COSMETIC', 'OPERATION'],
      required: true,
      description: 'COSMETIC=化妆品类，OPERATION=门店经营类'
    },

    // 父级ID
    parentId: {
      type: 'ObjectId',
      ref: 'product_category',
      description: '父级ID，一级类别为null'
    },

    // 层级深度
    level: {
      type: 'number',
      default: 1,
      description: '层级深度，1=一级'
    },

    // 排序号
    sortOrder: {
      type: 'number',
      default: 0,
      description: '排序号，数字越小越靠前'
    },

    // 类别图片URL
    imageUrl: {
      type: 'string',
      description: '类别图片URL'
    },

    // 状态
    status: {
      type: 'enum',
      enumValues: ['ENABLED', 'DISABLED'],
      default: 'ENABLED',
      description: '状态'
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
    { fields: { category_no: 1 }, unique: true, name: 'idx_category_no' },
    { fields: { parent_id: 1, sort_order: 1 }, name: 'idx_parent_sort' },
    { fields: { category_type: 1, status: 1 }, name: 'idx_type_status' },
    { fields: { status: 1 }, name: 'idx_status' }
  ],

  defaultPermissions: {
    read: 'auth != null',
    write: 'role == "SUPER_ADMIN"'
  }
};

// 类别类型枚举
productCategorySchema.CATEGORY_TYPE = {
  COSMETIC: 'COSMETIC',     // 化妆品类
  OPERATION: 'OPERATION'    // 门店经营类
};

// 状态枚举
productCategorySchema.STATUS = {
  ENABLED: 'ENABLED',
  DISABLED: 'DISABLED'
};

// 默认17类商品类别数据
productCategorySchema.DEFAULT_CATEGORIES = [
  // 化妆品类（14类）
  { categoryNo: 'SKIN_CARE', name: '护肤', categoryType: 'COSMETIC', sortOrder: 1 },
  { categoryNo: 'MAKEUP', name: '彩妆', categoryType: 'COSMETIC', sortOrder: 2 },
  { categoryNo: 'MASK', name: '面膜', categoryType: 'COSMETIC', sortOrder: 3 },
  { categoryNo: 'CLEANSING', name: '洁面', categoryType: 'COSMETIC', sortOrder: 4 },
  { categoryNo: 'MOISTURE', name: '爽肤水/精华水', categoryType: 'COSMETIC', sortOrder: 5 },
  { categoryNo: 'ESSENCE', name: '精华/精油', categoryType: 'COSMETIC', sortOrder: 6 },
  { categoryNo: 'LOTION_CREAM', name: '乳液/面霜', categoryType: 'COSMETIC', sortOrder: 7 },
  { categoryNo: 'SUN_CARE', name: '防晒', categoryType: 'COSMETIC', sortOrder: 8 },
  { categoryNo: 'EYE_CARE', name: '眼唇护理', categoryType: 'COSMETIC', sortOrder: 9 },
  { categoryNo: 'BODY_CARE', name: '身体护理', categoryType: 'COSMETIC', sortOrder: 10 },
  { categoryNo: 'MEN_CARE', name: '男士护理', categoryType: 'COSMETIC', sortOrder: 11 },
  { categoryNo: 'BABY_CARE', name: '婴幼护肤', categoryType: 'COSMETIC', sortOrder: 12 },
  { categoryNo: 'HAIR_CARE', name: '头发护理', categoryType: 'COSMETIC', sortOrder: 13 },
  { categoryNo: 'COSMETIC_TOOLS', name: '美容工具', categoryType: 'COSMETIC', sortOrder: 14 },
  // 门店经营类（3类）
  { categoryNo: 'SNACKS', name: '零食', categoryType: 'OPERATION', sortOrder: 21 },
  { categoryNo: 'SHOPPING_BAGS', name: '购物袋/包装', categoryType: 'OPERATION', sortOrder: 22 },
  { categoryNo: 'OTHER', name: '其它', categoryType: 'OPERATION', sortOrder: 23 }
];

module.exports = productCategorySchema;
