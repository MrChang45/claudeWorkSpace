/**
 * @fileOverview 老板审批页面
 * @description 老板审核采购订单
 */

const cloud = require('../../../libs/cloudcall');

Page({
  data: {
    storeOptions: [],
    selectedStoreId: '',
    selectedStoreName: '全部门店',
    pendingList: [],
    loading: false
  },

  onLoad() {
    this.loadStores();
    this.loadPendingOrders();
  },

  onShow() {
    this.loadPendingOrders();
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
   * 加载待审核订单
   */
  async loadPendingOrders() {
    this.setData({ loading: true });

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

        this.setData({ pendingList: list, loading: false });
      }
    } catch (err) {
      console.error('Load pending orders error:', err);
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
  async onApproveTap(e) {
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
    // 更新状态为处理中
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
        data: {
          orderId: id,
          action,
          rejectReason
        }
      });

      if (res.code === 0) {
        wx.showToast({
          title: action === 'APPROVE' ? '已通过，待采购' : '已驳回',
          icon: 'success'
        });

        // 从列表移除
        this.setData({
          pendingList: this.data.pendingList.filter(item => item._id !== id)
        });
      } else {
        wx.showToast({ title: res.message || '操作失败', icon: 'none' });
        // 恢复状态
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
