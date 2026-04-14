/**
 * @fileOverview 采购岗-订单详情页
 * @description 查看订单详情，支持执行采购/标记到货等操作
 */

const cloud = require('../../../libs/cloudcall');

Page({
  data: {
    orderId: '',
    order: {},
    items: [],
    reportAmount: '0.00',
    actualAmount: '0.00',
    loading: true,
    statusText: {
      PENDING_AUDIT: '待审核',
      APPROVED: '待采购',
      REJECTED: '已驳回',
      PURCHASING: '采购中',
      PENDING_DELIVERY: '待到货',
      DELIVERED: '已到货'
    },
    statusIcon: {
      PENDING_AUDIT: '⏳',
      APPROVED: '✅',
      REJECTED: '❌',
      PURCHASING: '🔄',
      PENDING_DELIVERY: '🚚',
      DELIVERED: '📦'
    }
  },

  onLoad(options) {
    if (options.id) {
      this.setData({ orderId: options.id });
      this.loadOrderDetail();
    }
  },

  async loadOrderDetail() {
    this.setData({ loading: true });
    try {
      const res = await cloud.callFunctionQuiet({
        name: 'purchase/getPurchaseOrderDetail',
        data: { id: this.data.orderId }
      });

      if (res.code === 0) {
        const order = res.data.order;
        // 云函数已转换价格为元，前端直接使用
        const items = (res.data.items || []).map(item => {
          const qtyStatus = !item.actual_quantity || item.actual_quantity === 0
            ? 'not-purchased'
            : (item.actual_quantity !== item.quantity ? 'qty-mismatch' : '');
          return {
            ...item,
            retail_price_display: (item.retail_price || 0).toFixed(2),
            actual_price_display: item.actual_price ? item.actual_price.toFixed(2) : '',
            qtyStatus
          };
        });

        // 格式化时间
        if (order.created_at) {
          const d = new Date(order.created_at);
          order.created_at = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
        }

        // 计算提报金额（使用销售价，已为元单位）
        const reportAmount = items.reduce((sum, item) => {
          return sum + (item.retail_price || 0) * item.quantity;
        }, 0);

        const actualAmount = order.actual_amount ? order.actual_amount.toFixed(2) : '0.00';

        this.setData({
          order,
          items,
          reportAmount: reportAmount.toFixed(2),
          actualAmount,
          loading: false
        });
      } else {
        wx.showToast({ title: res.message || '加载失败', icon: 'none' });
        this.setData({ loading: false });
      }
    } catch (err) {
      console.error('Load order detail error:', err);
      wx.showToast({ title: '加载失败', icon: 'none' });
      this.setData({ loading: false });
    }
  },

  onItemImageError(e) {
    const index = e.currentTarget.dataset.index;
    const items = [...this.data.items];
    if (items[index]) {
      items[index].image_url = '/images/default-product.png';
      this.setData({ items });
    }
  },

  onGoExecute() {
    wx.navigateTo({
      url: `/pages/purchaser/purchase-execute/index?id=${this.data.orderId}`
    });
  },

  async onMarkDelivered() {
    wx.showModal({
      title: '确认标记',
      content: '确认将此订单标记为待到货？',
      success: async (res) => {
        if (res.confirm) {
          try {
            const result = await cloud.callFunctionQuiet({
              name: 'purchasing/markDelivered',
              data: { orderId: this.data.orderId }
            });
            if (result.code === 0) {
              wx.showToast({ title: '已标记为待到货', icon: 'success' });
              this.loadOrderDetail();
            } else {
              wx.showToast({ title: result.message || '操作失败', icon: 'none' });
            }
          } catch (err) {
            wx.showToast({ title: '操作失败', icon: 'none' });
          }
        }
      }
    });
  },

  async onMarkReceived() {
    wx.showModal({
      title: '确认签收',
      content: '确认货物已送达门店？',
      success: async (res) => {
        if (res.confirm) {
          try {
            const result = await cloud.callFunctionQuiet({
              name: 'purchasing/markDelivered',
              data: { orderId: this.data.orderId, markReceived: true }
            });
            if (result.code === 0) {
              wx.showToast({ title: '已确认签收', icon: 'success' });
              this.loadOrderDetail();
            } else {
              wx.showToast({ title: result.message || '操作失败', icon: 'none' });
            }
          } catch (err) {
            wx.showToast({ title: '操作失败', icon: 'none' });
          }
        }
      }
    });
  }
});
