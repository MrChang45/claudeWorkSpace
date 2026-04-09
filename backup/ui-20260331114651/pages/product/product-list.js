/**
 * @fileOverview 商品列表页面
 * @description 支持搜索、筛选、添加购物车
 */

const cloud = require('../../libs/cloudcall');

Page({
  data: {
    products: [],
    productImageMap: {}, // 存储商品ID到图片URL的映射
    categories: [],
    brands: [],
    selectedCategoryId: '',
    selectedCategoryName: '全部分类',
    selectedBrand: '',
    keyword: '',
    page: 1,
    pageSize: 20,
    total: 0,
    hasMore: false,
    loading: false,
    showRetailPrice: false
  },

  onLoad() {
    // 从缓存加载类别
    const categories = wx.getStorageSync('categories') || [];
    this.setData({ categories: [{ _id: '', name: '全部分类' }, ...categories] });

    // 获取系统配置
    const app = getApp();
    const config = app.globalData.systemConfig || {};
    this.setData({ showRetailPrice: config.show_retail_price || false });

    // 加载商品
    this.loadProducts();
  },

  onPullDownRefresh() {
    this.setData({ page: 1, products: [], productImageMap: {} });
    this.loadProducts();
    wx.stopPullDownRefresh();
  },

  /**
   * 加载商品列表
   */
  async loadProducts() {
    if (this.data.loading) return;

    this.setData({ loading: true });

    try {
      const res = await cloud.callFunction({
        name: 'product/getProductList',
        data: {
          page: this.data.page,
          pageSize: this.data.pageSize,
          categoryId: this.data.selectedCategoryId,
          brand: this.data.selectedBrand,
          keyword: this.data.keyword
        }
      });

      if (res.code === 0) {
        const products = this.data.page === 1
          ? res.data.list
          : [...this.data.products, ...res.data.list];

        this.setData({
          products,
          total: res.data.total,
          hasMore: products.length < res.data.total
        });

        // 提取品牌列表
        if (this.data.page === 1) {
          const brandSet = new Set();
          res.data.list.forEach(p => {
            if (p.brand) brandSet.add(p.brand);
          });
          this.setData({ brands: ['', ...Array.from(brandSet)] });
        }

        // 处理图片URL
        await this.处理商品图片Urls(res.data.list);
      }
    } catch (err) {
      console.error('Load products error:', err);
    } finally {
      this.setData({ loading: false });
    }
  },

  /**
   * 批量处理商品图片URL
   */
  async 处理商品图片Urls(products) {
    const imageMap = { ...this.data.productImageMap };
    const fileList = [];

    products.forEach(p => {
      if (p.image_url && p.image_url.startsWith('cloud://')) {
        fileList.push({
          id: p._id,
          url: p.image_url
        });
      } else if (p.image_url) {
        // 非云存储链接直接使用
        imageMap[p._id] = p.image_url;
      }
    });

    if (fileList.length > 0) {
      try {
        const cloudFileList = fileList.map(f => f.url);
        const res = await wx.cloud.getTempFileURL({
          fileList: cloudFileList
        });

        if (res.fileList) {
          res.fileList.forEach((file, index) => {
            if (file.fileID && file.tempFileURL) {
              imageMap[fileList[index].id] = file.tempFileURL;
            }
          });
        }
      } catch (err) {
        console.error('getTempFileURL error:', err);
      }
    }

    this.setData({ productImageMap: imageMap });
  },

  /**
   * 获取商品显示用的图片URL
   */
  getProductImage(product) {
    return this.data.productImageMap[product._id] || product.image_url || '';
  },

  /**
   * 搜索输入
   */
  onSearchInput(e) {
    this.setData({ keyword: e.detail.value });
  },

  /**
   * 搜索
   */
  onSearch() {
    this.setData({ page: 1, products: [], productImageMap: {} });
    this.loadProducts();
  },

  /**
   * 类别筛选
   */
  onCategoryChange(e) {
    const index = e.detail.value;
    const category = this.data.categories[index];
    this.setData({
      selectedCategoryId: category._id || '',
      selectedCategoryName: category.name,
      page: 1,
      products: [],
      productImageMap: {}
    });
    this.loadProducts();
  },

  /**
   * 品牌筛选
   */
  onBrandChange(e) {
    const index = e.detail.value;
    const brand = this.data.brands[index];
    this.setData({
      selectedBrand: brand || '',
      page: 1,
      products: [],
      productImageMap: {}
    });
    this.loadProducts();
  },

  /**
   * 商品点击
   */
  onProductTap(e) {
    const id = e.currentTarget.dataset.id;
    wx.navigateTo({ url: `/pages/product/product-detail?id=${id}` });
  },

  /**
   * 添加到购物车
   */
  onAddToCart(e) {
    const product = e.currentTarget.dataset.product;

    // 获取当前购物车
    let cart = wx.getStorageSync('cart') || [];

    // 检查是否已存在
    const existIndex = cart.findIndex(item => item._id === product._id);

    if (existIndex >= 0) {
      cart[existIndex].quantity += 1;
    } else {
      cart.push({
        _id: product._id,
        name: product.name,
        brand: product.brand,
        spec: product.spec,
        image_url: product.image_url,
        purchase_price: product.purchase_price,
        quantity: 1
      });
    }

    wx.setStorageSync('cart', cart);

    wx.showToast({
      title: '已添加到采购清单',
      icon: 'success'
    });
  },

  /**
   * 加载更多
   */
  onLoadMore() {
    if (this.data.hasMore) {
      this.setData({ page: this.data.page + 1 });
      this.loadProducts();
    }
  }
});
