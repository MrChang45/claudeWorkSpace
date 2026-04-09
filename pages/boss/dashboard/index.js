const cloud = require('../../../libs/cloudcall');
Page({
  data: { today: { new_orders: 0, pending_audit: 0, pending_purchase: 0 }, month: { report_amount: '0.00', actual_amount: '0.00', pending_amount: '0.00' } },
  onLoad() { this.loadData(); },
  async loadData() {
    try {
      const res = await cloud.callFunction({ name: 'report/getBossDashboard' });
      if (res.code === 0) {
        this.setData({ today: res.data.today, month: { report_amount: res.data.month.report_amount.toFixed(2), actual_amount: res.data.month.actual_amount.toFixed(2), pending_amount: res.data.month.pending_amount.toFixed(2) } });
      }
    } catch (err) { console.error(err); }
  }
});
