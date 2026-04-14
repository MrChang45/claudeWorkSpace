/**
 * @fileOverview 审核页
 * @description 合并待审核+审核历史，支持状态筛选+时间筛选
 */

const cloud = require('../../../libs/cloudcall');

Page({
  data: {
    // 状态筛选
    statusTabs: [
      { key: 'PENDING_AUDIT', label: '待审核' },
      { key: 'APPROVED', label: '已通过' },
      { key: 'REJECTED', label: '已驳回' },
      { key: 'PURCHASING', label: '采购中' },
      { key: 'PENDING_DELIVERY', label: '待到货' },
      { key: 'DELIVERED', label: '已到货' }
    ],
    selectedStatus: 'PENDING_AUDIT',

    // 时间筛选
    quickDates: [
      { key: 'today', label: '今日' },
      { key: 'week', label: '本周' },
      { key: 'month', label: '本月' },
      { key: 'custom', label: '自定义' }
    ],
    selectedQuickDate: '',
    startDate: '',
    endDate: '',
    displayDateLabel: '',
    showDatePanel: false,

    // 列表数据
    orders: [],
    page: 1,
    pageSize: 20,
    hasMore: true,
    loading: false,

    // 统计
    summary: {
      total: 0,
      pendingCount: 0,
      approvedCount: 0,
      rejectedCount: 0
    },

    statusText: {
      PENDING_AUDIT: '待审核',
      APPROVED: '已通过',
      REJECTED: '已驳回',
      PURCHASING: '采购中',
      PENDING_DELIVERY: '待到货',
      DELIVERED: '已到货'
    }
  },

  onLoad(options) {
    if (options && options.status) {
      this.setData({ selectedStatus: options.status });
    }
    // 默认本月
    this.onQuickDate({ currentTarget: { dataset: { key: 'month' } } });
    this._firstShow = true;
  },

  onShow() {
    if (this._firstShow) {
      this._firstShow = false;
      return;
    }
    const app = getApp();
    const filterStatus = app.globalData.auditListFilterStatus;
    if (filterStatus !== undefined) {
      this.setData({ selectedStatus: filterStatus });
      delete app.globalData.auditListFilterStatus;
    }
    this.refreshData();
  },

  /**
   * 状态Tab切换
   */
  onStatusTab(e) {
    const status = e.currentTarget.dataset.key;
    this.setData({ selectedStatus: status, page: 1, orders: [], hasMore: true });
    this.loadData();
  },

  /**
   * 快捷日期选择
   */
  onQuickDate(e) {
    const key = e.currentTarget ? e.currentTarget.dataset.key : e;
    const now = new Date();
    let startDate = '';
    let endDate = '';
    let label = '';

    if (key === 'today') {
      const ds = this.formatDate(now);
      startDate = ds;
      endDate = ds;
      label = '今日';
    } else if (key === 'week') {
      // 本周一到今天
      const day = now.getDay() || 7;
      const monday = new Date(now);
      monday.setDate(now.getDate() - day + 1);
      startDate = this.formatDate(monday);
      endDate = this.formatDate(now);
      label = '本周';
    } else if (key === 'month') {
      const y = now.getFullYear();
      const m = now.getMonth() + 1;
      startDate = `${y}-${String(m).padStart(2, '0')}-01`;
      endDate = this.formatDate(now);
      label = `${y}年${m}月`;
    } else if (key === 'custom') {
      this.setData({ showDatePanel: true });
      return;
    }

    this.setData({
      selectedQuickDate: key,
      startDate,
      endDate,
      displayDateLabel: label,
      showDatePanel: key === 'custom',
      page: 1,
      orders: [],
      hasMore: true
    });
    this.loadData();
  },

  /**
   * 关闭日期面板
   */
  onCloseDatePanel() {
    this.setData({ showDatePanel: false });
  },

  /**
   * 自定义开始日期
   */
  onStartDateChange(e) {
    this.setData({ startDate: e.detail.value });
  },

  /**
   * 自定义结束日期
   */
  onEndDateChange(e) {
    this.setData({ endDate: e.detail.value });
  },

  /**
   * 确认自定义日期
   */
  onConfirmCustomDate() {
    const { startDate, endDate } = this.data;
    if (!startDate || !endDate) {
      wx.showToast({ title: '请选择完整日期范围', icon: 'none' });
      return;
    }
    if (startDate > endDate) {
      wx.showToast({ title: '开始日期不能晚于结束日期', icon: 'none' });
      return;
    }
    this.setData({
      displayDateLabel: `${startDate} 至 ${endDate}`,
      showDatePanel: false,
      page: 1,
      orders: [],
      hasMore: true
    });
    this.loadData();
  },

  /**
   * 清除时间筛选
   */
  onClearDateFilter() {
    this.setData({
      selectedQuickDate: '',
      startDate: '',
      endDate: '',
      displayDateLabel: '',
      showDatePanel: false,
      page: 1,
      orders: [],
      hasMore: true
    });
    this.loadData();
  },

  /**
   * 刷新数据
   */
  refreshData() {
    this.setData({ page: 1, orders: [], hasMore: true });
    this.loadData();
    this.loadSummary();
  },

  /**
   * 加载统计数据
   */
  async loadSummary() {
    try {
      const { startDate, endDate } = this.data;
      const params = { status: '', page: 1, pageSize: 100 };
      if (startDate && endDate) {
        params.startDate = startDate;
        params.endDate = endDate;
      }

      let allOrders = [];
      let page = 1;
      let hasMore = true;

      while (hasMore) {
        params.page = page;
        const res = await cloud.callFunctionQuiet({
          name: 'audit/getAuditOrdersWithStatus',
          data: params
        });

        if (res.code === 0 && res.data) {
          const list = res.data.list || [];
          allOrders = allOrders.concat(list);
          hasMore = list.length >= 100;
          page++;
        } else {
          hasMore = false;
        }
      }

      let pendingCount = 0, approvedCount = 0, rejectedCount = 0;
      allOrders.forEach(o => {
        if (o.status === 'PENDING_AUDIT') pendingCount++;
        else if (o.status === 'APPROVED' || o.status === 'PURCHASING' || o.status === 'PENDING_DELIVERY' || o.status === 'DELIVERED') approvedCount++;
        else if (o.status === 'REJECTED') rejectedCount++;
      });

      this.setData({
        summary: {
          total: allOrders.length,
          pendingCount,
          approvedCount,
          rejectedCount
        }
      });
    } catch (err) {
      console.error('Load summary error:', err);
    }
  },

  /**
   * 加载列表数据
   */
  async loadData() {
    if (this.data.loading || !this.data.hasMore) return;

    this.setData({ loading: true });

    try {
      const params = {
        status: this.data.selectedStatus,
        page: this.data.page,
        pageSize: this.data.pageSize
      };

      if (this.data.startDate && this.data.endDate) {
        params.startDate = this.data.startDate;
        params.endDate = this.data.endDate;
      }

      const res = await cloud.callFunctionQuiet({
        name: 'audit/getAuditOrdersWithStatus',
        data: params
      });

      if (res.code === 0 && res.data) {
        const list = (res.data.list || []).map(order => {
          const d = new Date(order.created_at);
          return {
            ...order,
            created_at: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`,
            report_amount: (order.report_amount && typeof order.report_amount === 'number') ? order.report_amount.toFixed(2) : order.report_amount
          };
        });

        this.setData({
          orders: this.data.page === 1 ? list : [...this.data.orders, ...list],
          hasMore: list.length >= this.data.pageSize,
          page: this.data.page + 1,
          loading: false
        });
      } else {
        this.setData({ loading: false });
      }
    } catch (err) {
      console.error('Load audit list error:', err);
      this.setData({ loading: false });
    }
  },

  /**
   * 加载更多
   */
  onLoadMore() {
    if (this.data.hasMore && !this.data.loading) {
      this.loadData();
    }
  },

  /**
   * 点击订单卡片
   */
  onItemTap(e) {
    const id = e.currentTarget.dataset.id;
    wx.navigateTo({
      url: `/pages/auditor/audit-detail/index?id=${id}`
    });
  },

  /**
   * 格式化日期为 YYYY-MM-DD
   */
  formatDate(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
});
