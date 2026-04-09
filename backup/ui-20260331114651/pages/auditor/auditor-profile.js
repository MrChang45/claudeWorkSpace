/**
 * @fileOverview 审核岗我的页面
 * @description 审核岗个人信息
 */

const cloud = require('../../libs/cloudcall');

Page({
  data: {
    userInfo: null,
    todayStats: null
  },

  onLoad() {
    const app = getApp();
    this.setData({ userInfo: app.globalData.userInfo });
    this.loadTodayStats();
  },

  onShow() {
    const app = getApp();
    this.setData({ userInfo: app.globalData.userInfo });
  },

  /**
   * 加载今日审核统计
   */
  async loadTodayStats() {
    try {
      const res = await cloud.callFunctionQuiet({
        name: 'audit/getAuditHistory',
        data: {}
      });

      if (res.code === 0 && res.data) {
        const today = new Date();
        const todayItems = (res.data || []).filter(log => {
          if (!log.created_at) return false;
          const logDate = new Date(log.created_at);
          return logDate.toDateString() === today.toDateString();
        });

        this.setData({
          todayStats: {
            total: todayItems.length,
            approved: todayItems.filter(i => i.action === 'APPROVE').length,
            rejected: todayItems.filter(i => i.action === 'REJECT').length
          }
        });
      }
    } catch (err) {
      console.error('Load today stats error:', err);
    }
  },

  /**
   * 菜单点击
   */
  onMenuTap(e) {
    const type = e.currentTarget.dataset.type;

    switch (type) {
      case 'pendingList':
        wx.switchTab({ url: '/pages/auditor/auditor-home' });
        break;
      case 'auditHistory':
        wx.navigateTo({ url: '/pages/auditor/auditor-history' });
        break;
      case 'editPassword':
        wx.navigateTo({ url: '/pages/common/edit-password' });
        break;
      case 'about':
        this.showAbout();
        break;
    }
  },

  /**
   * 显示关于
   */
  showAbout() {
    wx.showModal({
      title: '关于我们',
      content: '门店采购管理小程序 v1.0.0\n\n专为门店采购流程管理设计',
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
