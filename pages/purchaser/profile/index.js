/**
 * @fileOverview 采购岗 - 个人中心
 * @description 采购岗专属个人中心页面
 */

const cloud = require('../../../libs/cloudcall');

Page({
  data: {
    userInfo: null,
    stats: null,
    selectedMonth: 0  // 0=本月, 1=上月
  },

  onLoad() {
    const app = getApp();
    this.setData({ userInfo: app.globalData.userInfo });
    this.loadStats();
  },

  onShow() {
    const app = getApp();
    this.setData({ userInfo: app.globalData.userInfo });
    this.loadStats();
  },

  /**
   * 切换月份
   */
  onSwitchMonth(e) {
    const month = parseInt(e.currentTarget.dataset.month);
    this.setData({ selectedMonth: month });
    this.loadStats();
  },

  /**
   * 计算指定月份的日期范围
   */
  getMonthRange(monthOffset) {
    const now = new Date();
    const year = now.getFullYear();
    const month = now.getMonth() + 1 - monthOffset;

    let targetYear = year;
    let targetMonth = month;
    if (month <= 0) {
      targetYear = year - 1;
      targetMonth = 12 + month;
    }

    const startDate = `${targetYear}-${String(targetMonth).padStart(2, '0')}-01`;
    const lastDay = new Date(targetYear, targetMonth, 0).getDate();
    const endDate = `${targetYear}-${String(targetMonth).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;
    const monthStr = `${targetYear}年${String(targetMonth).padStart(2, '0')}月`;

    return { startDate, endDate, monthStr };
  },

  /**
   * 加载采购岗统计数据
   */
  async loadStats() {
    try {
      const { startDate, endDate, monthStr } = this.getMonthRange(this.data.selectedMonth);

      const res = await cloud.callFunctionQuiet({
        name: 'purchasing/getAllPurchaseOrders',
        data: {
          page: 1,
          pageSize: 500,
          startDate,
          endDate
        }
      });

      if (res.code === 0) {
        const orders = res.data.list || [];

        let pendingAmount = 0;     // 待采购金额（APPROVED状态）
        let deliveredAmount = 0;  // 已到货金额（DELIVERED状态）

        orders.forEach(order => {
          const status = order.status;
          const amount = parseFloat(order.report_amount || 0);

          if (status === 'APPROVED') {
            pendingAmount += amount;
          } else if (status === 'DELIVERED') {
            deliveredAmount += amount;
          }
        });

        this.setData({
          stats: {
            monthStr,
            pendingAmount: pendingAmount.toFixed(2),
            deliveredAmount: deliveredAmount.toFixed(2),
            totalOrders: orders.length
          }
        });
      }
    } catch (err) {
      console.error('Load purchaser stats error:', err);
    }
  },

  /**
   * 菜单点击处理
   */
  onMenuTap(e) {
    const type = e.currentTarget.dataset.type;

    switch (type) {
      case 'editPassword':
        wx.navigateTo({ url: '/pages/common/edit-password/index' });
        break;
      case 'importProducts':
        wx.navigateTo({ url: '/pages/purchaser/product-edit/index' });
        break;
      case 'productManagement':
        wx.navigateTo({ url: '/pages/purchaser/product-list/index' });
        break;
      case 'productReview':
        wx.navigateTo({ url: '/pages/purchaser/product-review/index' });
        break;
      case 'financialReport':
        wx.navigateTo({ url: '/pages/purchaser/financial-report/index' });
        break;
      case 'clearCache':
        this.onClearCache();
        break;
    }
  },

  /**
   * 清理缓存
   */
  onClearCache() {
    wx.showModal({
      title: '清理缓存',
      content: '确定要清理本地缓存数据吗？',
      success: (res) => {
        if (res.confirm) {
          wx.removeStorageSync('products');
          wx.removeStorageSync('productImageMap');
          wx.showToast({ title: '缓存已清理', icon: 'success' });
        }
      }
    });
  },

  /**
   * 退出登录
   */
  onLogout() {
    wx.showModal({
      title: '退出登录',
      content: '确定要退出当前账号吗？',
      confirmText: '确定退出',
      cancelText: '取消',
      success: (res) => {
        if (res.confirm) {
          getApp().logout();
        }
      }
    });
  }
});
