/**
 * @fileOverview 老板门店详情页
 * @description 门店采购统计详情
 */

const cloud = require('../../../libs/cloudcall');

Page({
  data: {
    storeId: '',
    storeName: '',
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

  onLoad(options) {
    if (options.storeId) {
      this.setData({ storeId: options.storeId });
    }
    if (options.storeName) {
      this.setData({ storeName: decodeURIComponent(options.storeName) });
    }
    this.loadData();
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
          storeId: this.data.storeId || undefined,
          startDate: this.data.startDate || undefined,
          endDate: this.data.endDate || undefined
        }
      });

      if (res.code === 0 && res.data) {
        const { store_name, summary, monthly_trend, category_stats } = res.data;

        // 更新门店名称
        if (store_name && !this.data.storeName) {
          this.setData({ storeName: store_name });
        }

        // 处理月度趋势
        const trend = (monthly_trend || []).map(item => {
          const maxVal = Math.max(summary.report_amount, summary.actual_amount) || 10000;
          return {
            ...item,
            monthShort: item.month.split('-')[1] + '月',
            reportHeight: Math.max((item.report_amount / maxVal) * 100, 5),
            actualHeight: Math.max((item.actual_amount / maxVal) * 100, 5)
          };
        });

        // 处理类别统计
        const categories = (category_stats || []).map(item => ({
          ...item,
          actual_amount: item.actual_amount.toFixed(2),
          proportion: item.proportion || 0
        }));

        // 计算差异
        const diff = (summary.actual_amount || 0) - (summary.report_amount || 0);
        const diffRate = summary.difference_rate || 0;

        this.setData({
          summary: {
            total_orders: summary.total_orders || 0,
            report_amount: ((summary.report_amount || 0)).toFixed(2),
            actual_amount: ((summary.actual_amount || 0)).toFixed(2),
            difference: `${diff >= 0 ? '+' : ''}¥${diff.toFixed(2)}`,
            difference_rate: `${diffRate >= 0 ? '+' : ''}${diffRate}%`,
            diffClass: diff >= 0 ? 'success' : 'danger'
          },
          monthlyTrend: trend,
          categoryStats: categories,
          loading: false
        });
      }
    } catch (err) {
      console.error('Load store detail error:', err);
      this.setData({ loading: false });
    }
  },

  /**
   * 状态文本映射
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
  }
});
