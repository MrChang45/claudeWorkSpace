/**
 * @fileOverview 我的页面 - 个人中心
 * @description 展示用户信息、统计概览、功能菜单和设置
 */

const cloud = require('../../libs/cloudcall');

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
        const todayApproved = orders.filter(o => o.status === 'APPROVED' || o.status === 'PURCHASED' || o.status === 'DELIVERED').length;

        // 计算今日总金额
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
      case 'editPassword':
        this.goToEditPassword();
        break;
      case 'editProfile':
        this.showFeatureComing();
        break;
      case 'about':
        this.showAbout();
        break;
      case 'help':
        this.showFeatureComing();
        break;
      case 'importProducts':
        this.goToImportProducts();
        break;
      case 'productManagement':
        this.goToProductManagement();
        break;
      case 'createAccount':
        this.goToCreateAccount();
        break;
      case 'editAccount':
        this.goToEditAccount();
        break;
      case 'auditAccount':
        this.goToAuditAccount();
        break;
      case 'categoryManagement':
        this.goToCategoryManagement();
        break;
    }
  },

  /**
   * 跳转新增账户页面
   */
  goToCreateAccount() {
    wx.navigateTo({
      url: '/pages/admin/user-create'
    });
  },

  /**
   * 跳转编辑账户页面
   */
  goToEditAccount() {
    wx.navigateTo({
      url: '/pages/admin/user-management'
    });
  },

  /**
   * 跳转审核账户页面
   */
  goToAuditAccount() {
    wx.navigateTo({
      url: '/pages/admin/user-audit'
    });
  },

  /**
   * 跳转商品导入页面
   */
  goToImportProducts() {
    wx.navigateTo({
      url: '/pages/my/import-products'
    });
  },

  /**
   * 跳转商品列表页面
   */
  goToProductManagement() {
    wx.switchTab({
      url: '/pages/product/product-list'
    });
  },

  /**
   * 跳转修改密码页面
   */
  goToEditPassword() {
    wx.navigateTo({
      url: '/pages/common/edit-password'
    });
  },

  /**
   * 跳转类别管理页面
   */
  goToCategoryManagement() {
    wx.navigateTo({
      url: '/pages/admin/category-management'
    });
  },

  /**
   * 显示功能开发中提示
   */
  showFeatureComing() {
    wx.showToast({
      title: '功能开发中',
      icon: 'none',
      duration: 2000
    });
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
