const cloud = require('../../libs/cloudcall');
Page({
  data: { cartItems: [], totalAmount: '0.00' },
  onShow() { this.loadCart(); },
  loadCart() {
    const cart = wx.getStorageSync('cart') || [];
    let total = 0;
    cart.forEach(item => {
      item.subtotal = (item.purchase_price * item.quantity).toFixed(2);
      total += item.purchase_price * item.quantity;
    });
    this.setData({ cartItems: cart, totalAmount: total.toFixed(2) });
  },
  onDecrease(e) {
    const index = e.currentTarget.dataset.index;
    const cart = wx.getStorageSync('cart') || [];
    if (cart[index].quantity > 1) { cart[index].quantity -= 1; wx.setStorageSync('cart', cart); this.loadCart(); }
  },
  onIncrease(e) {
    const index = e.currentTarget.dataset.index;
    const cart = wx.getStorageSync('cart') || [];
    cart[index].quantity += 1;
    wx.setStorageSync('cart', cart);
    this.loadCart();
  },
  onQuantityChange(e) {
    const index = e.currentTarget.dataset.index;
    const quantity = parseInt(e.detail.value, 10);
    if (quantity > 0) {
      const cart = wx.getStorageSync('cart') || [];
      cart[index].quantity = quantity;
      wx.setStorageSync('cart', cart);
      this.loadCart();
    }
  },
  onDelete(e) {
    const index = e.currentTarget.dataset.index;
    wx.showModal({ title: '提示', content: '确定要删除该商品吗？', success: (res) => {
      if (res.confirm) { const cart = wx.getStorageSync('cart') || []; cart.splice(index, 1); wx.setStorageSync('cart', cart); this.loadCart(); }
    }});
  },
  onGoShopping() { wx.switchTab({ url: '/pages/product/product-list' }); },
  async onSubmit() {
    if (this.data.cartItems.length === 0) { wx.showToast({ title: '清单为空', icon: 'none' }); return; }
    wx.showModal({ title: '确认提报', content: `共 ${this.data.cartItems.length} 种商品，合计 ¥${this.data.totalAmount}`,
      success: async (res) => {
        if (res.confirm) {
          try {
            const items = this.data.cartItems.map(item => ({ product_id: item._id, quantity: item.quantity }));
            const result = await cloud.callFunction({ name: 'purchase/createPurchaseOrder', data: { items } });
            if (result.code === 0) { wx.removeStorageSync('cart'); wx.showToast({ title: '提报成功', icon: 'success' }); setTimeout(() => { wx.switchTab({ url: '/pages/purchase/my-orders' }); }, 1500); }
          } catch (err) { console.error('Submit error:', err); }
        }
      }
    });
  }
});
