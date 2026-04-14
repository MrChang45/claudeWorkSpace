/**
 * @fileOverview 老板审批页面
 * @description 待审批 + 审批记录双Tab，紫色主题
 */

const cloud = require('../../../libs/cloudcall');

Page({
  data: {
    activeTab: 'pending', // pending=待审批, history=审批记录
    storeOptions: [],
    selectedStoreId: '',
    selectedStoreName: '全部门店',

    // 待审批
    pendingList: [],
    pendingLoading: false,

    // 审批记录
    historyList: [],
    historyLoading: false,
    historyPage: 1,
    historyHasMore: true,

    // 统计
    pendingCount: 0,
    approvedCount: 0,
    rejectedCount: 0
  },

  onLoad() {
    this.loadStores();
  },

  onShow() {
    this.loadPendingOrders();
    if (this.data.activeTab === 'history') {
      this.resetAndLoadHistory();
    }
    this.loadAuditStats();
  },

  /**
   * 切换Tab
   */
  onTabChange(e) {
    const tab = e.currentTarget.dataset.tab;
    if (tab === this.data.activeTab) return;
    this.setData({ activeTab: tab });
    if (tab === 'history' && this.data.historyList.length === 0) {
      this.resetAndLoadHistory();
    }
  },

  /**
   * 加载门店列表
   */
  async loadStores() {
    try {
      const res = await cloud.callFunctionQuiet({
        name: 'store/getStoreList',
        data: { pageSize: 100, status: 'ENABLED' }
      });
      if (res.code === 0 && res.data) {
        const stores = [{ _id: '', name: '全部门店' }, ...res.data.list];
        this.setData({ storeOptions: stores });
      }
    } catch (err) {
      console.error('Load stores error:', err);
    }
  },

  /**
   * 加载审批统计
   */
  async loadAuditStats() {
    try {
      const [pendingRes, historyRes] = await Promise.all([
        cloud.callFunctionQuiet({
          name: 'audit/getPendingAuditOrders',
          data: { pageSize: 1 }
        }),
        cloud.callFunctionQuiet({
          name: 'audit/getAuditHistory',
          data: { limit: 200 }
        })
      ]);

      let pendingCount = 0;
      if (pendingRes.code === 0 && pendingRes.data) {
        pendingCount = pendingRes.data.total || 0;
      }

      let approvedCount = 0;
      let rejectedCount = 0;
      if (historyRes.code === 0 && historyRes.data) {
        const logs = historyRes.data || [];
        approvedCount = logs.filter(l => l.action === 'APPROVE').length;
        rejectedCount = logs.filter(l => l.action === 'REJECT').length;
      }

      this.setData({ pendingCount, approvedCount, rejectedCount });
    } catch (err) {
      console.error('Load audit stats error:', err);
    }
  },

  /**
   * 加载待审核订单
   */
  async loadPendingOrders() {
    this.setData({ pendingLoading: true });
    try {
      const res = await cloud.callFunctionQuiet({
        name: 'audit/getPendingAuditOrders',
        data: {
          pageSize: 100,
          storeId: this.data.selectedStoreId || undefined
        }
      });

      if (res.code === 0 && res.data) {
        const list = (res.data.list || []).map(order => ({
          ...order,
          created_at: this.formatDateTime(order.created_at),
          showRejectInput: false,
          rejectReason: '',
          processing: false
        }));

        this.setData({
          pendingList: list,
          pendingLoading: false,
          pendingCount: res.data.total || list.length
        });
      }
    } catch (err) {
      console.error('Load pending orders error:', err);
      this.setData({ pendingLoading: false });
    }
  },

  /**
   * 重置并加载审批记录
   */
  resetAndLoadHistory() {
    this.setData({ historyList: [], historyPage: 1, historyHasMore: true });
    this.loadHistory();
  },

  /**
   * 加载审批记录
   */
  async loadHistory() {
    if (this.data.historyLoading || !this.data.historyHasMore) return;
    this.setData({ historyLoading: true });

    try {
      const res = await cloud.callFunctionQuiet({
        name: 'audit/getAuditHistory',
        data: { limit: 200 }
      });

      if (res.code === 0 && res.data) {
        const list = (res.data || []).map(log => ({
          ...log,
          created_at: this.formatDateTime(log.created_at),
          action_text: log.action === 'APPROVE' ? '通过' : '驳回',
          action_class: log.action === 'APPROVE' ? 'approve' : 'reject'
        }));

        this.setData({
          historyList: list,
          historyLoading: false,
          historyHasMore: false
        });
      }
    } catch (err) {
      console.error('Load history error:', err);
      this.setData({ historyLoading: false });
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
   * 门店筛选变化
   */
  onStoreChange(e) {
    const index = e.detail.value;
    const store = this.data.storeOptions[index];
    this.setData({
      selectedStoreId: store._id || '',
      selectedStoreName: store.name
    });
    this.loadPendingOrders();
  },

  /**
   * 点击驳回按钮
   */
  onRejectTap(e) {
    const id = e.currentTarget.dataset.id;
    const list = this.data.pendingList.map(item => {
      if (item._id === id) {
        return { ...item, showRejectInput: !item.showRejectInput, rejectReason: '' };
      }
      return item;
    });
    this.setData({ pendingList: list });
  },

  /**
   * 驳回原因输入
   */
  onRejectReasonInput(e) {
    const id = e.currentTarget.dataset.id;
    const reason = e.detail.value;
    const list = this.data.pendingList.map(item => {
      if (item._id === id) {
        return { ...item, rejectReason: reason };
      }
      return item;
    });
    this.setData({ pendingList: list });
  },

  /**
   * 通过审核
   */
  onApproveTap(e) {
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
   * 确认驳回
   */
  async onConfirmReject(e) {
    const id = e.currentTarget.dataset.id;
    const item = this.data.pendingList.find(i => i._id === id);

    if (!item || !item.rejectReason) {
      wx.showToast({ title: '请输入驳回原因', icon: 'none' });
      return;
    }

    await this.doAudit(id, 'REJECT', item.rejectReason);
  },

  /**
   * 执行审核操作
   */
  async doAudit(id, action, rejectReason) {
    let list = this.data.pendingList.map(item => {
      if (item._id === id) {
        return { ...item, processing: true };
      }
      return item;
    });
    this.setData({ pendingList: list });

    try {
      const res = await cloud.callFunctionQuiet({
        name: 'audit/auditOrder',
        data: { orderId: id, action, rejectReason }
      });

      if (res.code === 0) {
        wx.showToast({
          title: action === 'APPROVE' ? '已通过，待采购' : '已驳回',
          icon: 'success'
        });

        this.setData({
          pendingList: this.data.pendingList.filter(item => item._id !== id),
          pendingCount: Math.max(0, this.data.pendingCount - 1),
          approvedCount: action === 'APPROVE' ? this.data.approvedCount + 1 : this.data.approvedCount,
          rejectedCount: action === 'REJECT' ? this.data.rejectedCount + 1 : this.data.rejectedCount
        });

        // 刷新审批记录
        if (this.data.activeTab === 'history') {
          this.resetAndLoadHistory();
        }
      } else {
        wx.showToast({ title: res.message || '操作失败', icon: 'none' });
        this.setData({
          pendingList: this.data.pendingList.map(item => {
            if (item._id === id) {
              return { ...item, processing: false };
            }
            return item;
          })
        });
      }
    } catch (err) {
      console.error('Audit error:', err);
      wx.showToast({ title: '操作失败', icon: 'none' });
      this.setData({
        pendingList: this.data.pendingList.map(item => {
          if (item._id === id) {
            return { ...item, processing: false };
          }
          return item;
        })
      });
    }
  }
});
