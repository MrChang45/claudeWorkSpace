/**
 * @fileOverview 审核历史页面
 * @description 审核岗查看审核历史记录
 */

const cloud = require('../../../libs/cloudcall');

Page({
  data: {
    selectedFilter: '',
    historyList: [],
    summary: {
      todayTotal: 0,
      todayApproved: 0,
      todayRejected: 0
    },
    loading: true
  },

  onLoad() {
    this.loadData();
  },

  onShow() {
    this.loadData();
  },

  /**
   * 加载数据
   */
  async loadData() {
    this.setData({ loading: true });

    try {
      const res = await cloud.callFunctionQuiet({
        name: 'audit/getAuditHistory',
        data: {}
      });

      if (res.code === 0 && res.data) {
        const list = (res.data || []).map(item => ({
          ...item,
          actionText: item.action === 'APPROVE' ? '通过' : '驳回',
          audit_time: this.formatDateTime(item.created_at)
        }));

        // 按时间倒序
        list.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));

        // 今日统计
        const today = new Date();
        const todayItems = list.filter(item => {
          const itemDate = new Date(item.created_at);
          return itemDate.toDateString() === today.toDateString();
        });

        const summary = {
          todayTotal: todayItems.length,
          todayApproved: todayItems.filter(i => i.action === 'APPROVE').length,
          todayRejected: todayItems.filter(i => i.action === 'REJECT').length
        };

        // 保存全量数据
        this._allList = list;

        // 应用筛选
        let filteredList = list;
        if (this.data.selectedFilter) {
          filteredList = list.filter(item => item.action === this.data.selectedFilter);
        }

        this.setData({
          historyList: filteredList,
          summary,
          loading: false
        });
      }
    } catch (err) {
      console.error('Load audit history error:', err);
      this.setData({ loading: false });
    }
  },

  /**
   * 格式化日期时间
   */
  formatDateTime(date) {
    if (!date) return '';
    const d = new Date(date);
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    const hour = String(d.getHours()).padStart(2, '0');
    const minute = String(d.getMinutes()).padStart(2, '0');
    return `${month}-${day} ${hour}:${minute}`;
  },

  /**
   * 筛选变化
   */
  onFilterChange(e) {
    const filter = e.currentTarget.dataset.filter;
    this.setData({ selectedFilter: filter });
    this.applyFilter();
  },

  /**
   * 应用筛选（不重新请求，从全量数据筛选）
   */
  applyFilter() {
    let filteredList = this._allList || [];
    if (this.data.selectedFilter) {
      filteredList = filteredList.filter(item => item.action === this.data.selectedFilter);
    }
    this.setData({ historyList: filteredList });
  },
});
