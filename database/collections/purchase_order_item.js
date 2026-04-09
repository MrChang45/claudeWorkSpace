/**
 * @fileOverview 采购订单明细集合 Schema 定义
 * @module database/collections/purchase_order_item
 *
 * 集合名称: purchase_order_item
 * 用途: 存储采购需求单的商品明细
 *
 * 字段说明:
 * - order_id: 关联的订单ID
 * - product_id: 商品ID
 * - quantity: 需求数量
 * - purchase_price: 采购价（下单时的价格，单位：分）
 * - actual_quantity: 实际采购数量
 * - actual_price: 实际采购单价（单位：分）
 */

const purchaseOrderItemSchema = {
  collectionName: 'purchase_order_item',

  fields: {
    // 订单ID
    orderId: {
      type: 'ObjectId',
      ref: 'purchase_order',
      required: true,
      description: '关联订单ID'
    },

    // 商品ID
    productId: {
      type: 'ObjectId',
      ref: 'product',
      required: true,
      description: '商品ID'
    },

    // 商品编号（冗余）
    productNo: {
      type: 'string',
      description: '商品编号'
    },

    // 商品名称（冗余）
    productName: {
      type: 'string',
      description: '商品名称'
    },

    // 类别名称（冗余）
    categoryName: {
      type: 'string',
      description: '类别名称'
    },

    // 品牌（冗余）
    brand: {
      type: 'string',
      description: '品牌'
    },

    // 规格（冗余）
    spec: {
      type: 'string',
      description: '规格'
    },

    // 商品图片（冗余）
    imageUrl: {
      type: 'string',
      description: '商品图片URL'
    },

    // 需求数量
    quantity: {
      type: 'number',
      required: true,
      min: 1,
      description: '需求数量'
    },

    // 采购价（单位：分）
    purchasePrice: {
      type: 'number',
      required: true,
      min: 0,
      description: '采购价，单位：分'
    },

    // 提报小计（单位：分）
    subtotalReport: {
      type: 'number',
      description: '提报小计 = quantity * purchase_price'
    },

    // 实际采购数量
    actualQuantity: {
      type: 'number',
      description: '实际采购数量'
    },

    // 实际采购单价（单位：分）
    actualPrice: {
      type: 'number',
      description: '实际采购单价，单位：分'
    },

    // 实际小计（单位：分）
    subtotalActual: {
      type: 'number',
      description: '实际小计'
    },

    // 采购备注
    purchaseRemark: {
      type: 'string',
      maxLength: 200,
      description: '采购备注，如缺货替代说明'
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
    { fields: { order_id: 1 }, name: 'idx_order_id' },
    { fields: { product_id: 1 }, name: 'idx_product_id' }
  ],

  defaultPermissions: {
    read: 'doc.order_id in purchase_order',
    write: 'doc.order_id in purchase_order'
  }
};

module.exports = purchaseOrderItemSchema;
