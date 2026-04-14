/**
 * @fileOverview 老板数据看板页面
 * @description 老板全局采购数据大盘，含今日概况、本月采购、年度趋势
 */

const cloud = require('../../../libs/cloudcall');

Page({
  data: {
    today: {
      new_orders: 0,
      pending_audit: 0,
      pending_purchase: 0
    },
    month: {
      report_amount: '0.00',
      actual_amount: '0.00',
      pending_amount: '0.00',
      order_count: 0
    },
    yearTrend: [],
    loading: true
  },

  onLoad() {
    this.loadData();
  },

  onShow() {
    this.loadData();
  },

  async loadData() {
    this.setData({ loading: true });
    try {
      const res = await cloud.callFunctionQuiet({
        name: 'report/getBossDashboard'
      });

      if (res.code === 0 && res.data) {
        const data = res.data;
        this.setData({
          today: data.today || {},
          month: {
            report_amount: (data.month.report_amount || 0).toFixed(2),
            actual_amount: (data.month.actual_amount || 0).toFixed(2),
            pending_amount: (data.month.pending_amount || 0).toFixed(2),
            order_count: data.month.order_count || 0
          },
          yearTrend: data.year_trend || [],
          loading: false
        });
      } else {
        this.setData({ loading: false });
      }
    } catch (err) {
      console.error('Load dashboard error:', err);
      this.setData({ loading: false });
    }
  }
});
