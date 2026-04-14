/**
 * @fileOverview 采购岗商品详情页面
 * @description 展示商品信息，支持数量选择和加入采购清单，图片本地优先，云端兜底
 */
const cloud = require('../../../libs/cloudcall');
const imageCache = require('../../../utils/imageCache');

Page({
  data: {
    product: {},
    quantity: 1,
    subtotalAmount: '0.00',
    cartQuantity: 0,
    hasCart: false,
    imageUrl: '',
    loading: true,
    productId: '',
    userRole: ''
  },

  onLoad(options) {
    if (options.id) {
      this.setData({ productId: options.id });
      this.loadProduct();
    }

    const app = getApp();
    const userInfo = app.globalData.userInfo || {};
    this.setData({
      userRole: userInfo.role || ''
    });

    // 注册购物车更新监听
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
   * 更新小计金额
   * 云函数返回 retail_price 为分，需要转为元显示
   */
  updateSubtotal() {
    const product = this.data.product;
    const quantity = this.data.quantity;
    // retail_price 是分单位，转为元后计算
    const price = (product.retail_price || 0) / 100;
    const subtotal = price * quantity;
    this.setData({ subtotalAmount: subtotal.toFixed(2) });
  },

  /**
   * 加载商品详情（本地缓存优先，云端兜底）
   */
  loadProduct() {
    this.setData({ loading: true });

    try {
      const localProducts = wx.getStorageSync('products') || [];
      const productId = this.data.productId;
      const product = localProducts.find(p => p._id === productId);

      if (product) {
        this.initProduct(product);
      } else {
        // 本地找不到，从云端加载
        this.loadProductFromCloud();
      }
    } catch (err) {
      console.error('Load product error:', err);
      wx.showToast({ title: '加载失败', icon: 'none' });
      this.setData({ loading: false });
    }
  },

  /**
   * 初始化商品数据（公共逻辑）
   */
  initProduct(product) {
    // 使用 imageCache 获取图片（本地优先，网络回退）
    const imageUrl = imageCache.getImageSync(product._id, product.image_url);

    this.setData({
      product,
      imageUrl,
      loading: false
    });
    this.updateSubtotal();

    // 异步缓存网络图片
    if (product.image_url && !imageCache.getLocalImage(product._id)) {
      imageCache.saveImageToLocal(product._id, product.image_url);
    }
  },

  /**
   * 从云端加载商品（兜底逻辑）
   */
  async loadProductFromCloud() {
    try {
      const res = await cloud.callFunction({
        name: 'product/getProductList',
        data: { page: 1, pageSize: 500 }
      });

      if (res.code === 0 && res.data) {
        const allProducts = res.data.list || [];
        // 更新本地缓存
        wx.setStorageSync('products', allProducts);

        const product = allProducts.find(p => p._id === this.data.productId);
        if (product) {
          this.initProduct(product);
          return;
        }
      }

      wx.showToast({ title: '商品不存在或已下架', icon: 'none' });
      this.setData({ loading: false });
    } catch (err) {
      console.error('Load product from cloud error:', err);
      wx.showToast({ title: '加载失败', icon: 'none' });
      this.setData({ loading: false });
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
   * 图片加载失败
   */
  onImageError() {
    this.setData({ imageUrl: '/images/default-product.png' });
  },

  /**
   * 返回
   */
  goBack() {
    wx.navigateBack({ delta: 1 });
  },

  /**
   * 编辑商品
   */
  onEditProduct() {
    const productId = this.data.productId;
    wx.navigateTo({
      url: `/pages/purchaser/product-edit/index?id=${productId}`
    });
  },

  /**
   * 加入采购清单
   * 价格转为分存储，与购物车数据格式保持一致
   */
  onAddToCart() {
    const product = this.data.product;
    const { quantity } = this.data;

    // 价格转为分存储
    const retailPrice = product.retail_price || 0;

    let cart = wx.getStorageSync('cart') || [];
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
        retailPrice: retailPrice,  // 分单位
        price: retailPrice,        // 分单位（兼容字段）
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
  }
});
