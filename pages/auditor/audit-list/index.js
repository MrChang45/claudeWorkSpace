/**
 * @fileOverview 审核记录页
 * @description 审核记录列表，支持状态筛选
 */

const cloud = require('../../../libs/cloudcall');

Page({
  data: {
    selectedStatus: '',
    orders: [],
    page: 1,
    pageSize: 20,
    hasMore: true,
    loading: false,
    statusText: {
      PENDING_AUDIT: '待审核',
      APPROVED: '已通过',
      REJECTED: '已驳回',
      PURCHASING: '采购中',
      PENDING_DELIVERY: '待到货',
      DELIVERED: '已到货'
    }
  },

  onLoad(options) {
    if (options && options.status) {
      this.setData({ selectedStatus: options.status });
    }
  },

  onShow() {
    // 检查 globalData 是否有筛选状态
    const app = getApp();
    const filterStatus = app.globalData.auditListFilterStatus;
    if (filterStatus !== undefined) {
      this.setData({ selectedStatus: filterStatus });
      delete app.globalData.auditListFilterStatus;
    }
    // 每次显示时刷新数据
    this.setData({ page: 1, orders: [], hasMore: true });
    this.loadData();
  },

  /**
   * 状态筛选变化
   */
  onStatusChange(e) {
    const status = e.currentTarget.dataset.status;
    this.setData({
      selectedStatus: status,
      page: 1,
      orders: [],
      hasMore: true
    });
    this.loadData();
  },

  /**
   * 加载数据
   */
  async loadData() {
    if (this.data.loading || !this.data.hasMore) return;

    this.setData({ loading: true });

    try {
      const res = await cloud.callFunction({
        name: 'audit/getAuditOrdersWithStatus',
        data: {
          status: this.data.selectedStatus,
          page: this.data.page,
          pageSize: this.data.pageSize
        }
      });

      if (res.code === 0 && res.data) {
        const list = (res.data.list || []).map(order => {
          // 格式化时间
          const d = new Date(order.created_at);
          const dateStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;

          return {
            ...order,
            created_at: dateStr
          };
        });

        this.setData({
          orders: this.data.page === 1 ? list : [...this.data.orders, ...list],
          hasMore: list.length >= this.data.pageSize,
          page: this.data.page + 1,
          loading: false
        });
      } else {
        this.setData({ loading: false });
      }
    } catch (err) {
      console.error('Load audit list error:', err);
      this.setData({ loading: false });
    }
  },

  /**
   * 加载更多
   */
  onLoadMore() {
    if (this.data.hasMore && !this.data.loading) {
      this.loadData();
    }
  },

  /**
   * 点击订单卡片跳转到详情页
   */
  onItemTap(e) {
    const id = e.currentTarget.dataset.id;
    wx.navigateTo({
      url: `/pages/auditor/audit-detail/index?id=${id}`
    });
  }
});
