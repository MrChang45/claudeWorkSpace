/**
 * @fileOverview 老板数据报表页
 * @description 分门店统计数据
 */

const cloud = require('../../../libs/cloudcall');

Page({
  data: {
    storeOptions: [],
    selectedStoreId: '',
    selectedStoreName: '全部门店',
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
   * 加载数据
   */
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

        // 计算汇总
        let totalReport = 0;
        let totalActual = 0;
        let totalOrders = 0;

        list.forEach(item => {
          totalReport += item.report_amount * 100;
          totalActual += item.actual_amount * 100;
          totalOrders += item.order_count || 0;
        });

        const diff = totalActual - totalReport;
        const diffRate = totalReport > 0 ? ((diff / totalReport) * 100).toFixed(1) : 0;

        // 计算百分比
        const maxAmount = Math.max(...list.map(item => item.actual_amount), 1);

        const processedList = list.map(item => {
          const itemDiff = item.actual_amount - item.report_amount;
          const itemDiffRate = item.report_amount > 0
            ? ((itemDiff / item.report_amount) * 100).toFixed(1)
            : 0;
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

  /**
   * 门店筛选变化
   */
  onStoreChange(e) {
    const index = e.detail.value;
    const store = this.data.storeOptions[index];
    this.setData({
      selectedStoreId: store._id || '',
      selectedStoreName: store.name
    });
    // 如果选择了特定门店，可以刷新详情
  },

  /**
   * 开始日期变化
   */
  onStartDateChange(e) {
    this.setData({ startDate: e.detail.value });
    this.loadData();
  },

  /**
   * 结束日期变化
   */
  onEndDateChange(e) {
    this.setData({ endDate: e.detail.value });
    this.loadData();
  },

  /**
   * 点击门店卡片
   */
  onStoreTap(e) {
    const store = e.currentTarget.dataset.store;
    wx.navigateTo({
      url: `/pages/boss/boss-store-detail?storeId=${store.store_id || store._id}&storeName=${encodeURIComponent(store.store_name)}`
    });
  }
});
