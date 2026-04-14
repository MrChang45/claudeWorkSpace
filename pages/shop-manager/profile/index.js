/**
 * @fileOverview 店长个人中心
 * @description 用户信息、门店概览、待办事项、快捷入口、功能菜单
 */

const cloud = require('../../../libs/cloudcall');

Page({
  data: {
    userInfo: null,
    stats: {
      month: '',
      monthAmount: '0.00',
      monthCount: 0,
      monthPending: 0,
      monthApproved: 0,
      monthRejected: 0
    },
    todoItems: [],
    cartCount: 0,
    draftCount: 0
  },

  onLoad() {
    this.initUserInfo();
  },

  onShow() {
    this.initUserInfo();
    this.loadStats();
    this.updateCartAndDraft();
  },

  /**
   * 初始化用户信息（兼容 globalData 未就绪的情况）
   */
  initUserInfo() {
    const app = getApp();
    let userInfo = app.globalData.userInfo;
    if (!userInfo) {
      userInfo = wx.getStorageSync('userInfo');
      if (userInfo) {
        app.globalData.userInfo = userInfo;
      }
    }
    this.setData({ userInfo: userInfo || {} });
  },

  /**
   * 更新购物车和草稿数量
   */
  updateCartAndDraft() {
    const cart = wx.getStorageSync('cart') || [];
    const drafts = wx.getStorageSync('draftOrders') || [];
    this.setData({
      cartCount: cart.reduce((sum, item) => sum + (item.quantity || 0), 0),
      draftCount: drafts.length
    });
  },

  /**
   * 加载本月门店统计 + 待办
   */
  async loadStats() {
    try {
      const now = new Date();
      const year = now.getFullYear();
      const month = now.getMonth() + 1;
      const startDate = `${year}-${String(month).padStart(2, '0')}-01`;
      const lastDay = new Date(year, month, 0).getDate();
      const endDate = `${year}-${String(month).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;

      const res = await cloud.callFunctionQuiet({
        name: 'purchase/getMyPurchaseOrders',
        data: { pageSize: 500, startDate, endDate }
      });

      if (res.code === 0) {
        const orders = res.data.list || [];

        // 获取已查看的驳回订单ID列表
        const viewedRejectedOrders = wx.getStorageSync('viewedRejectedOrders') || [];

        let monthAmount = 0;
        let monthCount = orders.length;
        let monthPending = 0;
        let monthApproved = 0;
        let monthRejected = 0;

        orders.forEach(order => {
          if (order.status !== 'REJECTED') {
            monthAmount += parseFloat(order.report_amount || 0);
          }
          switch (order.status) {
            case 'PENDING_AUDIT': monthPending++; break;
            case 'APPROVED': monthApproved++; break;
            case 'REJECTED':
              // 过滤已查看的驳回订单
              if (!viewedRejectedOrders.includes(order._id)) {
                monthRejected++;
              }
              break;
          }
        });

        // 构建待办事项
        const todoItems = [];
        if (monthRejected > 0) {
          todoItems.push({
            id: 'rejected',
            type: 'danger',
            text: `${monthRejected}条提报被驳回`,
            hint: '请查看原因后重新提报',
            action: 'goToRejectedOrders'
          });
        }
        if (monthPending > 0) {
          todoItems.push({
            id: 'pending',
            type: 'warning',
            text: `${monthPending}条提报待审核`,
            hint: '等待审核中，请耐心等候',
            action: 'goToPendingOrders'
          });
        }

        const drafts = wx.getStorageSync('draftOrders') || [];
        if (drafts.length > 0) {
          todoItems.push({
            id: 'draft',
            type: 'info',
            text: `${drafts.length}份草稿未提交`,
            hint: '继续编辑或直接提交',
            action: 'goToCart'
          });
        }

        this.setData({
          stats: {
            month: `${year}年${month}月`,
            monthAmount: monthAmount.toFixed(2),
            monthCount,
            monthPending,
            monthApproved,
            monthRejected
          },
          todoItems
        });
      }
    } catch (err) {
      console.error('Load stats error:', err);
    }
  },

  /**
   * 跳转门店数据
   */
  goToStoreReport() {
    wx.navigateTo({ url: '/pages/shop-manager/store-report/index' });
  },

  /**
   * 跳转采购清单
   */
  goToCart() {
    wx.navigateTo({ url: '/pages/shop-manager/cart/index' });
  },

  /**
   * 跳转采购商品
   */
  goToProductList() {
    wx.switchTab({ url: '/pages/shop-manager/product-list/index' });
  },

  /**
   * 跳转被驳回的提报
   */
  goToRejectedOrders() {
    const app = getApp();
    app.globalData.myOrdersFilterStatus = 'REJECTED';
    wx.switchTab({ url: '/pages/shop-manager/my-orders/index' });
  },

  /**
   * 跳转待审核的提报
   */
  goToPendingOrders() {
    const app = getApp();
    app.globalData.myOrdersFilterStatus = 'PENDING_AUDIT';
    wx.switchTab({ url: '/pages/shop-manager/my-orders/index' });
  },

  /**
   * 商品录入 - 跳转我的商品页面
   */
  onProductSubmit() {
    wx.navigateTo({ url: '/pages/common/my-products/index' });
  },

  /**
   * 修改密码
   */
  onEditPassword() {
    wx.navigateTo({ url: '/pages/common/edit-password/index' });
  },

  /**
   * 清理缓存
   */
  onClearCache() {
    wx.showModal({
      title: '清理缓存',
      content: '将清理本地商品图片缓存，不影响订单数据',
      success: (res) => {
        if (res.confirm) {
          const imageCache = require('../../../utils/imageCache');
          imageCache.clearAllCache();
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
      confirmColor: '#EF4444',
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
