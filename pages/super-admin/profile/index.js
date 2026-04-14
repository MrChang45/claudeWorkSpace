/**
 * @fileOverview 我的页面 - 个人中心
 * @description 展示用户信息、统计概览、功能菜单和设置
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
    // 更新用户信息
    const app = getApp();
    this.setData({ userInfo: app.globalData.userInfo });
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

    // 处理跨年
    let targetYear = year;
    let targetMonth = month;
    if (month <= 0) {
      targetYear = year - 1;
      targetMonth = 12 + month;
    }

    const startDate = `${targetYear}-${String(targetMonth).padStart(2, '0')}-01`;

    // 计算月末日期
    const lastDay = new Date(targetYear, targetMonth, 0).getDate();
    const endDate = `${targetYear}-${String(targetMonth).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;

    const monthStr = `${targetYear}年${String(targetMonth).padStart(2, '0')}月`;

    return { startDate, endDate, monthStr };
  },

  /**
   * 加载统计数据
   */
  async loadStats() {
    const app = getApp();
    const userInfo = app.globalData.userInfo;

    // 店员角色使用新的统计逻辑
    if (userInfo && userInfo.role === 'SHOP_ASSISTANT') {
      await this.loadShopAssistantStats();
    } else {
      await this.loadGeneralStats();
    }
  },

  /**
   * 加载店员角色统计
   */
  async loadShopAssistantStats() {
    try {
      const { startDate, endDate, monthStr } = this.getMonthRange(this.data.selectedMonth);

      const res = await cloud.callFunctionQuiet({
        name: 'purchase/getMyPurchaseOrders',
        data: {
          pageSize: 500,
          startDate: startDate,
          endDate: endDate
        }
      });

      if (res.code === 0) {
        const orders = res.data.list || [];

        // 统计各状态数量
        const statusCount = {
          PENDING_AUDIT: 0,
          APPROVED: 0,
          PURCHASING: 0,
          PENDING_DELIVERY: 0,
          DELIVERED: 0
        };

        let reportAmount = 0;  // 提报金额
        let actualAmount = 0;   // 实际执行金额

        orders.forEach(order => {
          const status = order.status;
          if (statusCount.hasOwnProperty(status)) {
            statusCount[status]++;
          }

          // 提报金额：已提交审核的订单（排除已驳回）
          if (['PENDING_AUDIT', 'APPROVED', 'PURCHASING', 'PENDING_DELIVERY', 'DELIVERED'].includes(status)) {
            reportAmount += parseFloat(order.report_amount || 0);
          }

          // 实际执行金额：已到货且有实际金额的订单
          if (status === 'DELIVERED' && order.actual_amount > 0) {
            actualAmount += parseFloat(order.actual_amount);
          }
        });

        this.setData({
          stats: {
            monthStr,
            reportAmount,
            actualAmount,
            PENDING_AUDIT: statusCount.PENDING_AUDIT,
            APPROVED: statusCount.APPROVED,
            PURCHASING: statusCount.PURCHASING,
            PENDING_DELIVERY: statusCount.PENDING_DELIVERY,
            DELIVERED: statusCount.DELIVERED
          }
        });
      }
    } catch (err) {
      console.error('Load shop assistant stats error:', err);
    }
  },

  /**
   * 加载通用统计（非店员角色）
   */
  async loadGeneralStats() {
    try {
      const today = new Date();
      const year = today.getFullYear();
      const month = today.getMonth() + 1;
      const monthStr = `${String(month).padStart(2, '0')}`;
      const dateStr = `${year}-${monthStr}`;

      const res = await cloud.callFunctionQuiet({
        name: 'purchase/getMyPurchaseOrders',
        data: { pageSize: 100, startDate: dateStr }
      });

      if (res.code === 0) {
        const orders = res.data.list || [];
        const monthCount = orders.length;
        const monthPending = orders.filter(o => o.status === 'PENDING_AUDIT').length;
        const monthApproved = orders.filter(o => ['APPROVED', 'PURCHASING', 'PENDING_DELIVERY', 'DELIVERED'].includes(o.status)).length;

        let monthAmount = 0;
        orders.forEach(o => {
          if (['PENDING_AUDIT', 'APPROVED', 'PURCHASING', 'PENDING_DELIVERY', 'DELIVERED'].includes(o.status)) {
            monthAmount += parseFloat(o.report_amount || 0);
          }
        });

        this.setData({
          stats: {
            month: `${year}年${monthStr}月`,
            monthCount: monthCount,
            monthPending: monthPending,
            monthApproved: monthApproved,
            monthAmount: monthAmount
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
      url: '/pages/super-admin/user-create/index'
    });
  },

  /**
   * 跳转编辑账户页面
   */
  goToEditAccount() {
    wx.navigateTo({
      url: '/pages/super-admin/user-management/index'
    });
  },

  /**
   * 跳转审核账户页面
   */
  goToAuditAccount() {
    wx.navigateTo({
      url: '/pages/super-admin/user-audit/index'
    });
  },

  /**
   * 跳转商品导入页面
   */
  goToImportProducts() {
    wx.navigateTo({
      url: '/pages/purchaser/import-products/index'
    });
  },

  /**
   * 跳转商品列表页面
   */
  goToProductManagement() {
    wx.navigateTo({
      url: '/pages/purchaser/product-list/index'
    });
  },

  /**
   * 跳转修改密码页面
   */
  goToEditPassword() {
    wx.navigateTo({
      url: '/pages/common/edit-password/index'
    });
  },

  /**
   * 跳转类别管理页面
   */
  goToCategoryManagement() {
    wx.navigateTo({
      url: '/pages/super-admin/category-management/index'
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
