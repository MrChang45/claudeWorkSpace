/**
 * @fileOverview 审核岗我的页面
 * @description 用户信息、本月审核概览、待办事项、快捷入口、功能菜单
 */

const cloud = require('../../../libs/cloudcall');

Page({
  data: {
    userInfo: null,
    stats: {
      month: '',
      pendingCount: 0,
      approvedCount: 0,
      rejectedCount: 0,
      purchasingCount: 0
    },
    todoItems: [],
    pendingCount: 0
  },

  onLoad() {
    this.initUserInfo();
  },

  onShow() {
    this.initUserInfo();
    this.loadStats();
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
   * 加载本月审核统计 + 待办
   */
  async loadStats() {
    try {
      const now = new Date();
      const year = now.getFullYear();
      const month = now.getMonth() + 1;
      const startDate = `${year}-${String(month).padStart(2, '0')}-01`;
      const lastDay = new Date(year, month, 0).getDate();
      const endDate = `${year}-${String(month).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;

      let allOrders = [];
      let page = 1;
      const pageSize = 100;
      let hasMore = true;

      while (hasMore) {
        const res = await cloud.callFunctionQuiet({
          name: 'audit/getAuditOrdersWithStatus',
          data: { status: '', page, pageSize, startDate, endDate }
        });

        if (res.code === 0 && res.data) {
          const list = res.data.list || [];
          allOrders = allOrders.concat(list);
          hasMore = list.length >= pageSize;
          page++;
        } else {
          hasMore = false;
        }
      }

      if (allOrders.length > 0 || page === 2) {
        let pendingCount = 0;
        let approvedCount = 0;
        let rejectedCount = 0;
        let purchasingCount = 0;

        allOrders.forEach(order => {
          switch (order.status) {
            case 'PENDING_AUDIT': pendingCount++; break;
            case 'APPROVED': approvedCount++; break;
            case 'REJECTED': rejectedCount++; break;
            case 'PURCHASING': purchasingCount++; break;
          }
        });

        // 构建待办事项（只显示待审核，去掉驳回订单）
        const todoItems = [];
        if (pendingCount > 0) {
          todoItems.push({
            id: 'pending',
            type: 'warning',
            text: `${pendingCount}条订单待审核`,
            hint: '请尽快处理待审核订单',
            action: 'goToPendingList'
          });
        }

        this.setData({
          stats: {
            month: `${year}年${month}月`,
            pendingCount,
            approvedCount,
            rejectedCount,
            purchasingCount
          },
          todoItems,
          pendingCount
        });
      }
    } catch (err) {
      console.error('Load stats error:', err);
    }
  },

  /**
   * 跳转待审核列表
   */
  goToPendingList() {
    const app = getApp();
    app.globalData.auditListFilterStatus = 'PENDING_AUDIT';
    wx.switchTab({ url: '/pages/auditor/audit-list/index' });
  },

  /**
   * 跳转审核历史（已驳回）
   */
  goToAuditHistory() {
    const app = getApp();
    app.globalData.auditListFilterStatus = 'REJECTED';
    wx.switchTab({ url: '/pages/auditor/audit-list/index' });
  },

  /**
   * 跳转全部订单（审核列表）
   */
  goToAuditList() {
    const app = getApp();
    app.globalData.auditListFilterStatus = '';
    wx.switchTab({ url: '/pages/auditor/audit-list/index' });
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
