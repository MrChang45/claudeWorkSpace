/**
 * @fileOverview 老板我的页面
 * @description 老板角色个人信息页
 */

const cloud = require('../../../libs/cloudcall');

Page({
  data: {
    userInfo: null,
    stats: null
  },

  onLoad() {
    const app = getApp();
    this.setData({ userInfo: app.globalData.userInfo });
    this.loadStats();
  },

  onShow() {
    // 更新用户信息
    const app = getApp();
    this.setData({ userInfo: app.globalData.userInfo });
  },

  /**
   * 加载今日统计
   */
  async loadStats() {
    try {
      const today = new Date();
      const dateStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;

      // 获取今日提报
      const res = await cloud.callFunctionQuiet({
        name: 'purchase/getMyPurchaseOrders',
        data: { pageSize: 100, startDate: dateStr }
      });

      if (res.code === 0) {
        const orders = res.data.list || [];
        const todayCount = orders.length;
        const todayPending = orders.filter(o => o.status === 'PENDING_AUDIT').length;
        const todayApproved = orders.filter(o => ['APPROVED', 'PURCHASING', 'PENDING_DELIVERY', 'DELIVERED'].includes(o.status)).length;

        let todayAmount = 0;
        orders.forEach(o => {
          todayAmount += parseFloat(o.report_amount || 0);
        });

        this.setData({
          stats: {
            date: dateStr,
            todayCount: todayCount,
            todayPending: todayPending,
            todayApproved: todayApproved,
            todayAmount: todayAmount.toFixed(2)
          }
        });
      }
    } catch (err) {
      console.error('Load stats error:', err);
    }
  },

  /**
   * 菜单点击处理
   */
  onMenuTap(e) {
    const type = e.currentTarget.dataset.type;

    switch (type) {
      case 'bossDashboard':
        this.goToBossDashboard();
        break;
      case 'storeReport':
        this.goToStoreReport();
        break;
      case 'editPassword':
        this.goToEditPassword();
        break;
      case 'about':
        this.showAbout();
        break;
    }
  },

  /**
   * 跳转数据大盘
   */
  goToBossDashboard() {
    wx.reLaunch({ url: '/pages/boss/boss-home' });
  },

  /**
   * 跳转门店报表
   */
  goToStoreReport() {
    wx.reLaunch({ url: '/pages/boss/boss-report' });
  },

  /**
   * 跳转修改密码
   */
  goToEditPassword() {
    wx.navigateTo({ url: '/pages/common/edit-password/index' });
  },

  /**
   * 显示关于信息
   */
  showAbout() {
    wx.showModal({
      title: '关于我们',
      content: '门店采购管理小程序 v1.0.0\n\n专为门店采购流程管理设计\n支持采购提报、审核、采购执行全流程',
      showCancel: false,
      confirmText: '知道了'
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
          const app = getApp();
          app.logout();
        }
      }
    });
  }
});
