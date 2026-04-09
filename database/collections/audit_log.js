/**
 * @fileOverview 审核记录集合 Schema 定义
 * @module database/collections/audit_log
 *
 * 集合名称: audit_log
 * 用途: 存储审核操作记录
 */

const auditLogSchema = {
  collectionName: 'audit_log',

  fields: {
    // 订单ID
    orderId: {
      type: 'ObjectId',
      ref: 'purchase_order',
      required: true,
      description: '关联订单ID'
    },

    // 订单编号（冗余）
    orderNo: {
      type: 'string',
      description: '订单编号'
    },

    // 审核人ID
    auditorId: {
      type: 'ObjectId',
      ref: 'user',
      required: true,
      description: '审核人ID'
    },

    // 审核人姓名（冗余）
    auditorName: {
      type: 'string',
      description: '审核人姓名'
    },

    // 审核操作
    action: {
      type: 'enum',
      enumValues: ['APPROVE', 'REJECT'],
      required: true,
      description: 'APPROVE=通过，REJECT=驳回'
    },

    // 审核备注
    remark: {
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

    // 创建时间
    createdAt: {
      type: 'Date',
      default: 'now',
      description: '审核时间'
    }
  },

  indexes: [
    { fields: { order_id: 1, created_at: -1 }, name: 'idx_order_created' },
    { fields: { auditor_id: 1, created_at: -1 }, name: 'idx_auditor_created' },
    { fields: { created_at: -1 }, name: 'idx_created_at' }
  ],

  defaultPermissions: {
    read: 'role in ["AUDITOR", "PURCHASER", "BOSS", "SUPER_ADMIN"] || doc.order_id in purchase_order.where(applicant_id == auth.uid)',
    write: 'role == "AUDITOR"'
  }
};

// 审核操作枚举
auditLogSchema.ACTION = {
  APPROVE: 'APPROVE',  // 通过
  REJECT: 'REJECT'     // 驳回
};

module.exports = auditLogSchema;
