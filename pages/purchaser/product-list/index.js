/**
 * @fileOverview 采购岗商品管理页面
 * @description 仿照店员采购TAB，左侧分类固定+右侧商品独立滚动+支持编辑商品
 */

const cloud = require('../../../libs/cloudcall');
const imageCache = require('../../../utils/imageCache');

Page({
  data: {
    products: [],
    categories: [],
    selectedCategoryId: '',
    selectedCategoryName: '全部商品',
    keyword: '',
    page: 1,
    pageSize: 20,
    total: 0,
    hasMore: false,
    loading: false,
    isRefreshing: false
  },

  onLoad() {
    this.loadCategories();
  },

  onShow() {
    // 每次显示页面时刷新数据（编辑/新增后返回需要刷新）
    this.refreshProducts();
  },

  /**
   * 加载分类列表
   */
  async loadCategories() {
    try {
      // 先从本地加载
      const localCategories = wx.getStorageSync('categories') || [];
      if (localCategories.length > 0) {
        this.setData({ categories: localCategories });
      }

      // 从云端获取最新
      const res = await cloud.callFunctionQuiet({
        name: 'category/getCategoryList',
        data: {}
      });

      if (res.code === 0 && res.data) {
        const categories = res.data.list || res.data || [];
        this.setData({ categories });
        wx.setStorageSync('categories', categories);
      }
    } catch (e) {
      console.error('加载分类失败:', e);
    }
  },

  /**
   * 刷新商品列表
   */
  refreshProducts() {
    this.setData({ page: 1, products: [], loading: false });
    this.loadProducts();
  },

  /**
   * 加载商品列表（优先本地缓存，否则从云端获取）
   */
  async loadProducts(isRefresh = false) {
    if (this.data.loading) return;

    const page = isRefresh ? 1 : this.data.page;
    this.setData({ loading: true });

    try {
      // 1. 优先从本地缓存加载
      const localProducts = wx.getStorageSync('products') || [];

      if (localProducts.length > 0) {
        // 过滤商品（采购岗可以看到所有状态的商品）
        let filtered = this.filterProducts(localProducts);

        // 分页
        const start = (page - 1) * this.data.pageSize;
        const paged = filtered.slice(start, start + this.data.pageSize);

        // 构建图片映射 - 使用全局图片缓存
        const productsWithImage = paged.map(p => ({
          ...p,
          imageUrl: imageCache.getImageSync(p._id, p.image_url),
          retail_price_display: typeof p.retail_price === 'number' ? (p.retail_price / 100).toFixed(2) : p.retail_price
        }));

        this.setData({
          products: isRefresh ? productsWithImage : [...this.data.products, ...productsWithImage],
          total: filtered.length,
          hasMore: start + paged.length < filtered.length,
          page: page,
          loading: false
        });

        // 异步从云端同步数据
        this.syncFromCloud();
        return;
      }

      // 2. 本地无数据，从云端获取
      const res = await cloud.callFunction({
        name: 'product/getProductList',
        data: {
          page: 1,
          pageSize: 500
        }
      });

      if (res.code === 0 && res.data) {
        const allProducts = res.data.list || [];

        // 保存到本地
        wx.setStorageSync('products', allProducts);

        // 过滤和分页
        let filtered = this.filterProducts(allProducts);
        const start = (page - 1) * this.data.pageSize;
        const paged = filtered.slice(start, start + this.data.pageSize);

        const productsWithImage = paged.map(p => ({
          ...p,
          imageUrl: imageCache.getImageSync(p._id, p.image_url),
          retail_price_display: typeof p.retail_price === 'number' ? (p.retail_price / 100).toFixed(2) : p.retail_price
        }));

        this.setData({
          products: isRefresh ? productsWithImage : [...this.data.products, ...productsWithImage],
          total: filtered.length,
          hasMore: start + paged.length < filtered.length,
          page: page,
          loading: false
        });

        // 异步缓存图片
        imageCache.cacheImages(paged);
      }
    } catch (e) {
      console.error('加载商品失败:', e);
      this.setData({ loading: false });
    }
  },

  /**
   * 从云端同步最新数据（后台执行）
   */
  async syncFromCloud() {
    try {
      const res = await cloud.callFunctionQuiet({
        name: 'product/getProductList',
        data: { page: 1, pageSize: 500 }
      });

      if (res.code === 0 && res.data) {
        const cloudProducts = res.data.list || [];
        wx.setStorageSync('products', cloudProducts);
      }
    } catch (e) {
      // 静默失败
    }
  },

  /**
   * 过滤商品（采购岗可以看到所有状态）
   */
  filterProducts(products) {
    let filtered = [...products];

    // 按分类过滤
    if (this.data.selectedCategoryId) {
      const selectedIdStr = String(this.data.selectedCategoryId);
      const selectedCategory = this.data.categories.find(c => String(c._id) === selectedIdStr);
      const categoryName = selectedCategory ? selectedCategory.name : '';

      filtered = filtered.filter(p => {
        if (p.category_id && String(p.category_id) === selectedIdStr) return true;
        if (p.category_name && categoryName && p.category_name === categoryName) return true;
        if (p.category && categoryName && p.category === categoryName) return true;
        return false;
      });
    }

    // 按关键词搜索
    if (this.data.keyword && this.data.keyword.trim()) {
      const kw = this.data.keyword.trim().toLowerCase();
      filtered = filtered.filter(p => {
        return (p.name || '').toLowerCase().includes(kw) ||
               (p.product_no || '').toLowerCase().includes(kw);
      });
    }

    return filtered;
  },

  /**
   * 下拉刷新
   */
  async onRefresh() {
    this.setData({ isRefreshing: true });
    wx.removeStorageSync('products');
    await this.loadProducts(true);
    this.setData({ isRefreshing: false });
  },

  /**
   * 触底加载更多
   */
  onLoadMore() {
    if (this.data.hasMore && !this.data.loading) {
      this.setData({ page: this.data.page + 1 });
      this.loadProducts();
    }
  },

  /**
   * 分类点击
   */
  onCategoryTap(e) {
    const id = e.currentTarget.dataset.id;
    const name = e.currentTarget.dataset.name;

    this.setData({
      selectedCategoryId: id || '',
      selectedCategoryName: name || '全部商品',
      keyword: '',
      page: 1,
      products: []
    });

    this.loadProducts(true);
  },

  /**
   * 搜索输入
   */
  onSearchInput(e) {
    this.setData({ keyword: e.detail.value });
  },

  /**
   * 搜索确认
   */
  onSearch() {
    this.setData({
      selectedCategoryId: '',
      selectedCategoryName: '全部商品',
      page: 1,
      products: []
    });
    this.loadProducts(true);
  },

  /**
   * 商品点击 - 查看详情
   */
  onProductTap(e) {
    const id = e.currentTarget.dataset.id;
    wx.navigateTo({
      url: `/pages/purchaser/product-detail/index?id=${id}`
    });
  },

  /**
   * 编辑商品
   */
  onEditProduct(e) {
    const id = e.currentTarget.dataset.id;
    wx.navigateTo({
      url: `/pages/purchaser/product-edit/index?id=${id}`
    });
  },

  /**
   * 新增商品
   */
  onAddProduct() {
    wx.navigateTo({
      url: '/pages/purchaser/product-edit/index'
    });
  },

  /**
   * 添加到采购清单
   */
  onAddToCart(e) {
    const product = e.currentTarget.dataset.product;
    if (!product) return;

    let cart = wx.getStorageSync('cart') || [];
    const existIndex = cart.findIndex(item => item._id === product._id);

    if (existIndex >= 0) {
      cart[existIndex].quantity += 1;
      wx.showToast({ title: '数量+1', icon: 'success', duration: 1000 });
    } else {
      cart.push({
        _id: product._id,
        name: product.name,
        spec: product.spec || '',
        brand: product.brand || '',
        imageUrl: product.imageUrl || product.image_url || '',
        retailPrice: product.retail_price || 0,
        price: product.retail_price || 0,
        quantity: 1
      });
      wx.showToast({ title: '已加入采购清单', icon: 'success', duration: 1000 });
    }

    wx.setStorageSync('cart', cart);

    // 通知购物车更新
    const app = getApp();
    if (app.emitCartUpdate) {
      app.emitCartUpdate();
    }
  },

  /**
   * 图片加载失败
   */
  onImageError(e) {
    const id = e.currentTarget.dataset.id;
    if (id) {
      const products = this.data.products.map(p => {
        if (p._id === id) {
          return { ...p, imageUrl: '/images/default-product.png' };
        }
        return p;
      });
      this.setData({ products });
    }
  }
});
