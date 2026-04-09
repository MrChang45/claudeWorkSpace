/**
 * @fileOverview 商品详情页面
 * @description 展示商品信息，支持数量选择和加入采购清单
 */
const cloud = require('../../../libs/cloudcall');

Page({
  data: {
    product: {},
    quantity: 1,
    subtotal: '0.00',
    cartQuantity: 0, // 当前商品在购物车中的数量
    showRetailPrice: false,
    imageUrl: '',
    loading: true,
    userRole: ''
  },

  onLoad(o) {
    if (o.id) {
      this.setData({ productId: o.id });
      this.loadProduct();
    }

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
  },

  onUnload() {
    // 取消购物车更新监听
    if (this._boundOnCartUpdate) {
      getApp().offCartUpdate(this._boundOnCartUpdate);
    }
  },

  onShow() {
    // 刷新当前商品的购物车数量
    this.refreshCartQuantity();
  },

  /**
   * 购物车更新回调
   */
  onCartUpdate() {
    this.refreshCartQuantity();
  },

  /**
   * 刷新当前商品的购物车数量
   */
  refreshCartQuantity() {
    const cart = wx.getStorageSync('cart') || [];
    const productId = this.data.productId;
    const item = cart.find(c => c._id === productId);
    this.setData({ cartQuantity: item ? item.quantity : 0 });
  },

  /**
   * 更新小计金额
   */
  updateSubtotal() {
    const { product, quantity, userRole } = this.data;
    // 店员角色使用零售价，其他角色使用采购价
    const price = userRole === 'SHOP_ASSISTANT' ? (product.retail_price || 0) : (product.purchase_price || 0);
    const subtotal = (price * quantity).toFixed(2);
    this.setData({ subtotal });
  },

  /**
   * 加载商品详情（强制从本地缓存获取）
   */
  loadProduct() {
    this.setData({ loading: true });

    try {
      // 从本地缓存获取商品列表
      const localProducts = wx.getStorageSync('products') || [];
      const productId = this.data.productId;

      // 在本地商品列表中查找
      const product = localProducts.find(p => p._id === productId);

      if (product) {
        this.setData({ product });
        // 处理图片URL（从本地图片映射获取）
        this.processImageUrl(product.image_url);
        // 初始化小计
        this.updateSubtotal();
      } else {
        wx.showToast({
          title: '商品不存在或未同步',
          icon: 'none'
        });
      }
    } catch (err) {
      console.error('Load product error:', err);
      wx.showToast({
        title: '加载失败',
        icon: 'none'
      });
    } finally {
      this.setData({ loading: false });
    }
  },

  /**
   * 处理图片URL，强制从本地图片映射获取
   */
  processImageUrl(imageUrl) {
    if (!imageUrl) {
      this.setData({ imageUrl: '/images/default-product.png' });
      return;
    }

    // 从本地图片映射获取图片路径
    const productId = this.data.productId;
    const localImageMap = wx.getStorageSync('productImageMap') || {};

    if (localImageMap[productId]) {
      this.setData({ imageUrl: localImageMap[productId] });
      console.log('[ProductDetail] Image loaded from local:', productId, localImageMap[productId]);
    } else {
      // 本地图片不存在，使用默认图
      this.setData({ imageUrl: '/images/default-product.png' });
      console.log('[ProductDetail] Image not found in local, using default:', productId);
    }
  },

  /**
   * 数量减少
   */
  onDecrease() {
    if (this.data.quantity > 1) {
      this.setData({ quantity: this.data.quantity - 1 });
      this.updateSubtotal();
    }
  },

  /**
   * 数量增加
   */
  onIncrease() {
    this.setData({ quantity: this.data.quantity + 1 });
    this.updateSubtotal();
  },

  /**
   * 数量输入
   */
  onQuantityInput(e) {
    const q = parseInt(e.detail.value, 10);
    if (q > 0) {
      this.setData({ quantity: q });
      this.updateSubtotal();
    }
  },

  /**
   * 图片加载失败时使用占位图
   */
  onImageError() {
    this.setData({ imageUrl: '' });
  },

  /**
   * 加入采购清单
   */
  onAddToCart() {
    const product = this.data.product;
    const { userRole, quantity } = this.data;
    let cart = wx.getStorageSync('cart') || [];

    // 店员角色使用零售价，其他角色使用采购价
    const price = userRole === 'SHOP_ASSISTANT' ? (product.retail_price || 0) : (product.purchase_price || 0);

    const existIndex = cart.findIndex(item => item._id === product._id);

    if (existIndex >= 0) {
      cart[existIndex].quantity += quantity;
    } else {
      cart.push({
        _id: product._id,
        name: product.name,
        brand: product.brand || '',
        spec: product.spec || '',
        imageUrl: product.image_url || '',
        price: price,
        quantity: quantity
      });
    }

    wx.setStorageSync('cart', cart);

    // 刷新当前商品的购物车数量显示
    this.refreshCartQuantity();

    // 触发购物车悬浮栏更新
    getApp().emitCartUpdate();

    wx.showToast({
      title: '已添加',
      icon: 'success',
      duration: 1000
    });
  }
});
