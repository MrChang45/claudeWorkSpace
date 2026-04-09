/**
 * @fileOverview 店员我的提报页面
 * @description 提报列表，支持月份切换、状态筛选、草稿管理
 */

const cloud = require('../../../libs/cloudcall');

Page({
  data: {
    currentMonthOffset: 0,
    displayMonth: '',
    selectedStatus: '',
    orders: [],
    draftOrders: [],
    draftCount: 0,
    showDrafts: false,
    page: 1,
    pageSize: 20,
    hasMore: false,
    loading: false,
    isRefreshing: false,
    stats: {
      monthAmount: '0.00',
      orderCount: 0,
      pendingCount: 0,
      approvedCount: 0,
      rejectedCount: 0,
      purchasingCount: 0,
      deliveredCount: 0
    },
    statusText: {
      PENDING_AUDIT: '待审核',
      APPROVED: '待采购',
      REJECTED: '已驳回',
      PURCHASING: '采购中',
      PENDING_DELIVERY: '待到货',
      DELIVERED: '已到货'
    }
  },

  onLoad() {
    this.initMonth();
  },

  onShow() {
    // 检查首页传来的筛选状态
    const app = getApp();
    const filterStatus = app.globalData.myOrdersFilterStatus;
    if (filterStatus) {
      app.globalData.myOrdersFilterStatus = null;
      this.setData({ selectedStatus: filterStatus });
    }

    this.loadAll();
    this.loadDrafts();
  },

  /**
   * 初始化月份显示
   */
  initMonth() {
    const { displayMonth } = this.getMonthRange(0);
    this.setData({ displayMonth });
  },

  /**
   * 获取指定月份的日期范围
   */
  getMonthRange(monthOffset) {
    const now = new Date();
    let year = now.getFullYear();
    let month = now.getMonth() + 1 - monthOffset;

    if (month <= 0) {
      year -= 1;
      month += 12;
    }

    const startDate = `${year}-${String(month).padStart(2, '0')}-01`;
    const lastDay = new Date(year, month, 0).getDate();
    const endDate = `${year}-${String(month).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;
    const displayMonth = `${year}年${month}月`;

    return { startDate, endDate, displayMonth };
  },

  /**
   * 切换月份
   */
  onSwitchMonth(e) {
    const offset = parseInt(e.currentTarget.dataset.offset);
    if (offset === this.data.currentMonthOffset) return;
    this.setData({ currentMonthOffset: offset });
    this.loadAll();
  },

  /**
   * 加载所有数据
   */
  loadAll() {
    const { startDate, endDate, displayMonth } = this.getMonthRange(this.data.currentMonthOffset);
    this.setData({ displayMonth });

    this.loadStats(startDate, endDate);
    this.setData({ page: 1, orders: [], hasMore: false });
    this.loadOrders(true, startDate, endDate);
  },

  /**
   * 下拉刷新
   */
  onRefresh() {
    this.setData({ isRefreshing: true });
    this.loadAll();
    this.loadDrafts();
    setTimeout(() => {
      this.setData({ isRefreshing: false });
    }, 500);
  },

  /**
   * 加载统计数据
   */
  async loadStats(startDate, endDate) {
    try {
      const res = await cloud.callFunctionQuiet({
        name: 'purchase/getMyPurchaseOrders',
        data: {
          pageSize: 500,
          startDate: startDate,
          endDate: endDate
        }
      });

      if (res.code === 0 && res.data) {
        const orders = res.data.list || [];

        let monthAmount = 0;
        let pendingCount = 0;
        let approvedCount = 0;
        let rejectedCount = 0;
        let purchasingCount = 0;
        let deliveredCount = 0;

        orders.forEach(order => {
          if (order.status !== 'REJECTED') {
            monthAmount += parseFloat(order.report_amount || 0);
          }
          switch (order.status) {
            case 'PENDING_AUDIT': pendingCount++; break;
            case 'APPROVED': approvedCount++; break;
            case 'PURCHASING': purchasingCount++; break;
            case 'PENDING_DELIVERY': deliveredCount++; break;
            case 'DELIVERED': deliveredCount++; break;
            case 'REJECTED': rejectedCount++; break;
          }
        });

        this.setData({
          stats: {
            monthAmount: monthAmount.toFixed(2),
            orderCount: orders.length,
            pendingCount,
            approvedCount,
            rejectedCount,
            purchasingCount,
            deliveredCount
          }
        });
      }
    } catch (err) {
      console.error('Load stats error:', err);
    }
  },

  /**
   * 加载订单列表
   */
  async loadOrders(reset = false, startDate, endDate) {
    if (this.data.loading) return;

    const page = reset ? 1 : this.data.page;
    this.setData({ loading: true });

    try {
      const data = {
        page: page,
        pageSize: this.data.pageSize,
        status: this.data.selectedStatus || undefined
      };

      // 传入日期范围
      if (startDate && endDate) {
        data.startDate = startDate;
        data.endDate = endDate;
      }

      const res = await cloud.callFunctionQuiet({
        name: 'purchase/getMyPurchaseOrders',
        data
      });

      if (res.code === 0) {
        const list = (res.data.list || []).map(order => this.formatOrder(order));
        const orders = reset ? list : [...this.data.orders, ...list];

        this.setData({
          orders,
          page: page + 1,
          hasMore: orders.length < res.data.total
        });
      }
    } catch (err) {
      console.error('Load orders error:', err);
    } finally {
      this.setData({ loading: false });
    }
  },

  /**
   * 格式化订单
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

    const { startDate, endDate } = this.getMonthRange(this.data.currentMonthOffset);
    this.loadOrders(true, startDate, endDate);
  },

  /**
   * 加载更多
   */
  onLoadMore() {
    if (this.data.hasMore && !this.data.loading) {
      const { startDate, endDate } = this.getMonthRange(this.data.currentMonthOffset);
      this.loadOrders(false, startDate, endDate);
    }
  },

  /**
   * 展开/收起草稿
   */
  onToggleDrafts() {
    this.setData({ showDrafts: !this.data.showDrafts });
  },

  /**
   * 加载草稿列表
   */
  loadDrafts() {
    const drafts = wx.getStorageSync('draftOrders') || [];
    drafts.forEach(d => {
      d.formattedTime = this.formatTime(d.updatedAt || d.createdAt);
    });
    this.setData({
      draftOrders: drafts,
      draftCount: drafts.length
    });
  },

  formatTime(ts) {
    if (!ts) return '';
    const d = new Date(ts);
    return `${d.getMonth() + 1}月${d.getDate()}日 ${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;
  },

  /**
   * 编辑草稿
   */
  onEditDraft(e) {
    const draftId = e.currentTarget.dataset.id;
    const drafts = wx.getStorageSync('draftOrders') || [];
    const draft = drafts.find(d => d.draftId === draftId);
    if (!draft) return;

    wx.showModal({
      title: '继续编辑',
      content: '草稿商品将加载到采购清单，是否继续？',
      success: (res) => {
        if (res.confirm) {
          let cart = wx.getStorageSync('cart') || [];
          for (const item of draft.items) {
            const exist = cart.find(c => c._id === item._id);
            if (exist) {
              exist.quantity += item.quantity;
            } else {
              cart.push(item);
            }
          }

          const newDrafts = drafts.filter(d => d.draftId !== draftId);
          wx.setStorageSync('draftOrders', newDrafts);
          wx.setStorageSync('cart', cart);
          getApp().emitCartUpdate && getApp().emitCartUpdate();

          wx.showToast({ title: '已加载到清单', icon: 'success' });
          this.loadDrafts();
          this.setData({ showDrafts: false });
        }
      }
    });
  },

  /**
   * 提交草稿
   */
  onSubmitDraft(e) {
    const draftId = e.currentTarget.dataset.id;
    const drafts = wx.getStorageSync('draftOrders') || [];
    const draft = drafts.find(d => d.draftId === draftId);
    if (!draft) return;

    wx.showModal({
      title: '确认提交',
      content: `共${draft.items.length}种商品，合计¥${draft.totalAmount}`,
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
              this.loadAll();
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
   * 订单点击
   */
  onOrderTap(e) {
    const id = e.currentTarget.dataset.id;
    wx.navigateTo({
      url: `/pages/shop-assistant/order-detail/index?id=${id}`
    });
  }
});