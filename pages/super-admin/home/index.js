/**
 * @fileOverview 超管首页（管理仪表盘）
 * @description 系统概览、数据统计、快捷入口
 */

const cloud = require('../../../libs/cloudcall');

Page({
  data: {
    userInfo: null,
    greeting: '',
    currentDate: '',
    // 系统概览
    stats: {
      userCount: 0,
      storeCount: 0,
      todayOrderCount: 0,
      todayAmount: '0.00',
      pendingAuditCount: 0,
      pendingUserCount: 0
    },
    // 最近订单
    recentOrders: [],
    loading: true
  },

  onLoad() {
    this.initUserInfo();
    this.initDate();
  },

  onShow() {
    this.initUserInfo();
    this.loadStats();
    this.loadRecentOrders();
  },

  initUserInfo() {
    const app = getApp();
    let userInfo = app.globalData.userInfo;
    if (!userInfo) {
      userInfo = wx.getStorageSync('userInfo');
      if (userInfo) app.globalData.userInfo = userInfo;
    }
    this.setData({ userInfo: userInfo || {} });
  },

  initDate() {
    const now = new Date();
    const year = now.getFullYear();
    const month = now.getMonth() + 1;
    const date = now.getDate();
    const hour = now.getHours();

    let greeting = '您好';
    if (hour >= 6 && hour < 12) greeting = '早上好';
    else if (hour >= 12 && hour < 14) greeting = '中午好';
    else if (hour >= 14 && hour < 18) greeting = '下午好';
    else greeting = '晚上好';

    this.setData({
      greeting,
      currentDate: `${year}-${String(month).padStart(2, '0')}-${String(date).padStart(2, '0')}`
    });
  },

  /**
   * 加载系统统计
   */
  async loadStats() {
    try {
      // 并行请求：用户数、门店数、今日订单
      const [userRes, storeRes, orderRes] = await Promise.all([
        cloud.callFunctionQuiet({
          name: 'user/getUserList',
          data: { pageSize: 1 }
        }),
        cloud.callFunctionQuiet({
          name: 'store/getStoreList',
          data: { pageSize: 1 }
        }),
        this.loadTodayOrders()
      ]);

      let userCount = 0;
      let pendingUserCount = 0;
      let storeCount = 0;

      if (userRes && userRes.code === 0 && userRes.data) {
        userCount = userRes.data.total || 0;
        // 待审核用户数
        const pendingRes = await cloud.callFunctionQuiet({
          name: 'user/getUserList',
          data: { status: 'PENDING', pageSize: 1 }
        });
        if (pendingRes && pendingRes.code === 0 && pendingRes.data) {
          pendingUserCount = pendingRes.data.total || 0;
        }
      }

      if (storeRes && storeRes.code === 0 && storeRes.data) {
        storeCount = storeRes.data.total || 0;
      }

      const todayOrderCount = orderRes.orderCount || 0;
      const todayAmount = orderRes.totalAmount || '0.00';
      const pendingAuditCount = orderRes.pendingAuditCount || 0;

      this.setData({
        stats: {
          userCount,
          storeCount,
          todayOrderCount,
          todayAmount,
          pendingAuditCount,
          pendingUserCount
        }
      });
    } catch (err) {
      console.error('Load stats error:', err);
    }
  },

  /**
   * 加载今日订单统计
   */
  async loadTodayOrders() {
    const now = new Date();
    const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    let allOrders = [];
    let page = 1;
    const pageSize = 100;
    let hasMore = true;

    while (hasMore) {
      const res = await cloud.callFunctionQuiet({
        name: 'audit/getAuditOrdersWithStatus',
        data: { status: '', page, pageSize, startDate: today, endDate: today }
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

    let totalAmount = 0;
    let pendingAuditCount = 0;
    allOrders.forEach(order => {
      totalAmount += parseFloat(order.report_amount || 0);
      if (order.status === 'PENDING_AUDIT') pendingAuditCount++;
    });

    return {
      orderCount: allOrders.length,
      totalAmount: totalAmount.toFixed(2),
      pendingAuditCount
    };
  },

  /**
   * 加载最近订单
   */
  async loadRecentOrders() {
    this.setData({ loading: true });
    try {
      const res = await cloud.callFunctionQuiet({
        name: 'audit/getAuditOrdersWithStatus',
        data: { status: '', pageSize: 5 }
      });

      if (res.code === 0 && res.data) {
        const list = (res.data.list || []).map(order => {
          const d = new Date(order.created_at);
          order.created_at = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
          if (order.report_amount && typeof order.report_amount === 'number') {
            order.report_amount = order.report_amount.toFixed(2);
          }
          // 状态标签
          const statusMap = {
            'PENDING_AUDIT': { text: '待审核', class: 'warning' },
            'APPROVED': { text: '已通过', class: 'success' },
            'REJECTED': { text: '已驳回', class: 'danger' },
            'PURCHASING': { text: '采购中', class: 'info' },
            'PENDING_DELIVERY': { text: '待到货', class: 'info' },
            'DELIVERED': { text: '已到货', class: 'success' }
          };
          const statusInfo = statusMap[order.status] || { text: order.status, class: '' };
          order.statusText = statusInfo.text;
          order.statusClass = statusInfo.class;
          return order;
        });
        this.setData({ recentOrders: list, loading: false });
      } else {
        this.setData({ loading: false });
      }
    } catch (err) {
      console.error('Load recent orders error:', err);
      this.setData({ loading: false });
    }
  },

  // ========== 快捷入口 ==========
  goToUserManagement() {
    wx.navigateTo({ url: '/pages/super-admin/user-management/index' });
  },
  goToStoreManagement() {
    wx.navigateTo({ url: '/pages/super-admin/store-management/index' });
  },
  goToCategoryManagement() {
    wx.navigateTo({ url: '/pages/super-admin/category-management/index' });
  },
  goToPermissionConfig() {
    wx.navigateTo({ url: '/pages/super-admin/permission-config/index' });
  },
  goToSystemConfig() {
    wx.navigateTo({ url: '/pages/super-admin/system-config/index' });
  },
  goToUserAudit() {
    wx.navigateTo({ url: '/pages/super-admin/user-audit/index' });
  },

  // ========== 订单相关 ==========
  onOrderTap(e) {
    const id = e.currentTarget.dataset.id;
    wx.navigateTo({ url: '/pages/auditor/audit-detail/index?id=' + id });
  },

  goToAllOrders() {
    wx.navigateTo({ url: '/pages/auditor/audit-list/index' });
  },

  stopPropagation() {}
});
