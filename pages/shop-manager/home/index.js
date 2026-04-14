/**
 * @fileOverview 店长首页
 * @description 门店店长工作台，支持本月/上月筛选
 */

const cloud = require('../../../libs/cloudcall');

Page({
  data: {
    storeName: '门店',
    currentDate: '',
    selectedMonth: 'current', // 'current' 或 'last'
    monthLabel: '本月',
    status: {
      total: 0,
      pending_audit: 0,
      approved: 0,
      rejected: 0
    },
    month: {
      report_amount: '0.00',
      actual_amount: '0.00'
    },
    recentOrders: [],
    statusText: {
      PENDING_AUDIT: '待审核',
      APPROVED: '待采购',
      REJECTED: '已驳回',
      PURCHASING: '采购中',
      PENDING_DELIVERY: '待到货',
      DELIVERED: '已到货'
    },
    loading: true,
    _firstShow: true  // 防止onLoad和onShow重复加载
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

  onShow() {
    // 首次进入时onLoad已加载数据，跳过
    if (this.data._firstShow) {
      this.setData({ _firstShow: false });
      return;
    }
    this.loadData();
  },

  /**
   * 初始化日期
   */
  initDate() {
    const now = new Date();
    const dateStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    this.setData({ currentDate: dateStr });
  },

  /**
   * 月份切换
   */
  onMonthChange(e) {
    const month = e.currentTarget.dataset.month;
    this.setData({ 
      selectedMonth: month,
      monthLabel: month === 'current' ? '本月' : '上月'
    });
    this.loadData();
  },

  /**
   * 获取月份日期范围
   */
  getMonthDateRange(monthType) {
    const now = new Date();
    let year, month;

    if (monthType === 'current') {
      year = now.getFullYear();
      month = now.getMonth();
    } else {
      // 上月
      year = now.getMonth() === 0 ? now.getFullYear() - 1 : now.getFullYear();
      month = now.getMonth() === 0 ? 11 : now.getMonth() - 1;
    }

    const startDate = new Date(year, month, 1);
    const endDate = new Date(year, month + 1, 0, 23, 59, 59, 999);

    return {
      startDate: `${year}-${String(month + 1).padStart(2, '0')}-01`,
      endDate: `${year}-${String(month + 1).padStart(2, '0')}-${String(new Date(year, month + 1, 0).getDate()).padStart(2, '0')}`
    };
  },

  /**
   * 加载数据
   */
  async loadData() {
    this.setData({ loading: true });

    try {
      // 获取选中月份的时间范围
      const { startDate, endDate } = this.getMonthDateRange(this.data.selectedMonth);

      const res = await cloud.callFunctionQuiet({
        name: 'report/getStorePurchaseStats',
        data: { startDate, endDate }
      });

      if (res.code === 0 && res.data) {
        const { summary } = res.data;

        const reportAmt = summary.report_amount || 0;
        const actualAmt = summary.actual_amount || 0;

        this.setData({
          status: {
            total: summary.total_orders || 0,
            pending_audit: summary.pending_audit || 0,
            approved: summary.approved || 0,
            rejected: summary.rejected || 0
          },
          month: {
            report_amount: reportAmt.toFixed(2),
            actual_amount: actualAmt.toFixed(2)
          }
        });
      }

    } catch (err) {
      console.error('Load shop home error:', err);
    } finally {
      this.setData({ loading: false });
    }
    this.loadRecentOrders();
  },

  /**
   * 加载本门店最近提报（最新3条）
   */
  async loadRecentOrders() {
    try {
      const res = await cloud.callFunctionQuiet({
        name: 'purchase/getMyPurchaseOrders',
        data: { pageSize: 3 }
      });

      if (res.code === 0 && res.data) {
        const list = (res.data.list || []).map(order => {
          if (order.created_at) {
            const d = new Date(order.created_at);
            order.created_at = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
          }
          return order;
        });
        this.setData({ recentOrders: list });
      }
    } catch (err) {
      console.error('Load recent orders error:', err);
    }
  },

  /**
   * 跳转订单详情
   */
  goToOrderDetail(e) {
    const id = e.currentTarget.dataset.id;
    wx.navigateTo({ url: `/pages/shop-manager/order-detail/index?id=${id}` });
  }
});
