/**
 * @fileOverview 商品详情页面
 * @description 展示商品信息，支持数量选择和加入采购清单
 */
const cloud = require('../../libs/cloudcall');

Page({
  data: {
    product: {},
    quantity: 1,
    showRetailPrice: false,
    imageUrl: '',
    loading: true
  },

  onLoad(o) {
    if (o.id) {
      this.setData({ productId: o.id });
      this.loadProduct();
    }

    // 获取系统配置
    const app = getApp();
    const config = app.globalData.systemConfig || {};
    this.setData({ showRetailPrice: config.show_retail_price || false });
  },

  /**
   * 加载商品详情
   */
  async loadProduct() {
    this.setData({ loading: true });

    try {
      const res = await cloud.callFunction({
        name: 'product/getProductDetail',
        data: { id: this.data.productId }
      });

      if (res.code === 0) {
        const product = res.data;
        this.setData({ product });

        // 处理图片URL
        await this处理图片Url(product.image_url);
      } else {
        wx.showToast({
          title: res.message || '加载失败',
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
   * 处理图片URL，获取云存储合法链接
   */
  async 处理图片Url(imageUrl) {
    if (!imageUrl) {
      this.setData({ imageUrl: '' });
      return;
    }

    // 如果是云存储的fileID格式，直接使用
    if (imageUrl.startsWith('cloud://')) {
      try {
        const res = await wx.cloud.getTempFileURL({
          fileList: [imageUrl]
        });
        if (res.fileList && res.fileList[0] && res.fileList[0].tempFileURL) {
          this.setData({ imageUrl: res.fileList[0].tempFileURL });
        } else {
          this.setData({ imageUrl: imageUrl });
        }
      } catch (err) {
        console.error('getTempFileURL error:', err);
        this.setData({ imageUrl: imageUrl });
      }
    } else {
      // 非云存储链接，直接使用
      this.setData({ imageUrl: imageUrl });
    }
  },

  /**
   * 数量减少
   */
  onDecrease() {
    if (this.data.quantity > 1) {
      this.setData({ quantity: this.data.quantity - 1 });
    }
  },

  /**
   * 数量增加
   */
  onIncrease() {
    this.setData({ quantity: this.data.quantity + 1 });
  },

  /**
   * 数量输入
   */
  onQuantityInput(e) {
    const q = parseInt(e.detail.value, 10);
    if (q > 0) {
      this.setData({ quantity: q });
    }
  },

  /**
   * 加入采购清单
   */
  onAddToCart() {
    const product = this.data.product;
    let cart = wx.getStorageSync('cart') || [];

    const existIndex = cart.findIndex(item => item._id === product._id);
    if (existIndex >= 0) {
      cart[existIndex].quantity += this.data.quantity;
    } else {
      cart.push({
        _id: product._id,
        name: product.name,
        brand: product.brand,
        spec: product.spec,
        image_url: product.image_url,
        purchase_price: product.purchase_price,
        quantity: this.data.quantity
      });
    }

    wx.setStorageSync('cart', cart);
    wx.showToast({
      title: '已添加到采购清单',
      icon: 'success'
    });
  }
});
