/**
 * @fileOverview 采购岗 - 财务统计报表
 * @description 采购岗专属财务数据分析页面
 */

const cloud = require('../../../libs/cloudcall');

Page({
  data: {
    loading: true,
    // 时间范围
    dateRange: 'month', // month / quarter / year / custom
    startDate: '',
    endDate: '',
    // 筛选
    statusFilter: '',
    storeFilter: '',
    stores: [],
    showFilterPanel: false,
    // Tab
    activeTab: 'summary',
    tabs: [
      { key: 'summary', label: '汇总' },
      { key: 'detail', label: '明细' },
      { key: 'product', label: '商品' },
      { key: 'trend', label: '趋势' }
    ],
    // 数据
    summary: null,
    detailList: [],
    productList: [],
    trendData: null,
    monthList: [],
    // 分页
    detailPage: 1,
    detailHasMore: true
  },

  onLoad() {
    this.initDateRange();
    this.loadStores();
    this.loadAllData();
  },

  /**
   * 初始化时间范围
   */
  initDateRange() {
    const now = new Date();
    const year = now.getFullYear();
    const month = now.getMonth() + 1;
    const startDate = `${year}-${String(month).padStart(2, '0')}-01`;
    const lastDay = new Date(year, month, 0).getDate();
    const endDate = `${year}-${String(month).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;

    this.setData({ startDate, endDate });
  },

  /**
   * 切换时间范围
   */
  onDateRangeChange(e) {
    const range = e.currentTarget.dataset.range;
    const now = new Date();
    const year = now.getFullYear();
    const month = now.getMonth() + 1;
    let startDate = '';
    let endDate = '';

    if (range === 'month') {
      startDate = `${year}-${String(month).padStart(2, '0')}-01`;
      const lastDay = new Date(year, month, 0).getDate();
      endDate = `${year}-${String(month).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;
    } else if (range === 'quarter') {
      const qStart = Math.floor((month - 1) / 3) * 3 + 1;
      startDate = `${year}-${String(qStart).padStart(2, '0')}-01`;
      const qEndMonth = qStart + 2;
      const lastDay = new Date(year, qEndMonth, 0).getDate();
      endDate = `${year}-${String(qEndMonth).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;
    } else if (range === 'year') {
      startDate = `${year}-01-01`;
      endDate = `${year}-12-31`;
    }

    this.setData({ dateRange: range, startDate, endDate });
    this.loadAllData();
  },

  /**
   * 自定义日期选择
   */
  onStartDateChange(e) {
    this.setData({ startDate: e.detail.value, dateRange: 'custom' });
    this.loadAllData();
  },

  onEndDateChange(e) {
    this.setData({ endDate: e.detail.value, dateRange: 'custom' });
    this.loadAllData();
  },

  /**
   * 加载门店列表
   */
  async loadStores() {
    try {
      const res = await cloud.callFunctionQuiet({
        name: 'store/getStoreList',
        data: { page: 1, pageSize: 100, status: 'ENABLED' }
      });
      if (res.code === 0 && res.data) {
        this.setData({ stores: res.data.list || [] });
      }
    } catch (err) {
      console.error('加载门店失败:', err);
    }
  },

  /**
   * 切换Tab
   */
  onTabChange(e) {
    const tab = e.currentTarget.dataset.tab;
    this.setData({ activeTab: tab });

    if (tab === 'trend' && !this.data.trendData) {
      this.loadTrend();
    } else if (tab === 'product' && this.data.productList.length === 0) {
      this.loadByProduct();
    }
  },

  /**
   * 切换筛选面板
   */
  onToggleFilter() {
    this.setData({ showFilterPanel: !this.data.showFilterPanel });
  },

  /**
   * 状态筛选
   */
  onStatusFilter(e) {
    const status = e.currentTarget.dataset.status;
    this.setData({ statusFilter: status === 'all' ? '' : status });
    this.loadAllData();
  },

  /**
   * 门店筛选
   */
  onStoreFilter(e) {
    const storeId = e.currentTarget.dataset.storeid;
    this.setData({ storeFilter: storeId || '' });
    this.loadAllData();
  },

  /**
   * 重置筛选
   */
  onResetFilter() {
    this.setData({ statusFilter: '', storeFilter: '' });
    this.loadAllData();
  },

  /**
   * 加载所有数据
   */
  async loadAllData() {
    this.setData({ loading: true });

    try {
      await Promise.all([
        this.loadSummary(),
        this.loadByOrder()
      ]);
    } catch (err) {
      console.error('加载数据失败:', err);
    } finally {
      this.setData({ loading: false });
    }
  },

  /**
   * 获取查询参数
   */
  getQueryParams() {
    const params = {};
    if (this.data.startDate) params.startDate = this.data.startDate;
    if (this.data.endDate) params.endDate = this.data.endDate;
    if (this.data.statusFilter) params.status = this.data.statusFilter;
    if (this.data.storeFilter) params.storeId = this.data.storeFilter;
    return params;
  },

  /**
   * 加载汇总数据
   */
  async loadSummary() {
    try {
      const res = await cloud.callFunctionQuiet({
        name: 'report/getPurchaserFinanceReport',
        data: { type: 'summary', ...this.getQueryParams() }
      });
      if (res.code === 0) {
        this.setData({ summary: res.data });
      }
    } catch (err) {
      console.error('加载汇总失败:', err);
    }
  },

  /**
   * 加载按次统计
   */
  async loadByOrder() {
    try {
      const res = await cloud.callFunctionQuiet({
        name: 'report/getPurchaserFinanceReport',
        data: { type: 'byOrder', ...this.getQueryParams() }
      });
      if (res.code === 0) {
        this.setData({ detailList: res.data.list || [] });
      }
    } catch (err) {
      console.error('加载明细失败:', err);
    }
  },

  /**
   * 加载按商品统计
   */
  async loadByProduct() {
    try {
      const res = await cloud.callFunctionQuiet({
        name: 'report/getPurchaserFinanceReport',
        data: { type: 'byProduct', ...this.getQueryParams() }
      });
      if (res.code === 0) {
        this.setData({ productList: res.data.list || [] });
      }
    } catch (err) {
      console.error('加载商品统计失败:', err);
    }
  },

  /**
   * 加载趋势数据
   */
  async loadTrend() {
    try {
      const res = await cloud.callFunctionQuiet({
        name: 'report/getPurchaserFinanceReport',
        data: { type: 'trend', ...this.getQueryParams() }
      });
      if (res.code === 0) {
        this.setData({ trendData: res.data });
      }

      // 同时加载月度数据
      const monthRes = await cloud.callFunctionQuiet({
        name: 'report/getPurchaserFinanceReport',
        data: { type: 'byMonth', ...this.getQueryParams() }
      });
      if (monthRes.code === 0) {
        this.setData({ monthList: monthRes.data.list || [] });
      }
    } catch (err) {
      console.error('加载趋势失败:', err);
    }
  },

  /**
   * 查看订单详情
   */
  onOrderTap(e) {
    const orderId = e.currentTarget.dataset.id;
    const status = e.currentTarget.dataset.status;
    if (['PURCHASING', 'PENDING_DELIVERY', 'DELIVERED'].includes(status)) {
      wx.navigateTo({ url: `/pages/purchaser/purchase-execute/index?id=${orderId}` });
    } else {
      wx.navigateTo({ url: `/pages/purchaser/order-detail/index?id=${orderId}` });
    }
  },

  /**
   * 格式化日期
   */
  formatDate(dateStr) {
    if (!dateStr) return '';
    const d = new Date(dateStr);
    return `${d.getMonth() + 1}/${d.getDate()}`;
  }
});
