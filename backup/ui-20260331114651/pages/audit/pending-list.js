const cloud = require('../../libs/cloudcall');
Page({
  data: { orders: [], loading: false },
  onLoad() { this.loadOrders(); },
  async loadOrders() {
    this.setData({ loading: true });
    try {
      const res = await cloud.callFunction({ name: 'audit/getPendingAuditOrders', data: { pageSize: 100 } });
      if (res.code === 0) {
        res.data.list.forEach(o => { if (o.created_at) { const d = new Date(o.created_at); o.created_at = d.toLocaleString('zh-CN'); } });
        this.setData({ orders: res.data.list });
      }
    } catch (err) { console.error(err); }
    this.setData({ loading: false });
  },
  onOrderTap(e) { wx.navigateTo({ url: `/pages/audit/audit-detail?id=${e.currentTarget.dataset.id}` }); }
});
