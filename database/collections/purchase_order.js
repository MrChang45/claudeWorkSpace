/**
 * @fileOverview 采购订单集合 Schema 定义
 * @module database/collections/purchase_order
 *
 * 集合名称: purchase_order
 * 用途: 存储采购需求单
 *
 * 字段说明:
 * - order_no: 订单编号，格式：PO_YYYYMMDDHHmmss_XXX
 * - report_amount: 提报金额（单位：分）
 * - actual_amount: 实际执行金额（单位：分）
 * - status: 订单状态流转
 *
 * 订单状态流转:
 * PENDING_AUDIT -> APPROVED -> PURCHASING -> PENDING_DELIVERY -> DELIVERED
 *       |                                    |
 *       v                                    v
 *    REJECTED  (可重新提报) ------------------+
 */

const purchaseOrderSchema = {
  collectionName: 'purchase_order',

  fields: {
    // 订单编号
    orderNo: {
      type: 'string',
      required: true,
      unique: true,
      description: '订单编号，格式：PO_YYYYMMDDHHmmss_XXX'
    },

    // 门店ID
    storeId: {
      type: 'ObjectId',
      ref: 'store',
      required: true,
      description: '门店ID'
    },

    // 门店名称（冗余）
    storeName: {
      type: 'string',
      description: '门店名称'
    },

    // 申请人ID
    applicantId: {
      type: 'ObjectId',
      ref: 'user',
      required: true,
      description: '申请人ID'
    },

    // 申请人姓名（冗余）
    applicantName: {
      type: 'string',
      description: '申请人姓名'
    },

    // 订单状态
    status: {
      type: 'enum',
      enumValues: ['PENDING_AUDIT', 'APPROVED', 'REJECTED', 'PURCHASING', 'PENDING_DELIVERY', 'DELIVERED'],
      default: 'PENDING_AUDIT',
      description: '订单状态'
    },

    // 提报金额（单位：分）
    reportAmount: {
      type: 'number',
      required: true,
      min: 0,
      description: '提报金额，单位：分'
    },

    // 实际执行金额（单位：分）
    actualAmount: {
      type: 'number',
      default: 0,
      description: '实际执行金额，单位：分'
    },

    // 实际采购总价（单位：分）
    purchaseCost: {
      type: 'number',
      default: 0,
      description: '实际采购总价（采购成本），单位：分'
    },

    // 利润（单位：分）= actual_amount - purchase_cost
    profit: {
      type: 'number',
      default: 0,
      description: '利润 = 实际执行金额 - 实际采购成本，单位：分'
    },

    // 利润率（百分比）
    profitRate: {
      type: 'number',
      default: 0,
      description: '利润率 = profit / actual_amount * 100，百分比'
    },

    // 提报备注
    remark: {
      type: 'string',
      maxLength: 200,
      description: '提报备注'
    },

    // 审核备注
    auditRemark: {
      type: 'string',
      maxLength: 200,
      description: '审核备注'
    },

    // 驳回原因
    rejectReason: {
      type: 'string',
      maxLength: 200,
      description: '驳回原因'
    },

    // 驳回次数
    rejectCount: {
      type: 'number',
      default: 0,
      description: '被驳回次数'
    },

    // 商品种类数
    itemCount: {
      type: 'number',
      default: 0,
      description: '商品种类数'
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
    { fields: { order_no: 1 }, unique: true, name: 'idx_order_no' },
    { fields: { store_id: 1, status: 1, created_at: -1 }, name: 'idx_store_status_created' },
    { fields: { applicant_id: 1, status: 1, created_at: -1 }, name: 'idx_applicant_status_created' },
    { fields: { status: 1, created_at: -1 }, name: 'idx_status_created' },
    { fields: { created_at: -1 }, name: 'idx_created_at' }
  ],

  defaultPermissions: {
    read: 'doc.applicant_id == auth.uid || role in ["AUDITOR", "PURCHASER", "BOSS", "SUPER_ADMIN"]',
    write: 'doc.applicant_id == auth.uid || role in ["AUDITOR", "PURCHASER", "SUPER_ADMIN"]'
  }
};

// 订单状态枚举
purchaseOrderSchema.STATUS = {
  PENDING_AUDIT: 'PENDING_AUDIT',  // 待审核
  APPROVED: 'APPROVED',              // 已通过
  REJECTED: 'REJECTED',            // 已驳回
  PURCHASING: 'PURCHASING',        // 采购中
  PENDING_DELIVERY: 'PENDING_DELIVERY', // 待到货
  DELIVERED: 'DELIVERED'           // 已到货
};

// 状态流转定义
purchaseOrderSchema.STATUS_FLOW = {
  PENDING_AUDIT: ['APPROVED', 'REJECTED'],
  APPROVED: ['PURCHASING'],
  REJECTED: ['PENDING_AUDIT'], // 可重新提报
  PURCHASING: ['PENDING_DELIVERY'],
  PENDING_DELIVERY: ['DELIVERED'],
  DELIVERED: [] // 终态
};

module.exports = purchaseOrderSchema;
