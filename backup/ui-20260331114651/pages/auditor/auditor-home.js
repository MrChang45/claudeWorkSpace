/**
 * @fileOverview 审核岗首页
 * @description 审核工作台，突出待审批数据
 */

const cloud = require('../../libs/cloudcall');

Page({
  data: {
    currentDate: '',
    today: {
      pending: 0,
      approved: 0,
      rejected: 0,
      amount: '0.00'
    },
    compare: {
      yoy: '0%',
      yoyClass: '',
      yoyLabel: '较昨日',
      qoq: '0%',
      qoqClass: '',
      qoqLabel: '较昨日'
    },
    pendingList: [],
    loading: true,
    showRejectModal: false,
    rejectingId: '',
    rejectReason: ''
  },

  onLoad() {
    this.initDate();
    this.loadData();
  },

  onShow() {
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
   * 加载数据
   */
  async loadData() {
    this.setData({ loading: true });

    try {
      // 加载待审核列表
      const res = await cloud.callFunctionQuiet({
        name: 'audit/getPendingAuditOrders',
        data: { pageSize: 50 }
      });

      if (res.code === 0 && res.data) {
        const list = (res.data.list || []).map(order => {
          // 简化时间显示
          const d = new Date(order.created_at);
          const hour = String(d.getHours()).padStart(2, '0');
          const minute = String(d.getMinutes()).padStart(2, '0');

          return {
            ...order,
            report_amount: (order.report_amount || 0).toFixed(2),
            created_at: `${hour}:${minute}`,
            items: order.items ? order.items.slice(0, 3).map(i => i.product_name) : []
          };
        });

        // 计算今日审核金额
        let todayAmount = 0;
        list.forEach(o => todayAmount += parseFloat(o.report_amount));

        this.setData({
          pendingList: list,
          today: {
            pending: list.length,
            approved: 0,
            rejected: 0,
            amount: todayAmount.toFixed(2)
          },
          loading: false
        });

        // 加载今日已审核数据
        await this.loadTodayAudit();
        // 计算同比环比
        this.calculateCompare();
      }
    } catch (err) {
      console.error('Load auditor data error:', err);
      this.setData({ loading: false });
    }
  },

  /**
   * 加载今日已审核数据
   */
  async loadTodayAudit() {
    const today = new Date();
    const dateStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;

    try {
      const res = await cloud.callFunctionQuiet({
        name: 'audit/getAuditHistory',
        data: {}
      });

      // 简化处理，实际应该按日期筛选
      if (res.code === 0 && res.data) {
        const todayItems = (res.data || []).filter(log => {
          if (!log.created_at) return false;
          const logDate = new Date(log.created_at);
          return logDate.toDateString() === today.toDateString();
        });

        const approved = todayItems.filter(l => l.action === 'APPROVE').length;
        const rejected = todayItems.filter(l => l.action === 'REJECT').length;

        this.setData({
          'today.approved': approved,
          'today.rejected': rejected
        });
      }
    } catch (err) {
      console.error('Load audit history error:', err);
    }
  },

  /**
   * 计算同比环比
   */
  calculateCompare() {
    // 简化实现，实际应该从云函数获取昨日数据
    const pending = this.data.today.pending;

    // 模拟数据
    let yoyValue = 0;
    let qoqValue = 0;

    if (pending > 0) {
      yoyValue = Math.random() * 20 - 10; // -10% 到 +10%
      qoqValue = Math.random() * 15 - 5;  // -5% 到 +10%
    }

    const yoyClass = yoyValue >= 0 ? 'success' : 'danger';
    const qoqClass = qoqValue >= 0 ? 'success' : 'danger';

    this.setData({
      compare: {
        yoy: `${yoyValue >= 0 ? '+' : ''}${yoyValue.toFixed(1)}%`,
        yoyClass,
        yoyLabel: '较昨日',
        qoq: `${qoqValue >= 0 ? '+' : ''}${qoqValue.toFixed(1)}%`,
        qoqClass,
        qoqLabel: '较上日'
      }
    });
  },

  /**
   * 通过审核
   */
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

  /**
   * 点击驳回
   */
  onReject(e) {
    const id = e.currentTarget.dataset.id;
    this.setData({
      showRejectModal: true,
      rejectingId: id,
      rejectReason: ''
    });
  },

  /**
   * 关闭驳回弹窗
   */
  onCloseRejectModal() {
    this.setData({
      showRejectModal: false,
      rejectingId: '',
      rejectReason: ''
    });
  },

  /**
   * 驳回原因输入
   */
  onRejectReasonInput(e) {
    this.setData({ rejectReason: e.detail.value });
  },

  /**
   * 确认驳回
   */
  onConfirmReject() {
    if (!this.data.rejectReason) {
      wx.showToast({ title: '请输入驳回原因', icon: 'none' });
      return;
    }

    this.doAudit(this.data.rejectingId, 'REJECT', this.data.rejectReason);
    this.onCloseRejectModal();
  },

  /**
   * 执行审核
   */
  async doAudit(id, action, rejectReason) {
    try {
      const res = await cloud.callFunctionQuiet({
        name: 'audit/auditOrder',
        data: {
          orderId: id,
          action,
          rejectReason
        }
      });

      if (res.code === 0) {
        wx.showToast({
          title: action === 'APPROVE' ? '已通过' : '已驳回',
          icon: 'success'
        });

        // 从列表移除
        this.setData({
          pendingList: this.data.pendingList.filter(item => item._id !== id)
        });

        // 更新计数
        if (action === 'APPROVE') {
          this.setData({ 'today.approved': this.data.today.approved + 1 });
        } else {
          this.setData({ 'today.rejected': this.data.today.rejected + 1 });
        }
      } else {
        wx.showToast({ title: res.message || '操作失败', icon: 'none' });
      }
    } catch (err) {
      console.error('Audit error:', err);
      wx.showToast({ title: '操作失败', icon: 'none' });
    }
  },

  /**
   * 阻止事件冒泡
   */
  stopPropagation() {}
});
