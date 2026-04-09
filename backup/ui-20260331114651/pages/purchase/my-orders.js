/**
 * @fileOverview 我的提报页面
 * @description 展示当前用户的采购订单列表，支持状态筛选、订单详情查看
 */

const cloud = require('../../libs/cloudcall');

Page({
  data: {
    orders: [],
    selectedStatus: '',
    page: 1,
    pageSize: 10,
    total: 0,
    pendingCount: 0,
    approvedCount: 0,
    hasMore: false,
    loading: false,
    statusText: {
      PENDING_AUDIT: '待审核',
      APPROVED: '已通过',
      REJECTED: '已驳回',
      PURCHASED: '已采购',
      DELIVERED: '已到货'
    }
  },

  onLoad() {
    this.loadOrders(true);
    this.loadStats();
  },

  onPullDownRefresh() {
    this.setData({ page: 1, orders: [] });
    this.loadOrders(true).finally(() => {
      wx.stopPullDownRefresh();
    });
    this.loadStats();
  },

  onShow() {
    // 每次显示页面时刷新数据
    if (this.data.orders.length > 0) {
      this.loadOrders(true);
    }
  },

  /**
   * 加载订单列表
   * @param {boolean} reset - 是否重置列表
   */
  async loadOrders(reset = false) {
    if (this.data.loading) return;

    const page = reset ? 1 : this.data.page;
    this.setData({ loading: true });

    try {
      const res = await cloud.callFunctionQuiet({
        name: 'purchase/getMyPurchaseOrders',
        data: {
          page: page,
          pageSize: this.data.pageSize,
          status: this.data.selectedStatus
        }
      });

      if (res.code === 0) {
        const list = (res.data.list || []).map(order => this.formatOrder(order));

        const orders = reset ? list : [...this.data.orders, ...list];

        this.setData({
          orders,
          total: res.data.total,
          page: page + 1,
          hasMore: orders.length < res.data.total
        });
      } else if (res.code !== 401) {
        wx.showToast({
          title: res.message || '加载失败',
          icon: 'none'
        });
      }
    } catch (err) {
      console.error('Load orders error:', err);
      wx.showToast({
        title: '网络请求失败',
        icon: 'none'
      });
    } finally {
      this.setData({ loading: false });
    }
  },

  /**
   * 加载统计数据
   */
  async loadStats() {
    try {
      // 获取待审核数量
      const pendingRes = await cloud.callFunctionQuiet({
        name: 'purchase/getMyPurchaseOrders',
        data: { pageSize: 1, status: 'PENDING_AUDIT' }
      });

      // 获取已通过数量
      const approvedRes = await cloud.callFunctionQuiet({
        name: 'purchase/getMyPurchaseOrders',
        data: { pageSize: 1, status: 'APPROVED' }
      });

      if (pendingRes.code === 0) {
        this.setData({ pendingCount: pendingRes.data.total || 0 });
      }

      if (approvedRes.code === 0) {
        this.setData({ approvedCount: approvedRes.data.total || 0 });
      }
    } catch (err) {
      console.error('Load stats error:', err);
    }
  },

  /**
   * 格式化订单数据
   * @param {Object} order - 原始订单
   * @returns {Object} 格式化后的订单
   */
  formatOrder(order) {
    // 格式化日期
    if (order.created_at) {
      const d = new Date(order.created_at);
      order.created_at = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
    }

    // 确保金额为数字并保留两位小数
    order.report_amount = typeof order.report_amount === 'number'
      ? order.report_amount.toFixed(2)
      : parseFloat(order.report_amount || 0).toFixed(2);

    if (order.actual_amount) {
      order.actual_amount = typeof order.actual_amount === 'number'
        ? order.actual_amount.toFixed(2)
        : parseFloat(order.actual_amount || 0).toFixed(2);
    }

    return order;
  },

  /**
   * 状态筛选
   */
  onStatusChange(e) {
    const status = e.currentTarget.dataset.status;
    this.setData({
      selectedStatus: status,
      page: 1,
      orders: [],
      hasMore: false
    });
    this.loadOrders(true);
  },

  /**
   * 订单点击 - 跳转到详情
   */
  onOrderTap(e) {
    const id = e.currentTarget.dataset.id;
    wx.navigateTo({
      url: `/pages/purchase/order-detail?id=${id}`
    });
  },

  /**
   * 加载更多
   */
  onLoadMore() {
    if (this.data.hasMore && !this.data.loading) {
      this.loadOrders(false);
    }
  },

  /**
   * 创建新订单入口
   */
  onCreateOrder() {
    wx.switchTab({
      url: '/pages/product/product-list'
    });
  }
});
