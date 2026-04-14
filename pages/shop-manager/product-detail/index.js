/**
 * @fileOverview 店长商品详情页面
 * @description 展示商品信息，图片本地优先，购物车浮动栏，采购价计算
 */
const imageCache = require('../../../utils/imageCache');

Page({
  data: {
    product: {},
    quantity: 1,
    cartQuantity: 0,
    imageUrl: '',
    loading: true,
    hasCart: false,
    productId: '',
    subtotalAmount: '0.00'
  },

  onLoad(options) {
    if (options.id) {
      this.setData({ productId: options.id });
      this.loadProduct();
    }

    // 注册购物车更新监听
    const app = getApp();
    this._boundOnCartUpdate = this.onCartUpdate.bind(this);
    app.onCartUpdate(this._boundOnCartUpdate);
  },

  onUnload() {
    if (this._boundOnCartUpdate) {
      getApp().offCartUpdate(this._boundOnCartUpdate);
    }
  },

  onShow() {
    this.refreshCartQuantity();
    this.updateHasCart();
  },

  /**
   * 购物车更新回调
   */
  onCartUpdate() {
    this.refreshCartQuantity();
    this.updateHasCart();
  },

  /**
   * 更新是否有购物车商品
   */
  updateHasCart() {
    const cart = wx.getStorageSync('cart') || [];
    this.setData({ hasCart: cart.length > 0 });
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
   * 加载商品详情（从本地缓存获取，失败则从云端加载）
   */
  async loadProduct() {
    this.setData({ loading: true });

    try {
      const localProducts = wx.getStorageSync('products') || [];
      const productId = this.data.productId;
      const product = localProducts.find(p => p._id === productId);

      if (product) {
        this.initProduct(product);
      } else {
        // 本地缓存没有，从云端加载
        await this.loadProductFromCloud();
      }
    } catch (err) {
      console.error('Load product error:', err);
      this.setData({ loading: false });
      wx.showToast({ title: '加载失败', icon: 'none' });
    }
  },

  /**
   * 从云端加载商品
   */
  async loadProductFromCloud() {
    try {
      const cloud = require('../../../libs/cloudcall');
      const res = await cloud.callFunctionQuiet({
        name: 'product/getProductList',
        data: { page: 1, pageSize: 500 }
      });

      if (res.code === 0 && res.data) {
        const allProducts = res.data.list || [];
        wx.setStorageSync('products', allProducts);

        const product = allProducts.find(p => p._id === this.data.productId);
        if (product) {
          this.initProduct(product);
          return;
        }
      }

      this.setData({ loading: false });
      wx.showToast({ title: '商品不存在或已下架', icon: 'none' });
    } catch (err) {
      console.error('Load product from cloud error:', err);
      this.setData({ loading: false });
      wx.showToast({ title: '加载失败', icon: 'none' });
    }
  },

  /**
   * 初始化商品数据
   */
  initProduct(product) {
    // 处理图片：本地优先，网络回退，异步缓存
    const cachedImage = imageCache.getImageSync(product._id, product.image_url);

    this.setData({
      product,
      imageUrl: cachedImage,
      loading: false
    });
    this.updateSubtotal();

    // 异步缓存网络图片
    if (product.image_url && !imageCache.getLocalImage(product._id)) {
      imageCache.saveImageToLocal(product._id, product.image_url);
    }
  },

  /**
   * 更新小计金额
   */
  updateSubtotal() {
    const product = this.data.product;
    const quantity = this.data.quantity;
    // retail_price 已是分单位，直接计算
    const retailPrice = product.retail_price || 0;
    const subtotal = retailPrice * quantity;
    this.setData({ subtotalAmount: (subtotal / 100).toFixed(2) });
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
   * 图片加载失败
   */
  onImageError() {
    this.setData({ imageUrl: '/images/default-product.png' });
  },

  /**
   * 加入采购清单
   */
  onAddToCart() {
    const product = this.data.product;
    const { quantity } = this.data;
    let cart = wx.getStorageSync('cart') || [];

    // retail_price 已是分单位，直接存储
    const retailPrice = Math.round(product.retail_price || 0);

    // 获取本地缓存图片
    const localImage = imageCache.getLocalImage(product._id);

    const existIndex = cart.findIndex(item => item._id === product._id);

    if (existIndex >= 0) {
      cart[existIndex].quantity += quantity;
    } else {
      cart.push({
        _id: product._id,
        name: product.name,
        brand: product.brand || '',
        spec: product.spec || '',
        imageUrl: localImage || product.image_url || '',
        retailPrice: retailPrice,
        price: retailPrice,
        quantity: quantity
      });
    }

    wx.setStorageSync('cart', cart);

    // 重置数量为1
    this.setData({ quantity: 1 });
    this.refreshCartQuantity();
    this.updateHasCart();

    // 通知购物车浮动栏更新
    getApp().emitCartUpdate && getApp().emitCartUpdate();

    wx.showToast({ title: '已加入采购清单', icon: 'success', duration: 1000 });
  },

  /**
   * 返回
   */
  goBack() {
    wx.navigateBack({ delta: 1 });
  }
});
