const cloud = require('../../libs/cloudcall');
Page({
  data: { orderId: '', order: {}, items: [], orderStatusText: { PENDING_AUDIT: '待审核', APPROVED: '已通过', REJECTED: '已驳回', PURCHASED: '已采购', DELIVERED: '已到货' }, statusDesc: '' },
  onLoad(options) { if (options.id) { this.setData({ orderId: options.id }); this.loadOrderDetail(); } },
  async loadOrderDetail() {
    try {
      const res = await cloud.callFunction({ name: 'purchase/getPurchaseOrderDetail', data: { id: this.data.orderId } });
      if (res.code === 0) {
        const order = res.data.order;
        if (order.created_at) { const d = new Date(order.created_at); order.created_at = d.toLocaleString('zh-CN').replace(/\//g, '-'); }
        this.setData({ order, items: res.data.items, statusDesc: this.getStatusDesc(order.status) });
      }
    } catch (err) { console.error('Load order detail error:', err); }
  },
  getStatusDesc(status) { return { PENDING_AUDIT: '等待审核岗审核', APPROVED: '已审核通过，等待采购', REJECTED: '审核未通过，可重新提报', PURCHASED: '采购已完成，等待发货', DELIVERED: '货物已送达门店' }[status] || ''; },
  onResubmit() { wx.navigateTo({ url: `/pages/product/product-list?resubmit=1&orderId=${this.data.orderId}` }); }
});
