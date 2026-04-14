/**
 * @fileOverview 店长采购清单页面
 * @description 购物车管理，草稿功能，图片本地缓存，销售价计算
 */

const cloud = require('../../../libs/cloudcall');
const imageCache = require('../../../utils/imageCache');

Page({
  data: {
    cartItems: [],
    imageMap: {},
    totalAmount: '0.00',
    totalQuantity: 0,
    draftOrders: [],
    draftCount: 0,
    showDrafts: false,
    resubmitOrderId: '' // 重新提报的原订单ID
  },

  onLoad(options) {
    if (options.resubmit === '1' && options.orderId) {
      this.setData({ resubmitOrderId: options.orderId });
    }
  },

  onShow() {
    this.loadCart();
    this.loadDrafts();
  },

  /**
   * 获取商品的有效价格（分）- 优先销售价，兜底采购价
   */
  getItemPrice(item) {
    return item.retailPrice || item.price || item.purchasePrice || 0;
  },

  /**
   * 加载购物车
   */
  loadCart() {
    const cart = wx.getStorageSync('cart') || [];

    const imageMap = {};
    // 修复每个item的price字段，确保有有效值
    const fixedCart = cart.map(item => {
      const effectivePrice = this.getItemPrice(item);
      // 确保 price 字段有值（分）
      if (!item.price || item.price === 0) {
        item.price = effectivePrice;
      }
      // 确保 retailPrice 字段有值
      if (!item.retailPrice || item.retailPrice === 0) {
        item.retailPrice = effectivePrice;
      }

      // 处理图片
      const localImage = imageCache.getLocalImage(item._id);
      if (localImage) {
        imageMap[item._id] = localImage;
      } else if (item.imageUrl) {
        imageMap[item._id] = item.imageUrl;
        imageCache.saveImageToLocal(item._id, item.imageUrl);
      }

      return item;
    });

    // 回写修复后的数据到storage
    wx.setStorageSync('cart', fixedCart);

    let total = 0;
    let totalQty = 0;
    fixedCart.forEach(item => {
      const price = this.getItemPrice(item);
      total += price * (item.quantity || 0);
      totalQty += (item.quantity || 0);
    });

    this.setData({
      cartItems: fixedCart,
      imageMap,
      totalAmount: (total / 100).toFixed(2),
      totalQuantity: totalQty
    });
  },

  /**
   * 加载草稿列表
   */
  loadDrafts() {
    const drafts = wx.getStorageSync('draftOrders') || [];
    drafts.forEach(d => {
      d.formattedTime = this.formatTime(d.updatedAt || d.createdAt);
    });
    this.setData({
      draftOrders: drafts,
      draftCount: drafts.length
    });
  },

  /**
   * 格式化时间
   */
  formatTime(ts) {
    if (!ts) return '';
    const d = new Date(ts);
    return `${d.getMonth() + 1}月${d.getDate()}日 ${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;
  },

  /**
   * 展开/收起草稿
   */
  onToggleDrafts() {
    this.setData({ showDrafts: !this.data.showDrafts });
  },

  /**
   * 图片加载失败
   */
  onImageError(e) {
    const id = e.currentTarget.dataset.id;
    if (id) {
      this.setData({ [`imageMap.${id}`]: '/images/default-product.png' });
    }
  },

  /**
   * 数量减少
   */
  onDecrease(e) {
    const id = e.currentTarget.dataset.id;
    this.updateQuantity(id, -1);
  },

  /**
   * 数量增加
   */
  onIncrease(e) {
    const id = e.currentTarget.dataset.id;
    this.updateQuantity(id, 1);
  },

  /**
   * 更新数量 - 直接修改data和storage，避免全量loadCart
   */
  updateQuantity(productId, delta) {
    let cart = wx.getStorageSync('cart') || [];
    const index = cart.findIndex(item => item._id === productId);

    if (index < 0) return;

    cart[index].quantity += delta;
    if (cart[index].quantity <= 0) {
      cart.splice(index, 1);
    }
    wx.setStorageSync('cart', cart);

    // 重新计算总价
    let total = 0;
    let totalQty = 0;
    cart.forEach(item => {
      const price = this.getItemPrice(item);
      total += price * (item.quantity || 0);
      totalQty += (item.quantity || 0);
    });

    this.setData({
      cartItems: cart,
      totalAmount: (total / 100).toFixed(2),
      totalQuantity: totalQty
    });

    getApp().emitCartUpdate && getApp().emitCartUpdate();
  },

  /**
   * 删除商品
   */
  onDeleteItem(e) {
    const id = e.currentTarget.dataset.id;
    wx.showModal({
      title: '确认删除',
      content: '确定要删除该商品吗？',
      success: (res) => {
        if (res.confirm) {
          let cart = wx.getStorageSync('cart') || [];
          cart = cart.filter(item => item._id !== id);
          wx.setStorageSync('cart', cart);
          this.loadCart();
          getApp().emitCartUpdate && getApp().emitCartUpdate();
        }
      }
    });
  },

  /**
   * 去选购
   */
  onGoShopping() {
    wx.switchTab({ url: '/pages/shop-manager/product-list/index' });
  },

  /**
   * 保存为草稿
   */
  onSaveDraft() {
    const cart = this.data.cartItems;
    if (cart.length === 0) {
      wx.showToast({ title: '清单为空', icon: 'none' });
      return;
    }

    const drafts = wx.getStorageSync('draftOrders') || [];
    const totalAmount = cart.reduce((sum, item) => {
      return sum + this.getItemPrice(item) * (item.quantity || 0);
    }, 0);
    const totalQuantity = cart.reduce((sum, item) => sum + (item.quantity || 0), 0);

    const newDraft = {
      draftId: 'draft_' + Date.now(),
      items: JSON.parse(JSON.stringify(cart)),
      totalAmount: Number((totalAmount / 100).toFixed(2)),
      totalQuantity,
      resubmitOrderId: this.data.resubmitOrderId || undefined, // 保存重新提报订单ID
      createdAt: Date.now(),
      updatedAt: Date.now()
    };

    drafts.unshift(newDraft);
    wx.setStorageSync('draftOrders', drafts);
    wx.removeStorageSync('cart');
    getApp().emitCartUpdate && getApp().emitCartUpdate();

    wx.showToast({ title: '已保存草稿', icon: 'success' });
    this.setData({ showDrafts: true });
    this.loadCart();
    this.loadDrafts();
  },

  /**
   * 编辑草稿（加载到购物车继续编辑）
   */
  onEditDraft(e) {
    const draftId = e.currentTarget.dataset.id;
    const drafts = wx.getStorageSync('draftOrders') || [];
    const draft = drafts.find(d => d.draftId === draftId);

    if (!draft) return;

    wx.showModal({
      title: '继续编辑',
      content: '草稿商品将加载到采购清单，是否继续？',
      success: (res) => {
        if (res.confirm) {
          // 如果购物车已有商品，合并
          let cart = wx.getStorageSync('cart') || [];
          for (const item of draft.items) {
            // 修复草稿中的价格字段
            if (!item.price || item.price === 0) {
              item.price = item.retailPrice || item.purchasePrice || 0;
            }
            const exist = cart.find(c => c._id === item._id);
            if (exist) {
              exist.quantity += item.quantity;
            } else {
              cart.push(item);
            }
          }

          // 删除该草稿
          const newDrafts = drafts.filter(d => d.draftId !== draftId);
          wx.setStorageSync('draftOrders', newDrafts);
          wx.setStorageSync('cart', cart);
          getApp().emitCartUpdate && getApp().emitCartUpdate();

          wx.showToast({ title: '已加载到清单', icon: 'success' });
          this.setData({ showDrafts: false });
          this.loadCart();
          this.loadDrafts();
        }
      }
    });
  },

  /**
   * 直接提交草稿
   */
  onSubmitDraft(e) {
    const draftId = e.currentTarget.dataset.id;
    const drafts = wx.getStorageSync('draftOrders') || [];
    const draft = drafts.find(d => d.draftId === draftId);

    if (!draft) return;

    wx.showModal({
      title: '确认提交',
      content: `共${draft.items.length}种商品，合计¥${draft.totalAmount}`,
      success: async (res) => {
        if (res.confirm) {
          try {
            const items = draft.items.map(item => ({
              product_id: item._id,
              quantity: item.quantity
            }));

            const result = await cloud.callFunction({
              name: 'purchase/createPurchaseOrder',
              data: {
                items,
                resubmitOrderId: draft.resubmitOrderId || this.data.resubmitOrderId || undefined
              }
            });

            if (result.code === 0) {
              const newDrafts = drafts.filter(d => d.draftId !== draftId);
              wx.setStorageSync('draftOrders', newDrafts);

              wx.showToast({ title: result.message || '提交成功', icon: 'success' });
              this.loadDrafts();

              setTimeout(() => {
                wx.switchTab({ url: '/pages/shop-manager/my-orders/index' });
              }, 1500);
            } else {
              wx.showToast({ title: result.message || '提交失败', icon: 'none' });
            }
          } catch (err) {
            console.error('Submit draft error:', err);
            wx.showToast({ title: '提交失败', icon: 'none' });
          }
        }
      }
    });
  },

  /**
   * 删除草稿
   */
  onDeleteDraft(e) {
    const draftId = e.currentTarget.dataset.id;
    wx.showModal({
      title: '确认删除',
      content: '确定要删除该草稿吗？',
      success: (res) => {
        if (res.confirm) {
          const drafts = wx.getStorageSync('draftOrders') || [];
          const newDrafts = drafts.filter(d => d.draftId !== draftId);
          wx.setStorageSync('draftOrders', newDrafts);
          this.loadDrafts();
          wx.showToast({ title: '已删除', icon: 'success' });
        }
      }
    });
  },

  /**
   * 提交申请（当前购物车）
   */
  onSubmitOrder() {
    const cart = this.data.cartItems;
    if (cart.length === 0) {
      wx.showToast({ title: '清单为空', icon: 'none' });
      return;
    }

    wx.showModal({
      title: '确认提交',
      content: `共 ${cart.length} 种商品，合计 ¥${this.data.totalAmount}`,
      success: async (res) => {
        if (res.confirm) {
          try {
            const items = cart.map(item => ({
              product_id: item._id,
              quantity: item.quantity
            }));

            const result = await cloud.callFunction({
              name: 'purchase/createPurchaseOrder',
              data: { items }
            });

            if (result.code === 0) {
              wx.removeStorageSync('cart');
              getApp().emitCartUpdate && getApp().emitCartUpdate();

              wx.showToast({ title: '提交成功', icon: 'success' });

              setTimeout(() => {
                wx.switchTab({ url: '/pages/shop-manager/my-orders/index' });
              }, 1500);
            } else {
              wx.showToast({ title: result.message || '提交失败', icon: 'none' });
            }
          } catch (err) {
            console.error('Submit order error:', err);
            wx.showToast({ title: '提交失败', icon: 'none' });
          }
        }
      }
    });
  }
});
