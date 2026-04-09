const cloud = require('../../libs/cloudcall');
Page({
  data: { orderId: '', order: {}, items: [], remark: '' },
  onLoad(o) { if (o.id) { this.setData({ orderId: o.id }); this.loadDetail(); } },
  async loadDetail() {
    try {
      const res = await cloud.callFunction({ name: 'purchase/getPurchaseOrderDetail', data: { id: this.data.orderId } });
      if (res.code === 0) { this.setData({ order: res.data.order, items: res.data.items }); }
    } catch (err) { console.error(err); }
  },
  onRemarkInput(e) { this.setData({ remark: e.detail.value }); },
  async onApprove() {
    try {
      const res = await cloud.callFunction({ name: 'audit/auditOrder', data: { orderId: this.data.orderId, action: 'APPROVE', remark: this.data.remark } });
      if (res.code === 0) { wx.showToast({ title: '审核通过', icon: 'success' }); setTimeout(() => { wx.navigateBack(); }, 1500); }
    } catch (err) { console.error(err); }
  },
  async onReject() {
    wx.showModal({ title: '驳回原因', content: '请在下方输入驳回原因', editable: true, placeholderText: '输入驳回原因',
      success: async (res) => {
        if (res.confirm && res.content) {
          try {
            const res2 = await cloud.callFunction({ name: 'audit/auditOrder', data: { orderId: this.data.orderId, action: 'REJECT', rejectReason: res.content } });
            if (res2.code === 0) { wx.showToast({ title: '已驳回', icon: 'success' }); setTimeout(() => { wx.navigateBack(); }, 1500); }
          } catch (err) { console.error(err); }
        }
      }
    });
  }
});
