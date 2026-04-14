/**
 * @fileOverview 审核详情页
 * @description 审核员查看订单详情并执行审核操作，图片本地缓存
 */

const cloud = require('../../../libs/cloudcall');
const imageCache = require('../../../utils/imageCache');

Page({
  data: {
    orderId: '',
    order: {},
    items: [],
    showRejectModal: false,
    rejectReason: '',
    statusText: {
      PENDING_AUDIT: '待审核',
      APPROVED: '已通过',
      REJECTED: '已驳回',
      PURCHASING: '采购中',
      PENDING_DELIVERY: '待到货',
      DELIVERED: '已到货'
    },
    statusIcon: {
      PENDING_AUDIT: '⏳',
      APPROVED: '✅',
      REJECTED: '❌',
      PURCHASING: '📦',
      PENDING_DELIVERY: '🚚',
      DELIVERED: '🎉'
    },
    statusDesc: ''
  },

  onLoad(options) {
    if (options.id) {
      this.setData({ orderId: options.id });
      this.loadOrderDetail();
    }
  },

  async loadOrderDetail() {
    try {
      wx.showLoading({ title: '加载中...' });
      const res = await cloud.callFunction({
        name: 'purchase/getPurchaseOrderDetail',
        data: { id: this.data.orderId }
      });

      if (res.code === 0) {
        const order = res.data.order;

        // 格式化时间
        if (order.created_at) {
          const d = new Date(order.created_at);
          order.created_at = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
        }

        // 金额差异
        let amountDiff = 0;
        let diffType = '';
        if (order.actual_amount && order.report_amount) {
          amountDiff = order.actual_amount - order.report_amount;
          if (amountDiff > 0) {
            diffType = 'danger';
          } else if (amountDiff < 0) {
            diffType = 'success';
          }
          amountDiff = Math.abs(amountDiff).toFixed(2);
        }

        // 金额处理
        if (order.report_amount && typeof order.report_amount === 'number') {
          order.report_amount = order.report_amount.toFixed(2);
        }
        if (order.actual_amount && typeof order.actual_amount === 'number') {
          order.actual_amount = order.actual_amount.toFixed(2);
        }

        // 商品明细 - 图片本地缓存、状态标识
        const items = (res.data.items || []).map(item => {
          if (item.product_id && item.image_url) {
            item.imageMap = imageCache.getImageSync(item.product_id, item.image_url);
          } else if (item.image_url) {
            item.imageMap = item.image_url;
          }
          // 数量状态标识
          if (!item.actual_quantity || item.actual_quantity === 0) {
            item.qtyStatus = 'not-purchased';
          } else if (item.actual_quantity !== item.quantity) {
            item.qtyStatus = 'qty-mismatch';
          } else {
            item.qtyStatus = '';
          }
          return item;
        });

        this.setData({
          order,
          items,
          statusDesc: this.getStatusDesc(order.status),
          amountDiff: amountDiff || '',
          diffType: diffType || ''
        });
      } else {
        wx.showToast({ title: res.message || '加载失败', icon: 'none' });
      }
    } catch (err) {
      console.error('Load order detail error:', err);
      wx.showToast({ title: '加载失败', icon: 'none' });
    } finally {
      wx.hideLoading();
    }
  },

  getStatusDesc(status) {
    const descMap = {
      PENDING_AUDIT: '等待审核，请尽快处理',
      APPROVED: '已通过审核，等待采购执行',
      REJECTED: '已驳回，申请人可重新提报',
      PURCHASING: '采购执行中',
      PENDING_DELIVERY: '等待到货',
      DELIVERED: '已到货签收'
    };
    return descMap[status] || '';
  },

  onItemImageError(e) {
    const index = e.currentTarget.dataset.index;
    if (index !== undefined) {
      this.setData({ [`items[${index}].imageMap`]: '/images/default-product.png' });
    }
  },

  onApprove() {
    wx.showModal({
      title: '确认审核',
      content: '确定通过该采购申请？',
      success: async (res) => {
        if (res.confirm) {
          await this.doAudit('APPROVE', '');
        }
      }
    });
  },

  onReject() {
    this.setData({ showRejectModal: true, rejectReason: '' });
  },

  onCloseRejectModal() {
    this.setData({ showRejectModal: false, rejectReason: '' });
  },

  onRejectReasonInput(e) {
    this.setData({ rejectReason: e.detail.value });
  },

  onConfirmReject() {
    const reason = this.data.rejectReason;
    if (!reason) {
      wx.showToast({ title: '请输入驳回原因', icon: 'none' });
      return;
    }
    this.doAudit('REJECT', reason);
    this.onCloseRejectModal();
  },

  async doAudit(action, rejectReason) {
    try {
      const res = await cloud.callFunction({
        name: 'audit/auditOrder',
        data: { orderId: this.data.orderId, action, rejectReason }
      });

      if (res.code === 0) {
        wx.showToast({ title: action === 'APPROVE' ? '已通过' : '已驳回', icon: 'success' });
        setTimeout(() => { wx.navigateBack(); }, 1500);
      } else {
        wx.showToast({ title: res.message || '操作失败', icon: 'none' });
      }
    } catch (err) {
      console.error('Audit error:', err);
      wx.showToast({ title: '操作失败', icon: 'none' });
    }
  },

  stopPropagation() {}
});