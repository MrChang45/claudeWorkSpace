/**
 * @fileOverview 商品列表页面
 * @description 支持搜索、分类筛选、添加购物车
 */

const cloud = require('../../../libs/cloudcall');

Page({
  data: {
    products: [],
    productImageMap: {},
    cartQuantityMap: {}, // 商品ID到购物车数量的映射
    categories: [],
    selectedCategoryId: '',
    selectedCategoryName: '全部分类',
    keyword: '',
    page: 1,
    pageSize: 20,
    total: 0,
    hasMore: false,
    loading: false,
    showRetailPrice: false,
    isFromLocalCache: false, // 是否显示的是本地缓存数据
    noLocalData: false, // 本地是否有数据
    loadVersion: 0, // 请求版本号，用于防止竞态条件
    userRole: '' // 用户角色
  },

  onLoad() {
    // 从缓存加载类别
    const categories = wx.getStorageSync('categories') || [];
    this.setData({ categories });

    // 加载商品图片映射
    const productImageMap = wx.getStorageSync('productImageMap') || {};
    this.setData({ productImageMap });

    // 获取系统配置和用户角色
    const app = getApp();
    const config = app.globalData.systemConfig || {};
    const userInfo = app.globalData.userInfo || {};
    this.setData({
      showRetailPrice: config.show_retail_price || false,
      userRole: userInfo.role || ''
    });

    // 注册购物车更新监听
    this._boundOnCartUpdate = this.onCartUpdate.bind(this);
    app.onCartUpdate(this._boundOnCartUpdate);

    // 延迟一点确保 categories 已设置
    setTimeout(() => {
      this.loadProducts();
    }, 50);
  },

  onUnload() {
    // 取消购物车更新监听
    if (this._boundOnCartUpdate) {
      getApp().offCartUpdate(this._boundOnCartUpdate);
    }
  },

  /**
   * 购物车更新回调
   */
  onCartUpdate() {
    this.refreshCartQuantity();
  },

  /**
   * 本地商品过滤（搜索与分类互斥）
   * 逻辑：
   * - 有搜索关键词 → 只按名称模糊搜索（忽略分类）
   * - 无关键词有分类 → 按 category_id 精确过滤，fallback 到 category_name 匹配
   * - 都没有 → 返回全部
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
      // 统一转成字符串比较，避免类型不一致问题
      const selectedIdStr = String(this.data.selectedCategoryId);
      const selectedCategory = this.data.categories.find(c => String(c._id) === selectedIdStr);
      const categoryName = selectedCategory ? selectedCategory.name : '';

      filtered = filtered.filter(p => {
        // 优先用 category_id 精确匹配（转字符串比较）
        if (p.category_id && String(p.category_id) === selectedIdStr) {
          return true;
        }
        // 如果 category_id 不匹配或为空，用 category_name 作为 fallback
        if (p.category_name && categoryName && p.category_name === categoryName) {
          return true;
        }
        // 如果商品只有 category 字段（导入的数据），也匹配
        if (p.category && categoryName && p.category === categoryName) {
          return true;
        }
        return false;
      });
    }

    return filtered;
  },

  onShow() {
    // 页面显示时刷新购物车数量
    this.refreshCartQuantity();

    // 刷新商品列表（检查本地数据是否已同步）
    if (this.data.noLocalData) {
      this.setData({ page: 1, products: [], productImageMap: {} });
      this.loadProducts();
    }
  },

  onPullDownRefresh() {
    this.setData({ page: 1, products: [], productImageMap: {} });
    this.loadProducts();
    wx.stopPullDownRefresh();
  },

  /**
   * 触底加载更多 - 使用 onReachBottom
   */
  onReachBottom() {
    if (this.data.hasMore && !this.data.loading) {
      this.setData({ page: this.data.page + 1 });
      this.loadProducts();
    }
  },

  /**
   * 加载商品列表（优先从本地缓存）
   * @param {boolean} forceCloud - 是否强制从云端获取
   */
  async loadProducts(forceCloud = false) {
    if (this.data.loading) return;

    // 递增请求版本号，用于识别最新的请求
    const currentVersion = this.data.loadVersion + 1;
    this.setData({ loading: true, loadVersion: currentVersion });

    try {
      // 1. 先尝试从本地缓存加载（除非强制刷新）
      const localProducts = wx.getStorageSync('products') || [];

      // 检查是否是最新的请求，防止竞态条件覆盖
      if (this.data.loadVersion !== currentVersion) return;

      // 检查本地是否有商品数据
      if (!forceCloud && localProducts.length === 0) {
        this.setData({
          noLocalData: true,
          loading: false
        });
        return;
      }

      if (!forceCloud && localProducts.length > 0) {
        // 本地有缓存，进行客户端过滤和分页
        const filtered = this.filterLocalProducts(localProducts);
        const start = (this.data.page - 1) * this.data.pageSize;
        const paged = filtered.slice(start, start + this.data.pageSize);

        // 再次检查版本号
        if (this.data.loadVersion !== currentVersion) return;

        // 只从本地读取图片映射，不使用网络回退
        const localImageMap = wx.getStorageSync('productImageMap') || {};
        const imageMap = {};

        for (const p of paged) {
          // 严格从本地图片加载，没有就用默认图
          if (localImageMap[p._id]) {
            imageMap[p._id] = localImageMap[p._id];
          } else {
            imageMap[p._id] = '/images/default-product.png';
          }
        }

        this.setData({
          products: this.data.page === 1 ? paged : [...this.data.products, ...paged],
          productImageMap: imageMap,
          total: filtered.length,
          hasMore: (start + paged.length) < filtered.length,
          isFromLocalCache: true,
          loading: false
        });
        return;
      }

      // 2. 从云端获取
      const res = await cloud.callFunction({
        name: 'product/getProductList',
        data: {
          page: this.data.page,
          pageSize: this.data.pageSize,
          categoryId: this.data.selectedCategoryId,
          keyword: this.data.keyword
        }
      });

      // 检查是否是最新的请求
      if (this.data.loadVersion !== currentVersion) return;

      if (res.code === 0) {
        const products = this.data.page === 1
          ? res.data.list
          : [...this.data.products, ...res.data.list];

        // 直接从本地读取图片映射
        const localImageMap = wx.getStorageSync('productImageMap') || {};
        const imageMap = {};

        for (const p of res.data.list) {
          imageMap[p._id] = localImageMap[p._id] || '/images/default-product.png';
        }

        this.setData({
          products,
          productImageMap: imageMap,
          total: res.data.total,
          hasMore: products.length < res.data.total,
          isFromLocalCache: false,
          loading: false
        });
      }
    } catch (err) {
      console.error('Load products error:', err);
      this.setData({ loading: false });
    }
  },

  /**
   * 图片加载失败处理
   */
  onImageError(e) {
    const id = e.currentTarget.dataset.id;
    if (id) {
      const imageMap = { ...this.data.productImageMap };
      // 加载失败时使用默认图片
      imageMap[id] = '/images/default-product.png';
      this.setData({ productImageMap: imageMap });
    }
  },

  /**
   * 搜索输入（实时搜索，搜索时自动切换到全部分类）
   */
  onSearchInput(e) {
    const keyword = e.detail.value;
    // 搜索时自动清空分类选中状态，确保只搜索不叠加分类
    this.setData({
      keyword: keyword,
      selectedCategoryId: '',
      selectedCategoryName: '全部分类',
      page: 1,
      products: [],
      productImageMap: {},
      loading: false
    });
    setTimeout(() => {
      this.loadProducts();
    }, 10);
  },

  /**
   * 搜索（点击搜索按钮）
   */
  onSearch() {
    // 搜索时自动清空分类选中状态
    this.setData({
      selectedCategoryId: '',
      selectedCategoryName: '全部分类',
      page: 1,
      products: [],
      productImageMap: {},
      loading: false
    });
    setTimeout(() => {
      this.loadProducts();
    }, 10);
  },

  /**
   * 分类切换（左侧栏点击）
   * 点击分类时清空搜索关键词，只按分类过滤
   */
  onCategoryTap(e) {
    const categoryId = e.currentTarget.dataset.id;
    const categoryName = e.currentTarget.dataset.name;

    // 确保 categoryId 是字符串类型
    const normalizedCategoryId = categoryId ? String(categoryId) : '';

    // 立即重置状态，确保 UI 更新
    this.setData({
      keyword: '',
      selectedCategoryId: normalizedCategoryId,
      selectedCategoryName: categoryName || '全部分类',
      page: 1,
      products: [],
      productImageMap: {},
      loading: false  // 重置加载状态，防止竞态条件
    });

    // 延迟一小段时间确保状态已更新，然后加载
    setTimeout(() => {
      this.loadProducts();
    }, 10);
  },

  /**
   * 前往首页同步商品数据
   */
  goToHomeSync() {
    // 跳转到首页触发同步
    const app = getApp();
    wx.switchTab({
      url: '/pages/index/index',
      success: () => {
        setTimeout(() => {
          app.triggerProductSync();
        }, 500);
      }
    });
  },

  /**
   * 商品点击
   */
  onProductTap(e) {
    const id = e.currentTarget.dataset.id;
    wx.navigateTo({ url: `/pages/shop-manager/product-detail/index?id=${id}` });
  },

  /**
   * 快速添加到购物车
   */
  onQuickAdd(e) {
    const product = e.currentTarget.dataset.product;
    this.addToCart(product);
  },

  /**
   * 刷新购物车数量映射
   */
  refreshCartQuantity() {
    const cart = wx.getStorageSync('cart') || [];
    const quantityMap = {};
    cart.forEach(item => {
      quantityMap[item._id] = item.quantity;
    });
    this.setData({ cartQuantityMap: quantityMap });
  },

  /**
   * 添加商品到购物车
   */
  addToCart(product) {
    let cart = wx.getStorageSync('cart') || [];
    const existIndex = cart.findIndex(item => item._id === product._id);

    // 店员角色使用零售价，其他角色使用采购价
    const app = getApp();
    const userRole = app.globalData.userInfo?.role || '';
    const price = userRole === 'SHOP_ASSISTANT' ? (product.retail_price || 0) : (product.purchase_price || 0);

    if (existIndex >= 0) {
      cart[existIndex].quantity += 1;
    } else {
      cart.push({
        _id: product._id,
        name: product.name,
        brand: product.brand || '',
        spec: product.spec || '',
        imageUrl: product.image_url || '',
        price: price,
        quantity: 1
      });
    }

    wx.setStorageSync('cart', cart);

    // 刷新页面上的购物车数量显示
    this.refreshCartQuantity();

    // 触发购物车悬浮栏更新
    getApp().emitCartUpdate();

    wx.showToast({ title: '已添加', icon: 'success', duration: 1000 });
  },

  /**
   * 加载更多（兼容 scroll-view）
   */
  onLoadMore() {
    if (this.data.hasMore && !this.data.loading) {
      this.setData({ page: this.data.page + 1 });
      this.loadProducts();
    }
  }
});
