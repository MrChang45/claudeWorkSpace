/**
 * @fileOverview 店长数据报表页
 * @description 本门店采购统计
 */

const cloud = require('../../../libs/cloudcall');

Page({
  data: {
    storeName: '门店',
    startDate: '',
    endDate: '',
    summary: {
      total_orders: 0,
      report_amount: '0.00',
      actual_amount: '0.00',
      difference: '0.00',
      difference_rate: '0%',
      diffClass: ''
    },
    monthlyTrend: [],
    categoryStats: [],
    recentOrders: [],
    loading: true
  },

  onLoad() {
    const app = getApp();
    const userInfo = app.globalData.userInfo;
    if (userInfo && userInfo.storeName) {
      this.setData({ storeName: userInfo.storeName });
    }
    this.initDate();
    this.loadData();
  },

  /**
   * 初始化日期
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
   * 加载数据
   */
  async loadData() {
    this.setData({ loading: true });

    try {
      const res = await cloud.callFunctionQuiet({
        name: 'report/getStorePurchaseStats',
        data: {
          startDate: this.data.startDate,
          endDate: this.data.endDate
        }
      });

      if (res.code === 0 && res.data) {
        const { summary, monthly_trend, category_stats } = res.data;

        // 计算差异
        const diff = (summary.actual_amount || 0) - (summary.report_amount || 0);
        const diffRate = summary.difference_rate || 0;

        // 处理月度趋势
        const maxAmt = Math.max(summary.report_amount || 0, summary.actual_amount || 0) || 10000;
        const trend = (monthly_trend || []).map(item => ({
          ...item,
          monthShort: item.month.split('-')[1] + '月',
          reportHeight: Math.max((item.report_amount / maxAmt) * 100, 5),
          actualHeight: Math.max((item.actual_amount / maxAmt) * 100, 5)
        }));

        // 处理类别统计
        const maxCatAmt = Math.max(...(category_stats || []).map(c => c.actual_amount), 1);
        const categories = (category_stats || []).map(item => ({
          ...item,
          actual_amount: (item.actual_amount || 0).toFixed(2),
          percent: Math.max((item.actual_amount / maxCatAmt) * 100, 5)
        }));

        this.setData({
          summary: {
            total_orders: summary.total_orders || 0,
            report_amount: ((summary.report_amount || 0)).toFixed(2),
            actual_amount: ((summary.actual_amount || 0)).toFixed(2),
            difference: `${diff >= 0 ? '+' : ''}¥${(diff / 100).toFixed(2)}`,
            difference_rate: `${diffRate >= 0 ? '+' : ''}${diffRate}%`,
            diffClass: diff >= 0 ? 'success' : 'danger'
          },
          monthlyTrend: trend,
          categoryStats: categories,
          loading: false
        });
      }

      // 加载订单明细
      await this.loadOrders();

    } catch (err) {
      console.error('Load report error:', err);
      this.setData({ loading: false });
    }
  },

  /**
   * 加载订单明细
   */
  async loadOrders() {
    try {
      const res = await cloud.callFunctionQuiet({
        name: 'purchase/getMyPurchaseOrders',
        data: {
          pageSize: 20,
          startDate: this.data.startDate,
          endDate: this.data.endDate
        }
      });

      if (res.code === 0 && res.data) {
        const orders = (res.data.list || []).map(order => ({
          ...order,
          report_amount: ((order.report_amount || 0) / 100).toFixed(2),
          created_at: this.formatDate(order.created_at),
          statusText: this.getStatusText(order.status)
        }));

        this.setData({ recentOrders: orders });
      }
    } catch (err) {
      console.error('Load orders error:', err);
    }
  },

  /**
   * 格式化日期
   */
  formatDate(date) {
    if (!date) return '';
    const d = new Date(date);
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${month}-${day}`;
  },

  /**
   * 状态文本
   */
  getStatusText(status) {
    const map = {
      'PENDING_AUDIT': '待审核',
      'APPROVED': '待采购',
      'REJECTED': '已驳回',
      'PURCHASING': '采购中',
      'PENDING_DELIVERY': '待到货',
      'DELIVERED': '已到货'
    };
    return map[status] || status;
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
   * 点击订单
   */
  onOrderTap(e) {
    wx.navigateTo({
      url: `/pages/shop-manager/order-detail/index?id=${e.currentTarget.dataset.id}`
    });
  }
});
