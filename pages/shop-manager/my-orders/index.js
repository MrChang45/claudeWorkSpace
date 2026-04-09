/**
 * @fileOverview 我的提报页面
 * @description 展示当前用户的采购订单列表（已提交和草稿）
 */

const cloud = require('../../../libs/cloudcall');

Page({
  data: {
    mainTab: 'submitted', // 'submitted' | 'draft'
    orders: [],
    draftOrders: [],
    selectedStatus: '',
    page: 1,
    pageSize: 10,
    total: 0,
    submittedCount: 0,
    draftCount: 0,
    // 各状态数量统计
    statusCount: {
      PENDING_AUDIT: 0,   // 待审核
      APPROVED: 0,        // 已通过
      REJECTED: 0,        // 已驳回
      PURCHASING: 0,      // 采购中
      PENDING_DELIVERY: 0, // 待到货
      DELIVERED: 0       // 已到货
    },
    hasMore: false,
    loading: false,
    statusText: {
      PENDING_AUDIT: '待审核',
      APPROVED: '待采购',
      REJECTED: '已驳回',
      PURCHASING: '采购中',
      PENDING_DELIVERY: '待到货',
      DELIVERED: '已到货'
    }
  },

  onLoad(options) {
    // 如果有传入筛选状态，默认选中该状态
    if (options && options.status) {
      this.setData({ selectedStatus: options.status });
    }
    this.loadOrders(true);
    this.loadStats();
    this.loadDrafts();
  },

  /**
   * 设置筛选状态（由其他页面调用）
   */
  setStatus(status) {
    this.setData({
      selectedStatus: status,
      mainTab: 'submitted',
      page: 1,
      orders: []
    });
    this.loadOrders(true);
  },

  onPullDownRefresh() {
    if (this.data.mainTab === 'submitted') {
      this.setData({ page: 1, orders: [] });
      this.loadOrders(true).finally(() => {
        wx.stopPullDownRefresh();
      });
      this.loadStats();
    } else {
      this.loadDrafts();
      wx.stopPullDownRefresh();
    }
  },

  onShow() {
    // 每次显示页面时刷新数据
    this.loadDrafts();
  },

  /**
   * 主Tab切换
   */
  onMainTabChange(e) {
    const tab = e.currentTarget.dataset.tab;
    this.setData({ mainTab: tab });
  },

  /**
   * 加载草稿列表
   */
  loadDrafts() {
    const drafts = wx.getStorageSync('draftOrders') || [];
    drafts.forEach(draft => {
      draft.formattedTime = this.formatTime(draft.updatedAt);
    });
    this.setData({
      draftOrders: drafts,
      draftCount: drafts.length
    });
  },

  /**
   * 格式化时间
   */
  formatTime(timestamp) {
    if (!timestamp) return '';
    const date = new Date(timestamp);
    return `${date.getMonth() + 1}月${date.getDate()}日 ${date.getHours()}:${String(date.getMinutes()).padStart(2, '0')}`;
  },

  /**
   * 加载订单列表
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
          submittedCount: res.data.total,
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
    } finally {
      this.setData({ loading: false });
    }
  },

  /**
   * 加载统计数据（所有状态数量）
   */
  async loadStats() {
    try {
      const statuses = ['PENDING_AUDIT', 'APPROVED', 'REJECTED', 'PURCHASING', 'PENDING_DELIVERY', 'DELIVERED'];
      const statusCount = {};

      // 并行获取所有状态的数量
      const promises = statuses.map(status =>
        cloud.callFunctionQuiet({
          name: 'purchase/getMyPurchaseOrders',
          data: { pageSize: 1, status: status }
        }).then(res => {
          statusCount[status] = res.code === 0 ? (res.data.total || 0) : 0;
        }).catch(() => {
          statusCount[status] = 0;
        })
      );

      await Promise.all(promises);

      this.setData({ statusCount });
    } catch (err) {
      console.error('Load stats error:', err);
    }
  },

  /**
   * 格式化订单数据
   */
  formatOrder(order) {
    if (order.created_at) {
      const d = new Date(order.created_at);
      order.created_at = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
    }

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
      url: `/pages/shop-manager/order-detail/index?id=${id}`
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
   * 编辑草稿
   */
  onEditDraft(e) {
    const draftId = e.currentTarget.dataset.id;
    const drafts = wx.getStorageSync('draftOrders') || [];
    const draft = drafts.find(d => d.draftId === draftId);

    if (draft) {
      wx.setStorageSync('cart', draft.items);
      const newDrafts = drafts.filter(d => d.draftId !== draftId);
      wx.setStorageSync('draftOrders', newDrafts);

      wx.showToast({ title: '已加载到采购清单', icon: 'success' });
      this.loadDrafts();
      wx.switchTab({ url: '/pages/shop-manager/product-list/index' });
    }
  },

  /**
   * 提交草稿
   */
  async onSubmitDraft(e) {
    const draftId = e.currentTarget.dataset.id;
    const drafts = wx.getStorageSync('draftOrders') || [];
    const draft = drafts.find(d => d.draftId === draftId);

    if (!draft) return;

    wx.showModal({
      title: '确认提交',
      content: `提交后将创建采购单，共${draft.items.length}种商品，合计¥${draft.totalAmount}`,
      success: async (res) => {
        if (res.confirm) {
          try {
            const items = draft.items.map(item => ({
              product_id: item._id,
              quantity: item.quantity
            }));

            const result = await cloud.callFunction({
              name: 'purchase/createPurchaseOrder',
              data: { items }
            });

            if (result.code === 0) {
              const newDrafts = drafts.filter(d => d.draftId !== draftId);
              wx.setStorageSync('draftOrders', newDrafts);

              wx.showToast({ title: '提交成功', icon: 'success' });
              this.loadDrafts();
              this.loadOrders(true);
            } else {
              wx.showToast({ title: result.message || '提交失败', icon: 'none' });
            }
          } catch (err) {
            console.error('Submit draft error:', err);
            wx.showToast({ title: '提交失败', icon: 'none' });
          }
        }
      }
    });
  },

  /**
   * 删除草稿
   */
  onDeleteDraft(e) {
    const draftId = e.currentTarget.dataset.id;
    wx.showModal({
      title: '确认删除',
      content: '确定要删除该草稿吗？',
      success: (res) => {
        if (res.confirm) {
          const drafts = wx.getStorageSync('draftOrders') || [];
          const newDrafts = drafts.filter(d => d.draftId !== draftId);
          wx.setStorageSync('draftOrders', newDrafts);
          this.loadDrafts();
          wx.showToast({ title: '已删除', icon: 'success' });
        }
      }
    });
  },

  /**
   * 创建新订单入口
   */
  onCreateOrder() {
    wx.switchTab({
      url: '/pages/shop-manager/product-list/index'
    });
  }
});
