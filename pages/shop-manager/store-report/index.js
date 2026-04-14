/**
 * @fileOverview 门店采购报表页面
 * @description 店长查看本门店的采购统计数据
 */

const cloud = require('../../../libs/cloudcall');

Page({
  data: {
    currentMonthOffset: 0,
    displayMonth: '',
    summary: {
      total_orders: 0,
      pending_audit: 0,
      approved: 0,
      rejected: 0,
      purchased: 0,
      delivered: 0,
      report_amount: '0.00',
      actual_amount: '0.00',
      difference: '0.00',
      difference_rate: '0.00'
    },
    monthlyTrend: [],
    categoryStats: [],
    loading: true
  },

  onLoad() {
    this.loadData();
  },

  onShow() {
    this.loadData();
  },

  getMonthRange(monthOffset) {
    const now = new Date();
    let year = now.getFullYear();
    let month = now.getMonth() + 1 - monthOffset;
    if (month <= 0) { year -= 1; month += 12; }
    const startDate = `${year}-${String(month).padStart(2, '0')}-01`;
    const lastDay = new Date(year, month, 0).getDate();
    const endDate = `${year}-${String(month).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;
    const displayMonth = `${year}年${month}月`;
    return { startDate, endDate, displayMonth };
  },

  onSwitchMonth(e) {
    const offset = parseInt(e.currentTarget.dataset.offset);
    if (offset === this.data.currentMonthOffset) return;
    this.setData({ currentMonthOffset: offset });
    this.loadData();
  },

  async loadData() {
    this.setData({ loading: true });
    try {
      const { startDate, endDate, displayMonth } = this.getMonthRange(this.data.currentMonthOffset);
      const res = await cloud.callFunctionQuiet({
        name: 'report/getStorePurchaseStats',
        data: { startDate, endDate }
      });

      if (res.code === 0 && res.data) {
        const data = res.data;
        this.setData({
          displayMonth,
          summary: {
            ...data.summary,
            report_amount: data.summary.report_amount.toFixed(2),
            actual_amount: data.summary.actual_amount.toFixed(2),
            difference: data.summary.difference.toFixed(2),
            difference_rate: data.summary.difference_rate
          },
          monthlyTrend: data.monthly_trend || [],
          categoryStats: data.category_stats || [],
          loading: false
        });
      } else {
        this.setData({ loading: false });
      }
    } catch (err) {
      console.error('Load store report error:', err);
      this.setData({ loading: false });
    }
  }
});
