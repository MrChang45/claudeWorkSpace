/**
 * @fileOverview 老板首页
 * @description 数据大盘 + 待审批快捷入口 + 本月统计 + 审批记录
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
      order_count: 0
    },
    diffRate: '0%',
    diffRateClass: '',
    trendData: [],
    recentAuditLogs: [],
    loading: true
  },

  onLoad() {
    this.initDate();
  },

  onShow() {
    this.loadData();
  },

  initDate() {
    const now = new Date();
    const dateStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    const monthStr = `${now.getFullYear()}年${now.getMonth() + 1}月`;
    this.setData({ currentDate: dateStr, currentMonth: monthStr });
  },

  async loadData() {
    this.setData({ loading: true });
    try {
      // 并行加载仪表盘和审批记录
      const [dashRes, auditRes] = await Promise.all([
        cloud.callFunctionQuiet({ name: 'report/getBossDashboard', data: {} }),
        cloud.callFunctionQuiet({ name: 'audit/getAuditHistory', data: { limit: 5 } })
      ]);

      if (dashRes.code === 0 && dashRes.data) {
        const { today, month, year_trend } = dashRes.data;

        const reportAmt = parseFloat(month.report_amount) || 0;
        const actualAmt = parseFloat(month.actual_amount) || 0;
        const orderCount = month.order_count || 0;
        const diff = actualAmt - reportAmt;
        let diffRate = '0%';
        let diffRateClass = '';
        if (reportAmt > 0) {
          const rate = (diff / reportAmt * 100).toFixed(1);
          diffRate = `${rate}%`;
          diffRateClass = diff < 0 ? 'danger' : 'success';
        }

        const maxVal = Math.max(reportAmt, actualAmt) || 10000;
        const trendData = (year_trend || []).slice(-6).map(item => ({
          ...item,
          monthShort: item.month.split('-')[1] + '月',
          reportHeight: Math.max((item.report_amount / maxVal) * 100, 5),
          actualHeight: Math.max((item.actual_amount / maxVal) * 100, 5)
        }));

        this.setData({
          today: {
            new_orders: today.new_orders || 0,
            pending_audit: today.pending_audit || 0,
            approved: today.approved || 0,
            pending_purchase: today.pending_purchase || 0
          },
          month: {
            report_amount: reportAmt.toFixed(2),
            actual_amount: actualAmt.toFixed(2),
            order_count: orderCount
          },
          diffRate: diff >= 0 ? `+${diffRate}` : `-${diffRate}`,
          diffRateClass,
          trendData,
          loading: false
        });
      }

      // 审批记录
      if (auditRes.code === 0 && auditRes.data) {
        const logs = (auditRes.data || []).slice(0, 5).map(log => ({
          ...log,
          created_at: this.formatDateTime(log.created_at),
          action_text: log.action === 'APPROVE' ? '通过' : (log.action === 'REJECT' ? '驳回' : log.action)
        }));
        this.setData({ recentAuditLogs: logs });
      }
    } catch (err) {
      console.error('Load boss dashboard error:', err);
      this.setData({ loading: false });
    }
  },

  formatDateTime(date) {
    if (!date) return '';
    const d = new Date(date);
    return `${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  },

  goToApproval() {
    wx.navigateTo({ url: '/pages/boss/approval/index' });
  },

  goToReport() {
    wx.navigateTo({ url: '/pages/boss/report/index' });
  }
});
