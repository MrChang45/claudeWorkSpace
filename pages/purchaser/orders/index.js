/**
 * @fileOverview 采购岗-全部采购单列表页
 * @description 采购岗可查看所有采购单，不限状态，支持筛选
 */

const cloud = require('../../../libs/cloudcall');

Page({
  data: {
    // 筛选条件
    statusTabs: [
      { key: '', label: '全部' },
      { key: 'PENDING_AUDIT', label: '待审核' },
      { key: 'APPROVED', label: '待采购' },
      { key: 'REJECTED', label: '已驳回' },
      { key: 'PURCHASING', label: '采购中' },
      { key: 'PENDING_DELIVERY', label: '待到货' },
      { key: 'DELIVERED', label: '已到货' }
    ],
    selectedStatus: '',
    storeOptions: [],
    selectedStoreId: '',
    selectedStoreName: '全部门店',
    storePickerIndex: 0,
    startDate: '',
    endDate: '',
    // 统计（全部订单，不受筛选影响）
    pendingAuditCount: 0,
    pendingPurchaseCount: 0,
    pendingDeliveryCount: 0,
    // 列表数据
    orders: [],
    total: 0,
    page: 1,
    pageSize: 20,
    hasMore: false,
    loading: false,
    // 状态文本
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
    this.initDate();
    this.loadStores();
    this.loadAllStats();
    this.loadOrders(true);
  },

  onShow() {
    this.loadAllStats();
    this.loadOrders(true);
  },

  onPullDownRefresh() {
    this.setData({ page: 1, orders: [] });
    Promise.all([
      this.loadAllStats(),
      this.loadOrders(true)
    ]).finally(() => {
      wx.stopPullDownRefresh();
    });
  },

  onReachBottom() {
    if (this.data.hasMore && !this.data.loading) {
      this.loadOrders(false);
    }
  },

  initDate() {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const firstDay = `${year}-${month}-01`;
    const today = `${year}-${month}-${String(now.getDate()).padStart(2, '0')}`;
    this.setData({
      startDate: firstDay,
      endDate: today
    });
  },

  async loadStores() {
    try {
      const res = await cloud.callFunctionQuiet({
        name: 'store/getStoreList',
        data: { pageSize: 100, status: 'ENABLED' }
      });
      if (res.code === 0 && res.data) {
        const stores = [{ _id: '', name: '全部门店' }, ...res.data.list];
        this.setData({ storeOptions: stores });
      }
    } catch (err) {
      console.error('Load stores error:', err);
    }
  },

  async loadAllStats() {
    try {
      let allOrders = [];
      let page = 1;
      let hasMore = true;

      while (hasMore) {
        const res = await cloud.callFunctionQuiet({
          name: 'purchasing/getAllPurchaseOrders',
          data: { page: page, pageSize: 200 }
        });
        if (res.code === 0 && res.data) {
          const list = res.data.list || [];
          allOrders = allOrders.concat(list);
          hasMore = list.length >= 200;
          page++;
        } else {
          hasMore = false;
        }
      }

      let pendingAuditCount = 0;
      let approvedCount = 0;
      let purchasingCount = 0;
      let pendingDeliveryCount = 0;

      allOrders.forEach(order => {
        switch (order.status) {
          case 'PENDING_AUDIT': pendingAuditCount++; break;
          case 'APPROVED': approvedCount++; break;
          case 'PURCHASING': purchasingCount++; break;
          case 'PENDING_DELIVERY': pendingDeliveryCount++; break;
        }
      });

      this.setData({
        pendingAuditCount,
        pendingPurchaseCount: approvedCount + purchasingCount,
        pendingDeliveryCount
      });
    } catch (err) {
      console.error('Load all stats error:', err);
    }
  },

  async loadOrders(reset = false) {
    if (this.data.loading) return;

    const page = reset ? 1 : this.data.page;
    this.setData({ loading: true });

    try {
      const data = {
        page: page,
        pageSize: this.data.pageSize
      };

      if (this.data.selectedStatus) {
        data.status = this.data.selectedStatus;
      }
      if (this.data.selectedStoreId) {
        data.storeId = this.data.selectedStoreId;
      }
      if (this.data.startDate) {
        data.startDate = this.data.startDate;
      }
      if (this.data.endDate) {
        data.endDate = this.data.endDate;
      }

      const res = await cloud.callFunctionQuiet({
        name: 'purchasing/getAllPurchaseOrders',
        data: data
      });

      if (res.code === 0 && res.data) {
        const list = (res.data.list || []).map(order => this.formatOrder(order));
        const orders = reset ? list : [...this.data.orders, ...list];
        this.setData({
          orders,
          total: res.data.total,
          page: page + 1,
          hasMore: orders.length < res.data.total
        });
      }
    } catch (err) {
      console.error('Load purchaser orders error:', err);
    } finally {
      this.setData({ loading: false });
    }
  },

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
    const report = parseFloat(order.report_amount) || 0;
    const actual = parseFloat(order.actual_amount) || 0;
    if (actual > 0 && report > 0) {
      const diff = actual - report;
      const diffRate = ((diff / report) * 100).toFixed(1);
      order.diff_rate = diff >= 0 ? `+${diffRate}%` : `${diffRate}%`;
      order.diffClass = diff >= 0 ? 'success' : 'danger';
    }
    return order;
  },

  onStatusTab(e) {
    const status = e.currentTarget.dataset.status;
    this.setData({
      selectedStatus: status,
      page: 1,
      orders: [],
      hasMore: false
    });
    this.loadOrders(true);
  },

  onStoreChange(e) {
    const index = e.detail.value;
    const store = this.data.storeOptions[index];
    this.setData({
      storePickerIndex: index,
      selectedStoreId: store._id || '',
      selectedStoreName: store.name,
      page: 1,
      orders: []
    });
    this.loadOrders(true);
  },

  onStartDateChange(e) {
    this.setData({ startDate: e.detail.value, page: 1, orders: [] });
    this.loadOrders(true);
  },

  onEndDateChange(e) {
    this.setData({ endDate: e.detail.value, page: 1, orders: [] });
    this.loadOrders(true);
  },

  onLoadMore() {
    if (this.data.hasMore && !this.data.loading) {
      this.loadOrders(false);
    }
  },

  onOrderTap(e) {
    const id = e.currentTarget.dataset.id;
    wx.navigateTo({
      url: `/pages/purchaser/order-detail/index?id=${id}`
    });
  }
});
