/**
 * @fileOverview 首页
 * @description 根据角色显示不同内容
 */

const cloud = require('../../libs/cloudcall');

Page({
  data: {
    userInfo: null,
    cartCount: 0,
    pendingCount: 0,
    pendingAudit: 0,
    pendingPurchase: 0,
    showGlobalStats: false,
    stats: {
      reportAmount: '¥0',
      actualAmount: '¥0',
      pendingAmount: '¥0',
      myReportAmount: '¥0',
      myPending: 0,
      storePending: 0
    }
  },

  onLoad() {
    // 获取用户信息
    const app = getApp();
    this.setData({ userInfo: app.globalData.userInfo });

    // 判断角色
    const role = app.globalData.userInfo?.role;
    this.setData({
      showGlobalStats: ['BOSS', 'PURCHASER', 'AUDITOR', 'SUPER_ADMIN'].includes(role)
    });
  },

  onShow() {
    // 更新tabBar购物车数量
    const cart = wx.getStorageSync('cart') || [];
    this.setData({ cartCount: cart.length });

    // 加载首页数据
    this.loadHomeData();
  },

  /**
   * 加载首页数据
   */
  async loadHomeData() {
    const app = getApp();
    const role = app.globalData.userInfo?.role;

    try {
      // 获取待审核数量
      if (role === 'AUDITOR' || role === 'SUPER_ADMIN') {
        const auditRes = await cloud.callFunctionQuiet({
          name: 'audit/getPendingAuditOrders',
          data: { pageSize: 1 }
        });
        if (auditRes.code === 0) {
          this.setData({ pendingAudit: auditRes.data.total });
        }
      }

      // 获取待采购数量
      if (role === 'PURCHASER' || role === 'SUPER_ADMIN') {
        const purchaseRes = await cloud.callFunctionQuiet({
          name: 'purchasing/getAllPurchaseOrders',
          data: { status: 'APPROVED', pageSize: 1 }
        });
        if (purchaseRes.code === 0) {
          this.setData({ pendingPurchase: purchaseRes.data.total });
        }
      }

      // 计算待处理总数
      this.setData({
        pendingCount: this.data.pendingAudit + this.data.pendingPurchase
      });

      // 获取统计概览
      if (this.data.showGlobalStats) {
        const reportRes = await cloud.callFunctionQuiet({
          name: 'report/getBossDashboard'
        });
        if (reportRes.code === 0 && reportRes.data) {
          const d = reportRes.data;
          this.setData({
            stats: {
              reportAmount: `¥${d.month.report_amount.toFixed(2)}`,
              actualAmount: `¥${d.month.actual_amount.toFixed(2)}`,
              pendingAmount: `¥${d.month.pending_amount.toFixed(2)}`
            }
          });
        }
      }
    } catch (err) {
      console.error('Load home data error:', err);
    }
  },

  /**
   * 快捷入口点击
   */
  onQuickEntry(e) {
    const type = e.currentTarget.dataset.type;

    switch (type) {
      case 'product':
        wx.switchTab({ url: '/pages/product/product-list' });
        break;
      case 'cart':
        wx.navigateTo({ url: '/pages/purchase/cart' });
        break;
      case 'orders':
        wx.switchTab({ url: '/pages/purchase/my-orders' });
        break;
    }
  },

  /**
   * 待处理事项点击
   */
  onPendingItem(e) {
    const type = e.currentTarget.dataset.type;

    if (type === 'audit') {
      wx.navigateTo({ url: '/pages/audit/pending-list' });
    } else if (type === 'purchase') {
      wx.navigateTo({ url: '/pages/purchasing/all-orders' });
    }
  }
});
