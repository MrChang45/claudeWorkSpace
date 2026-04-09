/**
 * @fileOverview 首页
 * @description 门店首页：采购提报、快捷操作、统计概览
 */

const cloud = require('../../../libs/cloudcall');

Page({
  data: {
    currentDate: '',
    userInfo: {},
    stats: {
      monthAmount: 0,
      pendingCount: 0,
      approvedCount: 0
    }
  },

  onLoad() {
    const app = getApp();
    const userInfo = app.globalData.userInfo || {};
    this.setData({ userInfo });

    // 根据角色重定向到对应首页
    if (userInfo.role === 'SHOP_ASSISTANT') {
      wx.reLaunch({ url: '/pages/shop-assistant/index' });
      return;
    }
    if (userInfo.role === 'AUDITOR') {
      wx.reLaunch({ url: '/pages/auditor/index' });
      return;
    }
    if (userInfo.role === 'SUPER_ADMIN') {
      wx.reLaunch({ url: '/pages/super-admin/user-management/index' });
      return;
    }
    if (userInfo.role === 'SHOP_MANAGER') {
      wx.reLaunch({ url: '/pages/shop-manager/shop-home' });
      return;
    }
    if (userInfo.role === 'BOSS') {
      wx.reLaunch({ url: '/pages/boss/boss-home' });
      return;
    }
    if (userInfo.role === 'PURCHASER') {
      wx.reLaunch({ url: '/pages/purchaser/orders/index' });
      return;
    }

    this.initDate();
    this.loadStats();
  },

  onShow() {
    const app = getApp();
    this.setData({ userInfo: app.globalData.userInfo || {} });
    this.loadStats();
  },

  /**
   * 初始化日期
   */
  initDate() {
    const now = new Date();
    const dateStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    this.setData({ currentDate: dateStr });
  },

  /**
   * 加载本月统计
   */
  async loadStats() {
    try {
      const now = new Date();
      const year = now.getFullYear();
      const month = now.getMonth() + 1;
      const startDate = `${year}-${String(month).padStart(2, '0')}-01`;
      const lastDay = new Date(year, month, 0).getDate();
      const endDate = `${year}-${String(month).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;

      const app = getApp();
      const userInfo = app.globalData.userInfo;

      if (!userInfo || !userInfo.id) return;

      const res = await cloud.callFunctionQuiet({
        name: 'purchase/getMyPurchaseOrders',
        data: {
          pageSize: 500,
          startDate: startDate,
          endDate: endDate
        }
      });

      if (res.code === 0 && res.data) {
        const orders = res.data.list || [];

        let monthAmount = 0;
        let pendingCount = 0;
        let approvedCount = 0;

        orders.forEach(order => {
          // 提报金额：除了驳回状态外的金额
          if (order.status !== 'REJECTED') {
            monthAmount += parseFloat(order.report_amount || 0);
          }

          if (order.status === 'PENDING_AUDIT') {
            pendingCount++;
          } else if (['APPROVED', 'PURCHASING', 'PENDING_DELIVERY', 'DELIVERED'].includes(order.status)) {
            approvedCount++;
          }
        });

        this.setData({
          stats: {
            monthAmount,
            pendingCount,
            approvedCount
          }
        });
      }
    } catch (err) {
      console.error('Load stats error:', err);
    }
  },

  /**
   * 跳转到商品列表
   */
  goToProductList() {
    wx.switchTab({ url: '/pages/purchaser/product-list/index' });
  },

  /**
   * 跳转到我的提报
   */
  goToMyOrders() {
    wx.switchTab({ url: '/pages/shop-assistant/my-orders/index' });
  },

  /**
   * 跳转到修改密码
   */
  goToEditPassword() {
    wx.navigateTo({ url: '/pages/common/edit-password/index' });
  }
});
