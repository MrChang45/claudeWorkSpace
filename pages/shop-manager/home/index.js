/**
 * @fileOverview 店长首页
 * @description 门店店长工作台
 */

const cloud = require('../../../libs/cloudcall');

Page({
  data: {
    storeName: '门店',
    currentDate: '',
    currentMonth: '',
    today: {
      new_orders: 0,
      pending_audit: 0,
      approved: 0,
      amount: '0.00'
    },
    month: {
      report_amount: '0.00',
      actual_amount: '0.00',
      diff_rate: '0%',
      diffClass: ''
    },
    status: {
      pending_audit: 0,
      approved: 0,
      rejected: 0,
      purchased: 0,
      delivered: 0
    },
    pendingOrders: [],
    loading: true
  },

  onLoad() {
    const app = getApp();
    const userInfo = app.globalData.userInfo;
    if (userInfo && userInfo.storeName) {
      this.setData({ storeName: userInfo.storeName });
    }
    this.initDate();
    this.loadData();
  },

  onShow() {
    this.loadData();
  },

  /**
   * 初始化日期
   */
  initDate() {
    const now = new Date();
    const dateStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    const monthStr = `${now.getFullYear()}年${now.getMonth() + 1}月`;
    this.setData({
      currentDate: dateStr,
      currentMonth: monthStr
    });
  },

  /**
   * 加载数据
   */
  async loadData() {
    this.setData({ loading: true });

    try {
      const res = await cloud.callFunctionQuiet({
        name: 'report/getStorePurchaseStats',
        data: {}
      });

      if (res.code === 0 && res.data) {
        const { summary } = res.data;

        // 计算差异率
        const reportAmt = summary.report_amount || 0;
        const actualAmt = summary.actual_amount || 0;
        const diff = actualAmt - reportAmt;
        const diffRate = summary.difference_rate || 0;

        this.setData({
          status: {
            pending_audit: summary.pending_audit || 0,
            approved: summary.approved || 0,
            rejected: summary.rejected || 0,
            purchased: summary.purchased || 0,
            delivered: summary.delivered || 0
          },
          month: {
            report_amount: (reportAmt).toFixed(2),
            actual_amount: (actualAmt).toFixed(2),
            diff_rate: `${diffRate >= 0 ? '+' : ''}${diffRate}%`,
            diffClass: diff >= 0 ? 'success' : 'danger'
          }
        });
      }

      // 加载今日待审核订单
      await this.loadTodayPending();

    } catch (err) {
      console.error('Load shop home error:', err);
    } finally {
      this.setData({ loading: false });
    }
  },

  /**
   * 加载今日待审核订单
   */
  async loadTodayPending() {
    const today = new Date();
    const dateStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;

    try {
      const res = await cloud.callFunctionQuiet({
        name: 'purchase/getMyPurchaseOrders',
        data: { pageSize: 5, startDate: dateStr, status: 'PENDING_AUDIT' }
      });

      if (res.code === 0 && res.data) {
        const orders = (res.data.list || []).map(order => ({
          ...order,
          report_amount: (order.report_amount || 0).toFixed(2),
          created_at: this.formatTime(order.created_at)
        }));

        // 计算今日金额
        let todayAmount = 0;
        orders.forEach(o => todayAmount += parseFloat(o.report_amount));

        this.setData({
          pendingOrders: orders,
          today: {
            new_orders: res.data.total || 0,
            pending_audit: orders.filter(o => o.status === 'PENDING_AUDIT').length,
            approved: orders.filter(o => ['APPROVED', 'PURCHASING', 'PENDING_DELIVERY', 'DELIVERED'].includes(o.status)).length,
            amount: todayAmount.toFixed(2)
          }
        });
      }
    } catch (err) {
      console.error('Load pending error:', err);
    }
  },

  /**
   * 格式化时间
   */
  formatTime(date) {
    if (!date) return '';
    const d = new Date(date);
    const hour = String(d.getHours()).padStart(2, '0');
    const minute = String(d.getMinutes()).padStart(2, '0');
    return `${hour}:${minute}`;
  },

  /**
   * 点击订单
   */
  onOrderTap(e) {
    wx.navigateTo({
      url: `/pages/shop-manager/order-detail/index?id=${e.currentTarget.dataset.id}`
    });
  },

  /**
   * 跳转数据报表
   */
  goToReport() {
    wx.reLaunch({ url: '/pages/shop-manager/report/index' });
  },

  /**
   * 跳转商品页
   */
  goToProduct() {
    wx.switchTab({ url: '/pages/shop-manager/product-list/index' });
  }
});
