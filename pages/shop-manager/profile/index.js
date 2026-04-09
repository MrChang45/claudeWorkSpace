/**
 * @fileOverview 店长我的页面
 * @description 店长个人信息
 */

Page({
  data: {
    userInfo: null
  },

  onLoad() {
    const app = getApp();
    this.setData({ userInfo: app.globalData.userInfo });
  },

  onShow() {
    const app = getApp();
    this.setData({ userInfo: app.globalData.userInfo });
  },

  /**
   * 菜单点击
   */
  onMenuTap(e) {
    const type = e.currentTarget.dataset.type;

    switch (type) {
      case 'shopData':
        wx.switchTab({ url: '/pages/shop-manager/shop-report/index' });
        break;
      case 'myOrders':
        wx.switchTab({ url: '/pages/shop-manager/my-orders/index' });
        break;
      case 'editPassword':
        wx.navigateTo({ url: '/pages/common/edit-password/index' });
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
