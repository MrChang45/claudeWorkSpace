/**
 * @fileOverview 我的商品页面（店员/店长）
 * @description 显示当前用户提交的商品列表，支持状态筛选和撤回
 */

const cloud = require('../../../libs/cloudcall');

Page({
  data: {
    products: [],
    filterStatus: '',
    loading: false,
    isRefreshing: false,
    submittedBy: '',
    userRole: '',
    storeId: ''
  },

  onLoad() {
    const app = getApp();
    const userInfo = app.globalData.userInfo || {};
    this.setData({
      submittedBy: userInfo.id || '',  // 登录云函数返回的是 id，不是 userId
      userRole: userInfo.role || '',
      storeId: userInfo.storeId || ''
    });
    this.loadProducts();
  },

  onShow() {
    // 返回时刷新
    if (this.data.products.length > 0) {
      this.loadProducts();
    }
  },

  onFilterTap(e) {
    const status = e.currentTarget.dataset.status;
    this.setData({ filterStatus: status });
    this.loadProducts();
  },

  onRefresh() {
    this.setData({ isRefreshing: true });
    this.loadProducts().then(() => {
      this.setData({ isRefreshing: false });
    });
  },

  async loadProducts() {
    this.setData({ loading: true });
    try {
      const res = await cloud.callFunction({
        name: 'product/getProductList',
        data: {
          page: 1,
          pageSize: 500,
          submittedBy: this.data.submittedBy,
          storeId: this.data.storeId,
          userRole: this.data.userRole,
          showDisabled: true,
          sourceRole: 'MY_PRODUCTS'
        }
      });

      if (res.code === 0 && res.data) {
        let products = res.data.list || [];

        // 格式化提交时间
        products = products.map(p => {
          if (p.submitted_at) {
            const d = new Date(p.submitted_at);
            p.submitted_at_str = `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
          }
          return p;
        });

        // 按筛选条件过滤
        if (this.data.filterStatus) {
          products = products.filter(p => p.status === this.data.filterStatus);
        }

        this.setData({ products, loading: false });
      } else {
        this.setData({ loading: false });
      }
    } catch (e) {
      console.error('加载商品失败:', e);
      this.setData({ loading: false });
    }
  },

  onAddProduct() {
    const app = getApp();
    const userInfo = app.globalData.userInfo || {};
    const role = userInfo.role || 'SHOP_ASSISTANT';
    wx.navigateTo({
      url: `/pages/common/product-submit/index?role=${role}&userId=${userInfo.id || ''}&userName=${encodeURIComponent(userInfo.name || '')}&storeId=${userInfo.storeId || ''}`
    });
  },

  onWithdraw(e) {
    const id = e.currentTarget.dataset.id;
    wx.showModal({
      title: '撤回确认',
      content: '确定要撤回该商品吗？撤回后商品将被删除',
      confirmText: '确定撤回',
      confirmColor: '#EF4444',
      success: async (res) => {
        if (res.confirm) {
          try {
            wx.showLoading({ title: '撤回中...', mask: true });
            const delRes = await cloud.callFunction({
              name: 'product/updateProduct',
              data: {
                id: id,
                status: 'DISABLED'
              }
            });
            wx.hideLoading();
            if (delRes.code === 0) {
              wx.showToast({ title: '已撤回', icon: 'success' });
              this.loadProducts();
            } else {
              wx.showToast({ title: delRes.message || '撤回失败', icon: 'none' });
            }
          } catch (err) {
            wx.hideLoading();
            wx.showToast({ title: '操作失败', icon: 'none' });
          }
        }
      }
    });
  }
});
