/**
 * @fileOverview 店长采购页面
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
      this.setData({ categories: localCategories });

      // 再从云端同步
      const res = await cloud.callFunctionQuiet({
        name: 'category/getCategoryList',
        data: {}
      });

      if (res.code === 0 && res.data) {
        const categories = res.data.list || [];
        wx.setStorageSync('categories', categories);
        this.setData({ categories });
      }
    } catch (err) {
      console.error('Load categories error:', err);
    }
  },

  /**
   * 加载商品列表
   */
  async loadProducts(reset = false) {
    if (this.data.loading) return;

    const page = reset ? 1 : this.data.page;
    this.setData({ loading: true, page });

    try {
      // 先从本地缓存加载
      const localProducts = wx.getStorageSync('products') || [];
      const filtered = this.filterLocalProducts(localProducts);
      
      if (filtered.length > 0) {
        this.setData({
          products: filtered,
          total: filtered.length,
          hasMore: false,
          loading: false
        });
        this.loadProductImages(filtered);
        return;
      }

      // 本地无数据，从云端加载（一次性获取全部用于缓存）
      const res = await cloud.callFunctionQuiet({
        name: 'product/getProductList',
        data: {
          page: 1,
          pageSize: 500
        }
      });

      if (res.code === 0 && res.data) {
        const allProducts = res.data.list || [];
        
        // 保存到本地缓存，供商品详情页使用
        wx.setStorageSync('products', allProducts);

        // 过滤显示
        const filtered = this.filterLocalProducts(allProducts);
        
        this.setData({
          products: filtered,
          total: filtered.length,
          hasMore: false,
          loading: false
        });

        this.loadProductImages(filtered);
      } else {
        this.setData({ loading: false });
      }
    } catch (err) {
      console.error('Load products error:', err);
      this.setData({ loading: false });
    }
  },

  /**
   * 本地商品过滤
   */
  filterLocalProducts(products) {
    let filtered = [...products];

    // 只返回启用状态
    filtered = filtered.filter(p => p.status === 'ENABLED');

    // 有搜索关键词 → 只搜索名称，忽略分类
    if (this.data.keyword && this.data.keyword.trim() !== '') {
      const kw = this.data.keyword.trim().toLowerCase();
      filtered = filtered.filter(p => {
        const name = p.name || '';
        return name.toLowerCase().includes(kw);
      });
      return filtered;
    }

    // 无关键词 → 按分类过滤
    if (this.data.selectedCategoryId) {
      const selectedIdStr = String(this.data.selectedCategoryId);
      const selectedCategory = this.data.categories.find(c => String(c._id) === selectedIdStr);
      const categoryName = selectedCategory ? selectedCategory.name : '';

      filtered = filtered.filter(p => {
        if (p.category_id && String(p.category_id) === selectedIdStr) {
          return true;
        }
        if (p.category_name && categoryName && p.category_name === categoryName) {
          return true;
        }
        if (p.category && categoryName && p.category === categoryName) {
          return true;
        }
        return false;
      });
    }

    return filtered;
  },

  /**
   * 加载商品图片
   */
  async loadProductImages(products) {
    try {
      let productImageMap = wx.getStorageSync('productImageMap') || {};
      let hasNewDownload = false;

      for (const product of products) {
        if (!product.image_url) continue;
        if (productImageMap[product._id]) continue;

        const localPath = await imageCache.getImageSync(product._id, product.image_url);
        if (localPath) {
          productImageMap[product._id] = localPath;
          hasNewDownload = true;
        }
      }

      if (hasNewDownload) {
        wx.setStorageSync('productImageMap', productImageMap);
      }

      this.setData({ productImageMap });
    } catch (err) {
      console.error('Load product images error:', err);
    }
  },

  /**
   * 搜索
   */
  onSearchInput(e) {
    this.setData({ keyword: e.detail.value });
  },

  onSearch() {
    this.loadProducts(true);
  },

  /**
   * 分类切换
   */
  onCategoryTap(e) {
    const { id, name } = e.currentTarget.dataset;
    this.setData({
      selectedCategoryId: id,
      selectedCategoryName: name
    });
    this.loadProducts(true);
  },

  /**
   * 商品点击
   */
  onProductTap(e) {
    const id = e.currentTarget.dataset.id;
    wx.navigateTo({
      url: `/pages/shop-manager/product-detail/index?id=${id}`
    });
  },

  /**
   * 新增商品
   */
  onAddProduct() {
    const app = getApp();
    const userInfo = app.globalData.userInfo || {};
    wx.navigateTo({
      url: `/pages/common/product-submit/index?role=SHOP_MANAGER&userId=${userInfo.id || ''}&userName=${encodeURIComponent(userInfo.name || '')}&storeId=${userInfo.storeId || ''}`
    });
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
    this.updateHasCart();

    wx.showToast({ title: '已加入采购单', icon: 'success', duration: 1000 });

    // 触发购物车更新事件
    getApp().emitCartUpdate && getApp().emitCartUpdate();
  },

  /**
   * 刷新购物车数量
   */
  refreshCartQuantity() {
    const cart = wx.getStorageSync('cart') || [];
    const cartQuantityMap = {};
    
    cart.forEach(item => {
      cartQuantityMap[item._id] = item.quantity;
    });

    this.setData({ cartQuantityMap });
  },

  /**
   * 下拉刷新
   */
  onRefresh() {
    this.setData({ isRefreshing: true });
    this.loadProducts(true).then(() => {
      this.setData({ isRefreshing: false });
    });
  },

  /**
   * 上拉加载更多
   */
  onLoadMore() {
    if (this.data.hasMore && !this.data.loading) {
      this.setData({ page: this.data.page + 1 });
      this.loadProducts(false);
    }
  },

  /**
   * 图片加载成功
   */
  onImageLoad(e) {
    const { id, url } = e.currentTarget.dataset;
    if (!url) return;
    
    imageCache.saveImageToLocal(id, url).then(localPath => {
      if (localPath) {
        const productImageMap = { ...this.data.productImageMap };
        productImageMap[id] = localPath;
        this.setData({ productImageMap });
        wx.setStorageSync('productImageMap', productImageMap);
      }
    });
  },

  /**
   * 图片加载失败
   */
  onImageError(e) {
    const { id } = e.currentTarget.dataset;
    const productImageMap = { ...this.data.productImageMap };
    productImageMap[id] = '/images/default-product.png';
    this.setData({ productImageMap });
  }
});
