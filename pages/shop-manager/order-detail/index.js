const cloud = require('../../../libs/cloudcall');
Page({
  data: {
    orderId: '',
    order: {},
    items: [],
    orderStatusText: {
      PENDING_AUDIT: '待审核',
      APPROVED: '待采购',
      REJECTED: '已驳回',
      PURCHASING: '采购中',
      PENDING_DELIVERY: '待到货',
      DELIVERED: '已到货'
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
        // 处理金额分转元（云函数已除以100转元，此处直接保留原值）
        if (order.report_amount) {
          order.report_amount = order.report_amount.toFixed(2);
        }
        if (order.actual_amount) {
          order.actual_amount = order.actual_amount.toFixed(2);
        }
        if (order.discount_amount) {
          order.discount_amount = order.discount_amount.toFixed(2);
        }
        // 商品明细（金额已由云函数转换）
        const items = res.data.items || [];

        this.setData({
          order,
          items,
          statusDesc: this.getStatusDesc(order.status)
        });
      } else {
        wx.showToast({
          title: res.message || '加载失败',
          icon: 'none'
        });
      }
    } catch (err) {
      console.error('Load order detail error:', err);
      wx.showToast({
        title: '加载失败',
        icon: 'none'
      });
    } finally {
      wx.hideLoading();
    }
  },

  getStatusDesc(status) {
    const descMap = {
      PENDING_AUDIT: '等待审核岗审核，请耐心等候',
      APPROVED: '已审核通过，采购执行中',
      REJECTED: '审核未通过，请查看原因后重新提报',
      PURCHASING: '采购执行中，请等待到货',
      PENDING_DELIVERY: '商品采购完成，等待送达门店',
      DELIVERED: '货物已送达门店，签收完成'
    };
    return descMap[status] || '';
  },

  onResubmit() {
    wx.navigateTo({
      url: `/pages/shop-manager/product-list/index?resubmit=1&orderId=${this.data.orderId}`
    });
  },

  onPullDownRefresh() {
    this.loadOrderDetail().finally(() => {
      wx.stopPullDownRefresh();
    });
  }
});
