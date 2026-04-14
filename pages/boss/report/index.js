/**
 * @fileOverview 老板数据报表页
 * @description 月份切换 + 分门店统计 + 门店排名
 */

const cloud = require('../../../libs/cloudcall');

Page({
  data: {
    storeOptions: [],
    selectedStoreId: '',
    selectedStoreName: '全部门店',
    selectedMonth: 0, // 0=本月, 1=上月, -1=自定义
    startDate: '',
    endDate: '',
    summary: {
      storeCount: 0,
      orderCount: 0,
      reportAmount: '0.00',
      actualAmount: '0.00',
      diffRate: '0%',
      diffClass: ''
    },
    storeList: [],
    loading: false
  },

  onLoad() {
    this.initDate();
    this.loadStores();
    this.loadData();
  },

  onShow() {
    this.loadData();
  },

  /**
   * 初始化日期（本月）
   */
  initDate() {
    const { startDate, endDate } = this.getMonthRange(0);
    this.setData({ startDate, endDate });
  },

  /**
   * 获取指定月份的日期范围
   */
  getMonthRange(monthOffset) {
    const now = new Date();
    let year = now.getFullYear();
    let month = now.getMonth() + 1 - monthOffset;
    if (month <= 0) { year--; month += 12; }
    const firstDay = `${year}-${String(month).padStart(2, '0')}-01`;
    const lastDay = new Date(year, month, 0).getDate();
    const endDay = monthOffset === 0
      ? `${year}-${String(month).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
      : `${year}-${String(month).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;
    return { startDate: firstDay, endDate: endDay };
  },

  /**
   * 月份切换
   */
  onSwitchMonth(e) {
    const month = parseInt(e.currentTarget.dataset.month);
    this.setData({ selectedMonth: month });
    if (month >= 0) {
      const { startDate, endDate } = this.getMonthRange(month);
      this.setData({ startDate, endDate });
      this.loadData();
    }
    // -1=自定义，等用户选日期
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

  async loadData() {
    this.setData({ loading: true });
    try {
      const res = await cloud.callFunctionQuiet({
        name: 'report/getMultiDimensionReport',
        data: {
          dimension: 'STORE',
          startDate: this.data.startDate,
          endDate: this.data.endDate,
          topN: 20
        }
      });

      if (res.code === 0 && res.data) {
        const list = res.data || [];
        let totalReport = 0, totalActual = 0, totalOrders = 0;
        list.forEach(item => {
          totalReport += item.report_amount * 100;
          totalActual += item.actual_amount * 100;
          totalOrders += item.order_count || 0;
        });

        const diff = totalActual - totalReport;
        const diffRate = totalReport > 0 ? ((diff / totalReport) * 100).toFixed(1) : 0;
        const maxAmount = Math.max(...list.map(item => item.actual_amount), 1);

        const processedList = list.map(item => {
          const itemDiff = item.actual_amount - item.report_amount;
          const itemDiffRate = item.report_amount > 0
            ? ((itemDiff / item.report_amount) * 100).toFixed(1) : 0;
          return {
            ...item,
            actual_amount: item.actual_amount.toFixed(2),
            report_amount: item.report_amount.toFixed(2),
            diff_rate: itemDiff >= 0 ? `+${itemDiffRate}%` : `${itemDiffRate}%`,
            diffClass: itemDiff >= 0 ? 'success' : 'danger',
            percent: Math.max((item.actual_amount / maxAmount) * 100, 5)
          };
        });

        this.setData({
          storeList: processedList,
          summary: {
            storeCount: list.length,
            orderCount: totalOrders,
            reportAmount: (totalReport / 100).toFixed(2),
            actualAmount: (totalActual / 100).toFixed(2),
            diffRate: diff >= 0 ? `+${diffRate}%` : `${diffRate}%`,
            diffClass: diff >= 0 ? 'success' : 'danger'
          },
          loading: false
        });
      }
    } catch (err) {
      console.error('Load report error:', err);
      this.setData({ loading: false });
    }
  },

  onStoreChange(e) {
    const index = e.detail.value;
    const store = this.data.storeOptions[index];
    this.setData({
      selectedStoreId: store._id || '',
      selectedStoreName: store.name
    });
  },

  onStartDateChange(e) {
    this.setData({ startDate: e.detail.value });
    this.loadData();
  },

  onEndDateChange(e) {
    this.setData({ endDate: e.detail.value });
    this.loadData();
  },

  onStoreTap(e) {
    const store = e.currentTarget.dataset.store;
    wx.navigateTo({
      url: `/pages/boss/store-detail/index?storeId=${store.store_id || store._id}&storeName=${encodeURIComponent(store.store_name)}`
    });
  }
});
