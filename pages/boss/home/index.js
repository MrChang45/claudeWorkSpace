/**
 * @fileOverview 老板首页
 * @description 数据大盘，图标可视化
 */

const cloud = require('../../../libs/cloudcall');

Page({
  data: {
    currentDate: '',
    currentMonth: '',
    today: {
      new_orders: 0,
      pending_audit: 0,
      approved: 0,
      pending_purchase: 0
    },
    month: {
      report_amount: '0.00',
      actual_amount: '0.00',
      pending_amount: '0.00'
    },
    diffRate: '0%',
    diffRateClass: '',
    trendData: [],
    loading: true
  },

  onLoad() {
    this.initDate();
    this.loadData();
  },

  onShow() {
    // 每次显示时刷新数据
    this.loadData();
  },

  /**
   * 初始化日期
   */
  initDate() {
    const now = new Date();
    const dateStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    const monthStr = `${now.getFullYear()}年${now.getMonth() + 1}月`;
    this.setData({
      currentDate: dateStr,
      currentMonth: monthStr
    });
  },

  /**
   * 加载数据
   */
  async loadData() {
    this.setData({ loading: true });

    try {
      const res = await cloud.callFunctionQuiet({
        name: 'report/getBossDashboard',
        data: {}
      });

      if (res.code === 0 && res.data) {
        const { today, month, year_trend } = res.data;

        // 计算差异率
        const reportAmt = parseFloat(month.report_amount) || 0;
        const actualAmt = parseFloat(month.actual_amount) || 0;
        const diff = actualAmt - reportAmt;
        let diffRate = '0%';
        let diffRateClass = '';

        if (reportAmt > 0) {
          const rate = (diff / reportAmt * 100).toFixed(1);
          diffRate = `${rate}%`;
          diffRateClass = diff < 0 ? 'danger' : 'success';
        }

        // 处理趋势数据（取最近6个月）
        const trendData = (year_trend || []).slice(-6).map(item => {
          const maxVal = Math.max(reportAmt, actualAmt) || 10000;
          return {
            ...item,
            monthShort: item.month.split('-')[1] + '月',
            reportHeight: Math.max((item.report_amount / maxVal) * 100, 5),
            actualHeight: Math.max((item.actual_amount / maxVal) * 100, 5)
          };
        });

        this.setData({
          today: {
            new_orders: today.new_orders || 0,
            pending_audit: today.pending_audit || 0,
            approved: today.approved || 0,
            pending_purchase: today.pending_purchase || 0
          },
          month: {
            report_amount: (reportAmt / 100).toFixed(2),
            actual_amount: (actualAmt / 100).toFixed(2),
            pending_amount: ((month.pending_amount || 0) / 100).toFixed(2)
          },
          diffRate: diff >= 0 ? `+${diffRate}` : `-${diffRate}`,
          diffRateClass: diffRateClass,
          trendData,
          loading: false
        });
      }
    } catch (err) {
      console.error('Load boss dashboard error:', err);
      this.setData({ loading: false });
    }
  },

  /**
   * 跳转审批页面
   */
  goToApproval() {
    wx.reLaunch({ url: '/pages/boss/boss-approval' });
  },

  /**
   * 跳转报表页面
   */
  goToReport() {
    wx.reLaunch({ url: '/pages/boss/boss-report' });
  }
});
