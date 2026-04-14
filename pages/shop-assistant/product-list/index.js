/**
 * @fileOverview 店员采购页面
 * @description 商品列表，支持分类筛选、搜索、本地缓存
 */

const cloud = require('../../../libs/cloudcall');
const imageCache = require('../../../utils/imageCache');

Page({
  data: {
    products: [],
    productImageMap: {},
    cartQuantityMap: {},
    categories: [],
    selectedCategoryId: '',
    selectedCategoryName: '全部商品',
    keyword: '',
    page: 1,
    pageSize: 20,
    total: 0,
    hasMore: false,
    loading: false,
    isRefreshing: false,
    hasCart: false
  },

  onLoad() {
    // 加载分类
    this.loadCategories();

    // 注册购物车监听
    const app = getApp();
    this._cartUpdateHandler = () => this.refreshCartQuantity();
    app.onCartUpdate(this._cartUpdateHandler);
  },

  onUnload() {
    if (this._cartUpdateHandler) {
      getApp().offCartUpdate(this._cartUpdateHandler);
    }
  },

  onShow() {
    this.refreshCartQuantity();
    this.updateHasCart();
    // 如果页面商品数据为空，加载商品
    if (this.data.products.length === 0) {
      this.loadProducts(true);
    }
    // 检查是否有重新提报信息
    this.handleResubmit();
  },

  /**
   * 处理重新提报：将原订单商品加入购物车，跳转结算
   */
  handleResubmit() {
    const app = getApp();
    const resubmitInfo = app.globalData.resubmitInfo;
    if (!resubmitInfo) return;

    // 清除标记，防止重复处理
    app.globalData.resubmitInfo = null;

    // 将原订单商品加入购物车
    const cart = wx.getStorageSync('cart') || [];
    const items = resubmitInfo.items || [];

    items.forEach(item => {
      const existing = cart.find(c => c._id === item.product_id);
      if (existing) {
        existing.quantity = item.quantity;
      } else {
            // retail_price 已是分单位，直接存储
        const retailPrice = Math.round(item.retail_price || 0);
        cart.push({
          _id: item.product_id,
          name: item.product_name,
          spec: item.spec || '',
          brand: item.brand || '',
          retailPrice: retailPrice,
          price: retailPrice,
          image_url: item.image_url || '',
          quantity: item.quantity
        });
      }
    });

    wx.setStorageSync('cart', cart);
    this.refreshCartQuantity();
    this.updateHasCart();

    wx.showToast({
      title: '已加入采购清单',
      icon: 'success',
      duration: 1500
    });

    // 延迟跳转到购物车
    setTimeout(() => {
      wx.navigateTo({
        url: '/pages/shop-assistant/cart/index'
      });
    }, 1500);
  },

  /**
   * 更新是否有购物车商品
   */
  updateHasCart() {
    const cart = wx.getStorageSync('cart') || [];
    const hasCart = cart.length > 0;
    if (hasCart !== this.data.hasCart) {
      this.setData({ hasCart });
    }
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
   * 加载商品列表
   */
  async loadProducts(isRefresh = false) {
    if (this.data.loading) return;

    const page = isRefresh ? 1 : this.data.page;
    this.setData({ loading: true });

    try {
      // 1. 优先从本地缓存加载
      const localProducts = wx.getStorageSync('products') || [];

      if (localProducts.length > 0) {
        // 过滤商品
        let filtered = this.filterProducts(localProducts);
        
        // 分页
        const start = (page - 1) * this.data.pageSize;
        const paged = filtered.slice(start, start + this.data.pageSize);

        // 构建图片映射 - 使用全局图片缓存
        const imageMap = {};
        for (const p of paged) {
          imageMap[p._id] = imageCache.getImageSync(p._id, p.image_url);
        }

        this.setData({
          products: isRefresh ? paged : [...this.data.products, ...paged],
          productImageMap: { ...this.data.productImageMap, ...imageMap },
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
          pageSize: 500 // 一次性获取全部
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

        // 构建图片映射 - 使用全局图片缓存
        const imageMap = {};
        for (const p of paged) {
          imageMap[p._id] = imageCache.getImageSync(p._id, p.image_url);
        }

        this.setData({
          products: isRefresh ? paged : [...this.data.products, ...paged],
          productImageMap: imageMap,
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
        const localProducts = wx.getStorageSync('products') || [];

        // 简单对比数量，有变化才更新
        if (cloudProducts.length !== localProducts.length) {
          wx.setStorageSync('products', cloudProducts);
          
          // 刷新当前列表
          if (!this.data.loading) {
            this.setData({ page: 1, products: [] });
            this.loadProducts(true);
          }
        }
      }
    } catch (e) {
      // 静默失败
    }
  },

  /**
   * 过滤商品
   */
  filterProducts(products) {
    let filtered = products.filter(p => p.status === 'ENABLED');

    // 按分类过滤
    if (this.data.selectedCategoryId) {
      filtered = filtered.filter(p => {
        return String(p.category_id) === String(this.data.selectedCategoryId) ||
               p.category_name === this.data.selectedCategoryName;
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
    
    // 清除本地缓存，强制从云端获取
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
      this.loadProducts(false);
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
      keyword: '', // 切换分类时清空搜索
      page: 1,
      products: [],
      productImageMap: {}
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
      products: [],
      productImageMap: {}
    });
    this.loadProducts(true);
  },

  /**
   * 商品点击
   */
  onProductTap(e) {
    const id = e.currentTarget.dataset.id;
    wx.navigateTo({
      url: `/pages/shop-assistant/product-detail/index?id=${id}`
    });
  },

  /**
   * 新增商品
   */
  onAddProduct() {
    const app = getApp();
    const userInfo = app.globalData.userInfo || {};
    wx.navigateTo({
      url: `/pages/common/product-submit/index?role=SHOP_ASSISTANT&userId=${userInfo.id || ''}&userName=${encodeURIComponent(userInfo.name || '')}&storeId=${userInfo.storeId || ''}`
    });
  },

  /**
   * 图片加载成功 - 异步缓存到本地
   */
  onImageLoad(e) {
    const id = e.currentTarget.dataset.id;
    const url = e.currentTarget.dataset.url;
    if (id && url) {
      imageCache.saveImageToLocal(id, url);
    }
  },

  /**
   * 图片加载失败
   */
  onImageError(e) {
    const id = e.currentTarget.dataset.id;
    if (id) {
      this.setData({
        [`productImageMap.${id}`]: '/images/default-product.png'
      });
    }
  },

  /**
   * 添加到购物车
   */
  onAddToCart(e) {
    const product = e.currentTarget.dataset.product;
    if (!product) return;

    let cart = wx.getStorageSync('cart') || [];
    const existIndex = cart.findIndex(item => item._id === product._id);

    // retail_price 已是分单位，直接存储
    const retailPrice = Math.round(product.retail_price || 0);

    if (existIndex >= 0) {
      cart[existIndex].quantity += 1;
    } else {
      cart.push({
        _id: product._id,
        name: product.name,
        brand: product.brand || '',
        spec: product.spec || '',
        imageUrl: this.data.productImageMap[product._id] || product.image_url || '',
        retailPrice: retailPrice,
        price: retailPrice,
        quantity: 1
      });
    }

    wx.setStorageSync('cart', cart);
    this.refreshCartQuantity();
    getApp().emitCartUpdate && getApp().emitCartUpdate();

    wx.showToast({ title: '已加入采购单', icon: 'success', duration: 1000 });
  },

  /**
   * 刷新购物车数量
   */
  refreshCartQuantity() {
    const cart = wx.getStorageSync('cart') || [];
    const map = {};
    cart.forEach(item => {
      map[item._id] = item.quantity;
    });
    this.setData({ cartQuantityMap: map, hasCart: cart.length > 0 });
  }
});
