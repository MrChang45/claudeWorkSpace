/**
 * @fileOverview 审核岗首页（审核工作台）
 * @description 审核工作台：统计概览 + 待审核列表 + 快速审核
 */

const cloud = require('../../../libs/cloudcall');

Page({
  data: {
    userInfo: null,
    greeting: '',
    currentDate: '',
    currentMonthOffset: 0,
    displayMonth: '',
    stats: {
      totalAmount: '0.00',
      totalCount: 0,
      pendingCount: 0,
      approvedCount: 0,
      rejectedCount: 0,
      purchasingCount: 0
    },
    pendingList: [],
    loading: true,
    showRejectModal: false,
    rejectingId: '',
    rejectReason: ''
  },

  onLoad() {
    this.initUserInfo();
    this.initDate();
  },

  onShow() {
    this.initUserInfo();
    this.loadStats();
    this.loadData();
  },

  initUserInfo() {
    const app = getApp();
    let userInfo = app.globalData.userInfo;
    if (!userInfo) {
      userInfo = wx.getStorageSync('userInfo');
      if (userInfo) app.globalData.userInfo = userInfo;
    }
    this.setData({ userInfo: userInfo || {} });
  },

  initDate() {
    const now = new Date();
    const year = now.getFullYear();
    const month = now.getMonth() + 1;
    const date = now.getDate();
    const hour = now.getHours();

    let greeting = '您好';
    if (hour >= 6 && hour < 12) greeting = '早上好';
    else if (hour >= 12 && hour < 14) greeting = '中午好';
    else if (hour >= 14 && hour < 18) greeting = '下午好';
    else greeting = '晚上好';

    const { displayMonth } = this.getMonthRange(this.data.currentMonthOffset);
    this.setData({
      greeting,
      currentDate: `${year}-${String(month).padStart(2, '0')}-${String(date).padStart(2, '0')}`,
      displayMonth
    });
  },

  onSwitchMonth(e) {
    const offset = parseInt(e.currentTarget.dataset.offset);
    if (offset === this.data.currentMonthOffset) return;
    this.setData({ currentMonthOffset: offset });
    this.loadStats();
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

  /**
   * 加载审核统计（受月份筛选）
   */
  async loadStats() {
    try {
      const { startDate, endDate, displayMonth } = this.getMonthRange(this.data.currentMonthOffset);
      let allOrders = [];
      let page = 1;
      const pageSize = 100;
      let hasMore = true;

      while (hasMore) {
        const res = await cloud.callFunctionQuiet({
          name: 'audit/getAuditOrdersWithStatus',
          data: { status: '', page, pageSize, startDate, endDate }
        });

        if (res.code === 0 && res.data) {
          const list = res.data.list || [];
          allOrders = allOrders.concat(list);
          hasMore = list.length >= pageSize;
          page++;
        } else {
          hasMore = false;
        }
      }

      if (allOrders.length > 0 || page === 2) {
        let totalAmount = 0;
        let pendingCount = 0;
        let approvedCount = 0;
        let rejectedCount = 0;
        let purchasingCount = 0;

        allOrders.forEach(order => {
          totalAmount += parseFloat(order.report_amount || 0);
          switch (order.status) {
            case 'PENDING_AUDIT': pendingCount++; break;
            case 'APPROVED': approvedCount++; break;
            case 'REJECTED': rejectedCount++; break;
            case 'PURCHASING': purchasingCount++; break;
          }
        });

        this.setData({
          displayMonth,
          stats: {
            totalAmount: totalAmount.toFixed(2),
            totalCount: allOrders.length,
            pendingCount,
            approvedCount,
            rejectedCount,
            purchasingCount
          }
        });
      }
    } catch (err) {
      console.error('Load stats error:', err);
    }
  },

  /**
   * 加载待审核列表
   */
  async loadData() {
    this.setData({ loading: true });
    try {
      const res = await cloud.callFunctionQuiet({
        name: 'audit/getAuditOrdersWithStatus',
        data: { status: 'PENDING_AUDIT', pageSize: 50 }
      });

      if (res.code === 0 && res.data) {
        const list = (res.data.list || []).map(order => {
          const d = new Date(order.created_at);
          order.created_at = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
          if (order.report_amount && typeof order.report_amount === 'number') {
            order.report_amount = order.report_amount.toFixed(2);
          }
          return order;
        });
        this.setData({ pendingList: list, loading: false });
      } else {
        this.setData({ loading: false });
      }
    } catch (err) {
      console.error('Load auditor data error:', err);
      this.setData({ loading: false });
    }
  },

  onApprove(e) {
    const id = e.currentTarget.dataset.id;
    wx.showModal({
      title: '确认审核',
      content: '确定通过该采购申请？',
      success: async (res) => {
        if (res.confirm) {
          await this.doAudit(id, 'APPROVE', '');
        }
      }
    });
  },

  onReject(e) {
    const id = e.currentTarget.dataset.id;
    this.setData({ showRejectModal: true, rejectingId: id, rejectReason: '' });
  },

  onCloseRejectModal() {
    this.setData({ showRejectModal: false, rejectingId: '', rejectReason: '' });
  },

  onRejectReasonInput(e) {
    this.setData({ rejectReason: e.detail.value });
  },

  onConfirmReject() {
    const reason = this.data.rejectReason;
    if (!reason) {
      wx.showToast({ title: '请输入驳回原因', icon: 'none' });
      return;
    }
    this.doAudit(this.data.rejectingId, 'REJECT', reason);
    this.onCloseRejectModal();
  },

  async doAudit(id, action, rejectReason) {
    try {
      const res = await cloud.callFunctionQuiet({
        name: 'audit/auditOrder',
        data: { orderId: id, action, rejectReason }
      });

      if (res.code === 0) {
        wx.showToast({ title: action === 'APPROVE' ? '已通过' : '已驳回', icon: 'success' });
        this.loadData();
        this.loadStats();
      } else {
        wx.showToast({ title: res.message || '操作失败',