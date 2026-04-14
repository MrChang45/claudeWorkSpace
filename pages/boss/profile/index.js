/**
 * @fileOverview 老板我的页面
 * @description 紫色主题，老板专属审批统计
 */

const cloud = require('../../../libs/cloudcall');

Page({
  data: {
    userInfo: null,
    stats: {
      todayApproved: 0,
      todayRejected: 0,
      monthApproved: 0,
      monthRejected: 0,
      monthApprovedAmount: '0.00',
      monthRejectedAmount: '0.00'
    }
  },

  onLoad() {
    const app = getApp();
    this.setData({ userInfo: app.globalData.userInfo });
  },

  onShow() {
    const app = getApp();
    this.setData({ userInfo: app.globalData.userInfo });
    this.loadStats();
  },

  /**
   * 加载审批统计
   */
  async loadStats() {
    try {
      const now = new Date();
      const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
      const monthStart = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;

      const res = await cloud.callFunctionQuiet({
        name: 'audit/getAuditHistory',
        data: { limit: 200 }
      });

      if (res.code === 0 && res.data) {
        const logs = res.data || [];

        // 今日统计
        const todayLogs = logs.filter(l => {
          const d = new Date(l.created_at);
          const ds = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
          return ds === todayStr;
        });

        // 本月统计
        const monthLogs = logs.filter(l => {
          const d = new Date(l.created_at);
          const ds = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
          return ds >= monthStart;
        });

        const todayApproved = todayLogs.filter(l => l.action === 'APPROVE').length;
        const todayRejected = todayLogs.filter(l => l.action === 'REJECT').length;
        const monthApproved = monthLogs.filter(l => l.action === 'APPROVE').length;
        const monthRejected = monthLogs.filter(l => l.action === 'REJECT').length;

        this.setData({
          stats: {
            todayApproved,
            todayRejected,
            monthApproved,
            monthRejected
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
        wx.navigateTo({ url: '/pages/boss/dashboard/index' });
        break;
      case 'storeReport':
        wx.navigateTo({ url: '/pages/boss/report/index' });
        break;
      case 'editPassword':
        wx.navigateTo({ url: '/pages/common/edit-password/index' });
        break;
      case 'about':
        this.showAbout();
        break;
    }
  },

  showAbout() {
    wx.showModal({
      title: '关于我们',
      content: '门店采购管理小程序 v1.0.0\n\n专为门店采购流程管理设计\n支持采购提报、审核、采购执行全流程',
      showCancel: false,
      confirmText: '知道了'
    });
  },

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
