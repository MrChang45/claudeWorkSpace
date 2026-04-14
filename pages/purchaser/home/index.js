/**
 * @fileOverview 采购岗首页（采购工作台）
 * @description 采购工作台：统计概览 + 待采购订单列表 + 快捷入口
 */

const cloud = require('../../../libs/cloudcall');

Page({
  data: {
    userInfo: null,
    greeting: '',
    currentDate: '',
    currentMonthOffset: 0,
    displayMonth: '',
    storeOptions: [],
    storePickerIndex: 0,
    selectedStoreId: '',
    selectedStoreName: '全部',
    stats: {
      totalAmount: '0.00',
      totalCount: 0,
      pendingCount: 0,
      approvedCount: 0,
      purchasingCount: 0,
      deliveredCount: 0
    },
    pendingList: [],
    loading: true,
    statusText: {
      PENDING_AUDIT: '待审核',
      APPROVED: '待采购',
      REJECTED: '已驳回',
      PURCHASING: '采购中',
      PENDING_DELIVERY: '待到货',
      DELIVERED: '已到货'
    }
  },

  onLoad() {
    this.initUserInfo();
    this.initDate();
    this.loadStores();
  },

  onShow() {
    this.initUserInfo();
    this.loadStats();
    this.loadPendingOrders();
  },

  initUserInfo() {
    const app = getApp();
    let userInfo = app.globalData.userInfo;
    if (!userInfo) {
      userInfo = wx.getStorageSync('userInfo');
      if (userInfo) app.globalData.userInfo = userInfo;
    }
    this.setData({ userInfo: userInfo || {} });
  },

  initDate() {
    const now = new Date();
    const year = now.getFullYear();
    const month = now.getMonth() + 1;
    const date = now.getDate();
    const hour = now.getHours();

    let greeting = '您好';
    if (hour >= 6 && hour < 12) greeting = '早上好';
    else if (hour >= 12 && hour < 14) greeting = '中午好';
    else if (hour >= 14 && hour < 18) greeting = '下午好';
    else greeting = '晚上好';

    const { displayMonth } = this.getMonthRange(this.data.currentMonthOffset);
    this.setData({
      greeting,
      currentDate: `${year}-${String(month).padStart(2, '0')}-${String(date).padStart(2, '0')}`,
      displayMonth
    });
  },

  onSwitchMonth(e) {
    const offset = parseInt(e.currentTarget.dataset.offset);
    if (offset === this.data.currentMonthOffset) return;
    this.setData({ currentMonthOffset: offset });
    this.loadStats();
  },

  async loadStores() {
    try {
      const res = await cloud.callFunctionQuiet({
        name: 'store/getStoreList',
        data: { pageSize: 100, status: 'ENABLED' }
      });
      if (res.code === 0 && res.data) {
        const stores = [{ _id: '', name: '全部' }, ...(res.data.list || [])];
        this.setData({ storeOptions: stores });
      }
    } catch (err) {
      console.error('Load stores error:', err);
    }
  },

  onStoreChange(e) {
    const index = e.detail.value;
    const store = this.data.storeOptions[index];
    this.setData({
      storePickerIndex: index,
      selectedStoreId: store._id || '',
      selectedStoreName: store.name
    });
    this.loadStats();
    this.loadPendingOrders();
  },

  getMonthRange(monthOffset) {
    const now = new Date();
    let year = now.getFullYear();
    let month = now.getMonth() + 1 - monthOffset;
    if (month <= 0) { year -= 1; month += 12; }
    const startDate = `${year}-${String(month).padStart(2, '0')}-01`;
    const lastDay = new Date(year, month, 0).getDate();
    const endDate = `${year}-${String(month).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;
    const displayMonth = `${year}年${month}月`;
    return { startDate, endDate, displayMonth };
  },

  async loadStats() {
    try {
      const { startDate, endDate, displayMonth } = this.getMonthRange(this.data.currentMonthOffset);
      let allOrders = [];
      let page = 1;
      let hasMore = true;

      while (hasMore) {
        const res = await cloud.callFunctionQuiet({
          name: 'purchasing/getAllPurchaseOrders',
          data: {
            page,
            pageSize: 100,
            startDate,
            endDate,
            storeId: this.data.selectedStoreId || undefined
          }
        });

        if (res.code === 0 && res.data) {
          const list = res.data.list || [];
          allOrders = allOrders.concat(list);
          hasMore = list.length >= 100;
          page++;
        } else {
          hasMore = false;
        }
      }

      let pendingAuditCount = 0;  // 待审核
      let approvedCount = 0;      // 待采购
      let purchasingCount = 0;     // 采购中
      let pendingDeliveryCount = 0; // 待到货
      let deliveredCount = 0;      // 已到货

      let totalAmount = 0;

      allOrders.forEach(order => {
        // 剔除驳回金额，只统计有效采购金额
        if (order.status !== 'REJECTED') {
          totalAmount += parseFloat(order.report_amount || 0);
        }
        switch (order.status) {
          case 'PENDING_AUDIT': pendingAuditCount++; break;
          case 'APPROVED': approvedCount++; break;
          case 'PURCHASING': purchasingCount++; break;
          case 'PENDING_DELIVERY': pendingDeliveryCount++; break;
          case 'DELIVERED': deliveredCount++; break;
        }
      });

      // 待采购数量 = APPROVED(待采购) + PURCHASING(采购中)，与下方列表一致
      const totalPendingCount = approvedCount + purchasingCount;

      this.setData({
        displayMonth,
        stats: {
          totalAmount: totalAmount.toFixed(2),
          totalCount: allOrders.length,
          pendingCount: pendingAuditCount,   // 待审核
          approvedCount,
          purchasingCount,
          pendingDeliveryCount,
          deliveredCount,
          pendingTotalCount: totalPendingCount  // 待采购+采购中（与下方列表一致）
        }
      });
    } catch (err) {
      console.error('Load stats error:', err);
    }
  },

  async loadPendingOrders() {
    this.setData({ loading: true });
    try {
      // 获取待采购和采购中的订单
      const res = await cloud.callFunctionQuiet({
        name: 'purchasing/getAllPurchaseOrders',
        data: {
          page: 1,
          pageSize: 50,
          storeId: this.data.selectedStoreId || undefined
        }
      });

      if (res.code === 0 && res.data) {
        // 过滤出 APPROVED(待采购) 和 PURCHASING(采购中) 状态
        const list = (res.data.list || [])
          .filter(order => order.status === 'APPROVED' || order.status === 'PURCHASING')
          .map(order => this.formatOrder(order));
        this.setData({ pendingList: list, loading: false });
      } else {
        this.setData({ loading: false });
      }
    } catch (err) {
      console.error('Load pending orders error:', err);
      this.setData({ loading: false });
    }
  },

  formatOrder(order) {
    if (order.created_at) {
      const d = new Date(order.created_at);
      order.created_at = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
    }
    if (typeof order.report_amount === 'number') {
      order.report_amount = order.report_amount.toFixed(2);
    }
    return order;
  },

  onOrderTap(e) {
    const id = e.currentTarget.dataset.id;
    wx.navigateTo({ url: `/pages/purchaser/order-detail/index?id=${id}` });
  },

  /**
   * 开始采购/继续采购：APPROVED → PURCHASING
   */
  async onStartPurchase(e) {
    const id = e.currentTarget.dataset.id;
    const status = e.currentTarget.dataset.status;

    // 如果已经是 PURCHASING 状态，直接跳转
    if (status === 'PURCHASING') {
      wx.navigateTo({ url: `/pages/purchaser/purchase-execute/index?id=${id}` });
      return;
    }

    wx.showModal({
      title: '确认开始采购',
      content: '确认开始采购此订单？',
      success: async (res) => {
        if (res.confirm) {
          try {
            wx.showLoading({ title: '处理中...' });
            const result = await cloud.callFunctionQuiet({
              name: 'purchasing/executePurchase',
              data: { orderId: id, action: 'start' }
            });
            wx.hideLoading();
            if (result.code === 0) {
              wx.showToast({ title: '已开始采购', icon: 'success' });
              // 跳转到采购执行页
              wx.navigateTo({ url: `/pages/purchaser/purchase-execute/index?id=${id}` });
              // 刷新列表
              this.loadStats();
              this.loadPendingOrders();
            } else {
              wx.showToast({ title: result.message || '操作失败', icon: 'none' });
            }
          } catch (err) {
            wx.hideLoading();
            wx.showToast({ title: '操作失败', icon: 'none' });
          }
        }
      }
    });
  },

  goToOrders() {
    wx.navigateTo({ url: '/pages/purchaser/orders/index' });
  },

  goToProductList() {
    wx.navigateTo({ url: '/pages/purchaser/product-list/index' });
  },

  goToImportProducts() {
    wx.navigateTo({ url: '/pages/purchaser/import-products/index' });
  },

  goToCart() {
    wx.switchTab({ url: '/pages/purchaser/cart/index' });
  }
});
