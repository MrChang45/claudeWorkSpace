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
    startDate: '',
    endDate: '',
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
    },
    statusTagClass: {
      PENDING_AUDIT: 'tag-warning',
      APPROVED: 'tag-success',
      REJECTED: 'tag-error',
      PURCHASING: 'tag-primary',
      PENDING_DELIVERY: 'tag-info',
      DELIVERED: 'tag-success'
    }
  },

  onLoad() {
    this.initDate();
    this.loadStores();
    this.loadOrders(true);
  },

  onShow() {
    // 每次显示刷新数据
    this.loadOrders(true);
  },

  onPullDownRefresh() {
    this.setData({ page: 1, orders: [] });
    this.loadOrders(true).finally(() => {
      wx.stopPullDownRefresh();
    });
  },

  /**
   * 触底加载更多
   */
  onReachBottom() {
    if (this.data.hasMore && !this.data.loading) {
      this.loadOrders(false);
    }
  },

  /**
   * 初始化日期（本月）
   */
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

  /**
   * 加载门店列表
   */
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

  /**
   * 加载采购单列表
   */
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

  /**
   * 格式化订单数据
   */
  formatOrder(order) {
    // 格式化时间
    if (order.created_at) {
      const d = new Date(order.created_at);
      order.created_at = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
    }

    // 格式化金额
    order.report_amount = typeof order.report_amount === 'number'
      ? order.report_amount.toFixed(2)
      : parseFloat(order.report_amount || 0).toFixed(2);

    if (order.actual_amount) {
      order.actual_amount = typeof order.actual_amount === 'number'
        ? order.actual_amount.toFixed(2)
        : parseFloat(order.actual_amount || 0).toFixed(2);
    }

    // 计算差异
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

  /**
   * 状态Tab切换
   */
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

  /**
   * 门店筛选变化
   */
  onStoreChange(e) {
    const index = e.detail.value;
    const store = this.data.storeOptions[index];
    this.setData({
      selectedStoreId: store._id || '',
      selectedStoreName: store.name,
      page: 1,
      orders: []
    });
    this.loadOrders(true);
  },

  /**
   * 开始日期变化
   */
  onStartDateChange(e) {
    this.setData({ startDate: e.detail.value, page: 1, orders: [] });
    this.loadOrders(true);
  },

  /**
   * 结束日期变化
   */
  onEndDateChange(e) {
    this.setData({ endDate: e.detail.value, page: 1, orders: [] });
    this.loadOrders(true);
  },

  /**
   * 点击订单 - 根据状态跳转不同页面
   */
  onOrderTap(e) {
    const id = e.currentTarget.dataset.id;
    const status = e.currentTarget.dataset.status;
    const storeName = e.currentTarget.dataset.storename || '';

    // 待采购/采购中/待到货状态的订单跳转到采购执行页
    if (['APPROVED', 'PURCHASING', 'PENDING_DELIVERY'].includes(status)) {
      wx.navigateTo({
        url: `/pages/purchaser/purchase-execute/index?id=${id}&status=${status}&storeName=${encodeURIComponent(storeName)}`
      });
    } else {
      // 其他状态跳转到订单详情页
      wx.navigateTo({
        url: `/pages/purchaser/orders/index?id=${id}`
      });
    }
  }
});
