/**
 * @fileOverview 采购岗 - 商品审核列表页
 * @description 显示所有待审核商品
 */

const cloud = require('../../../libs/cloudcall');
const imageCache = require('../../../utils/imageCache');

Page({
  data: {
    products: [],
    loading: false,
    isRefreshing: false
  },

  onLoad() {
    this.loadProducts();
  },

  onShow() {
    // 从审核详情页返回时刷新
    if (this.data.products.length > 0) {
      this.loadProducts();
    }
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
          status: 'PENDING_REVIEW',
          showDisabled: true,
          sourceRole: 'PURCHASER'
        }
      });

      if (res.code === 0 && res.data) {
        let products = res.data.list || [];
        products = products.map(p => {
          // 格式化时间
          if (p.submitted_at) {
            const d = new Date(p.submitted_at);
            p.submitted_at_str = `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
          }
          // 图片缓存
          p.imageUrl = imageCache.getImageSync(p._id, p.image_url);
          return p;
        });
        this.setData({ products, loading: false });
      } else {
        this.setData({ loading: false });
      }
    } catch (e) {
      console.error('加载待审核商品失败:', e);
      this.setData({ loading: false });
    }
  },

  onReviewTap(e) {
    const id = e.currentTarget.dataset.id;
    wx.navigateTo({
      url: `/pages/purchaser/review-detail/index?id=${id}`
    });
  }
});
