/**
 * @fileOverview 采购执行详情页
 * @description 采购岗执行采购操作：填写实际采购数量/价格，标记到货
 */

const cloud = require('../../../libs/cloudcall');

Page({
  data: {
    orderId: '',
    orderStatus: '',
    storeName: '',
    order: {},
    items: [],
    // 金额统计
    reportAmount: '0.00',
    actualAmount: '0.00',
    diffAmount: '0.00',
    diffRate: '0%',
    diffClass: '',
    // 状态文本
    statusText: {
      PENDING_AUDIT: '待审核',
      APPROVED: '待采购',
      REJECTED: '已驳回',
      PURCHASING: '采购中',
      PENDING_DELIVERY: '待到货',
      DELIVERED: '已到货'
    },
    loading: true,
    submitting: false
  },

  onLoad(options) {
    if (options.id) {
      this.setData({
        orderId: options.id,
        orderStatus: options.status || '',
        storeName: options.storeName ? decodeURIComponent(options.storeName) : ''
      });
      this.loadOrderDetail();
    }
  },

  /**
   * 加载订单详情
   */
  async loadOrderDetail() {
    this.setData({ loading: true });

    try {
      const res = await cloud.callFunction({
        name: 'purchase/getPurchaseOrderDetail',
        data: { id: this.data.orderId }
      });

      if (res.code === 0) {
        const order = res.data.order;
        const items = (res.data.items || []).map(item => ({
          ...item,
          // 初始化实际采购数量和价格（默认等于提报值）
          actual_quantity: item.actual_quantity || item.quantity,
          actual_price: item.actual_price ? (item.actual_price / 100) : (item.purchase_price / 100),
          purchase_price_display: (item.purchase_price / 100).toFixed(2),
          subtotal: (item.purchase_price * item.quantity / 100).toFixed(2)
        }));

        // 格式化时间
        if (order.created_at) {
          const d = new Date(order.created_at);
          order.created_at = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
        }

        // 计算提报金额
        const reportAmount = items.reduce((sum, item) => {
          return sum + (item.purchase_price / 100) * item.quantity;
        }, 0);

        this.setData({
          order,
          items,
          orderStatus: order.status,
          storeName: order.store_name || this.data.storeName,
          reportAmount: reportAmount.toFixed(2),
          loading: false
        });

        this.calcActualAmount();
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

  /**
   * 计算实际执行金额
   */
  calcActualAmount() {
    let totalActual = 0;
    this.data.items.forEach(item => {
      const qty = parseInt(item.actual_quantity) || 0;
      const price = parseFloat(item.actual_price) || 0;
      totalActual += qty * price;
    });

    const report = parseFloat(this.data.reportAmount) || 0;
    const diff = totalActual - report;
    const diffRate = report > 0 ? ((diff / report) * 100).toFixed(1) : '0.0';

    this.setData({
      actualAmount: totalActual.toFixed(2),
      diffAmount: `${diff >= 0 ? '+' : ''}${diff.toFixed(2)}`,
      diffRate: `${diff >= 0 ? '+' : ''}${diffRate}%`,
      diffClass: diff >= 0 ? 'success' : 'danger'
    });
  },

  /**
   * 修改实际采购数量
   */
  onActualQuantityInput(e) {
    const index = e.currentTarget.dataset.index;
    const value = e.detail.value;
    const items = [...this.data.items];
    items[index].actual_quantity = parseInt(value) || 0;
    this.setData({ items });
    this.calcActualAmount();
  },

  /**
   * 修改实际采购单价
   */
  onActualPriceInput(e) {
    const index = e.currentTarget.dataset.index;
    const value = e.detail.value;
    const items = [...this.data.items];
    items[index].actual_price = parseFloat(value) || 0;
    this.setData({ items });
    this.calcActualAmount();
  },

  /**
   * 修改采购备注
   */
  onPurchaseRemarkInput(e) {
    const index = e.currentTarget.dataset.index;
    const value = e.detail.value;
    const items = [...this.data.items];
    items[index].purchase_remark = value;
    this.setData({ items });
  },

  /**
   * 执行采购（提交实际采购信息）
   */
  async onExecutePurchase() {
    if (this.data.submitting) return;

    // 校验
    const hasInvalid = this.data.items.some(item => {
      const qty = parseInt(item.actual_quantity);
      return isNaN(qty) || qty < 0;
    });

    if (hasInvalid) {
      wx.showToast({ title: '请填写有效的采购数量', icon: 'none' });
      return;
    }

    const allZero = this.data.items.every(item => {
      return parseInt(item.actual_quantity) === 0;
    });

    if (allZero) {
      wx.showToast({ title: '至少填写一项采购数量', icon: 'none' });
      return;
    }

    wx.showModal({
      title: '确认执行采购',
      content: `实际执行金额：¥${this.data.actualAmount}\n确定提交？`,
      success: async (res) => {
        if (res.confirm) {
          await this.doExecute();
        }
      }
    });
  },

  /**
   * 执行采购提交
   */
  async doExecute() {
    this.setData({ submitting: true });

    try {
      const items = this.data.items.map(item => ({
        itemId: item._id,
        actualQuantity: parseInt(item.actual_quantity) || 0,
        actualPrice: parseFloat(item.actual_price) || 0,
        purchaseRemark: item.purchase_remark || ''
      }));

      const res = await cloud.callFunction({
        name: 'purchasing/executePurchase',
        data: {
          orderId: this.data.orderId,
          items: items
        }
      });

      if (res.code === 0) {
        wx.showToast({ title: '采购执行成功', icon: 'success' });
        setTimeout(() => {
          wx.navigateBack();
        }, 1500);
      } else {
        wx.showToast({ title: res.message || '执行失败', icon: 'none' });
      }
    } catch (err) {
      console.error('Execute purchase error:', err);
      wx.showToast({ title: '执行失败', icon: 'none' });
    } finally {
      this.setData({ submitting: false });
    }
  },

  /**
   * 标记待到货
   */
  async onMarkDelivered() {
    if (this.data.submitting) return;

    wx.showModal({
      title: '确认标记',
      content: '确认将此订单标记为待到货？',
      success: async (res) => {
        if (res.confirm) {
          await this.doMarkDelivered();
        }
      }
    });
  },

  /**
   * 标记待到货提交
   */
  async doMarkDelivered() {
    this.setData({ submitting: true });

    try {
      const res = await cloud.callFunction({
        name: 'purchasing/markDelivered',
        data: { orderId: this.data.orderId }
      });

      if (res.code === 0) {
        wx.showToast({ title: '已标记为待到货', icon: 'success' });
        setTimeout(() => {
          wx.navigateBack();
        }, 1500);
      } else {
        wx.showToast({ title: res.message || '操作失败', icon: 'none' });
      }
    } catch (err) {
      console.error('Mark delivered error:', err);
      wx.showToast({ title: '操作失败', icon: 'none' });
    } finally {
      this.setData({ submitting: false });
    }
  },

  /**
   * 标记已到货（从待到货变为已到货）
   * 注意：当前云函数 markDelivered 是将 PURCHASING 变为 PENDING_DELIVERY
   * 需要额外的功能将 PENDING_DELIVERY 变为 DELIVERED
   */
  async onMarkReceived() {
    if (this.data.submitting) return;

    wx.showModal({
      title: '确认签收',
      content: '确认货物已送达门店？',
      success: async (res) => {
        if (res.confirm) {
          await this.doMarkReceived();
        }
      }
    });
  },

  /**
   * 标记已到货提交
   */
  async doMarkReceived() {
    this.setData({ submitting: true });

    try {
      // 直接更新订单状态为已到货
      const res = await cloud.callFunction({
        name: 'purchasing/markDelivered',
        data: {
          orderId: this.data.orderId,
          markReceived: true
        }
      });

      if (res.code === 0) {
        wx.showToast({ title: '已确认签收', icon: 'success' });
        setTimeout(() => {
          wx.navigateBack();
        }, 1500);
      } else {
        wx.showToast({ title: res.message || '操作失败', icon: 'none' });
      }
    } catch (err) {
      console.error('Mark received error:', err);
      wx.showToast({ title: '操作失败', icon: 'none' });
    } finally {
      this.setData({ submitting: false });
    }
  }
});
