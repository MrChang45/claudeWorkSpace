/**
 * @fileOverview 采购清单/草稿管理页面
 * @description 支持购物车管理、草稿保存和提交
 */

const cloud = require('../../../libs/cloudcall');

Page({
  data: {
    currentTab: 'cart',
    cartItems: [],
    draftOrders: [],
    cartCount: 0,
    draftCount: 0,
    totalAmount: '0.00'
  },

  onLoad() {
    // 检查是否有传入的草稿ID要编辑
    if (this.options.draftId) {
      this.editDraft(this.options.draftId);
    }
  },

  onShow() {
    this.loadCart();
    this.loadDrafts();
  },

  /**
   * 加载购物车
   */
  loadCart() {
    const cart = wx.getStorageSync('cart') || [];
    const app = getApp();
    const userRole = app.globalData.userInfo?.role || '';

    let total = 0;
    cart.forEach(item => {
      // 店员角色使用零售价(price字段)，其他角色使用采购价(purchasePrice字段)，数据库价格单位是分，需要转换为元
      const price = userRole === 'SHOP_ASSISTANT' ? (item.price || 0) : (item.purchasePrice || 0);
      total += price * (item.quantity || 0);
    });

    this.setData({
      cartItems: cart,
      cartCount: cart.length,
      totalAmount: (total / 100).toFixed(2)  // 分转元
    });
  },

  /**
   * 加载草稿列表
   */
  loadDrafts() {
    const drafts = wx.getStorageSync('draftOrders') || [];
    // 格式化时间
    drafts.forEach(draft => {
      draft.formattedTime = this.formatTime(draft.updatedAt);
    });

    this.setData({
      draftOrders: drafts,
      draftCount: drafts.length
    });
  },

  /**
   * 格式化时间
   */
  formatTime(timestamp) {
    if (!timestamp) return '';
    const date = new Date(timestamp);
    return `${date.getMonth() + 1}月${date.getDate()}日 ${date.getHours()}:${String(date.getMinutes()).padStart(2, '0')}`;
  },

  /**
   * Tab切换
   */
  onSwitchTab(e) {
    const tab = e.currentTarget.dataset.tab;
    this.setData({ currentTab: tab });
  },

  /**
   * 数量减少
   */
  onDecrease(e) {
    const id = e.currentTarget.dataset.id;
    this.updateCartQuantity(id, -1);
  },

  /**
   * 数量增加
   */
  onIncrease(e) {
    const id = e.currentTarget.dataset.id;
    this.updateCartQuantity(id, 1);
  },

  /**
   * 更新购物车数量
   */
  updateCartQuantity(productId, delta) {
    let cart = wx.getStorageSync('cart') || [];
    const index = cart.findIndex(item => item._id === productId);

    if (index >= 0) {
      cart[index].quantity += delta;
      if (cart[index].quantity <= 0) {
        cart.splice(index, 1);
      }
      wx.setStorageSync('cart', cart);
      this.loadCart();
    }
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

          // 通知所有页面刷新购物车数量
          getApp().emitCartUpdate();

          this.loadCart();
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
    if (this.data.cartItems.length === 0) {
      wx.showToast({ title: '清单为空', icon: 'none' });
      return;
    }

    const app = getApp();
    const userRole = app.globalData.userInfo?.role || '';
    const drafts = wx.getStorageSync('draftOrders') || [];

    // 店员角色使用零售价(price字段)，其他角色使用采购价(purchasePrice字段)
    const totalAmount = this.data.cartItems.reduce((sum, item) => {
      const price = userRole === 'SHOP_ASSISTANT' ? (item.price || 0) : (item.purchasePrice || 0);
      return sum + price * (item.quantity || 0);
    }, 0);
    const totalQuantity = this.data.cartItems.reduce((sum, item) =>
      sum + (item.quantity || 0), 0);

    const newDraft = {
      draftId: 'draft_' + Date.now(),
      items: JSON.parse(JSON.stringify(this.data.cartItems)),
      totalAmount: Number((totalAmount / 100).toFixed(2)),  // 分转元
      totalQuantity,
      createdAt: Date.now(),
      updatedAt: Date.now()
    };

    drafts.unshift(newDraft);
    wx.setStorageSync('draftOrders', drafts);

    // 清空当前购物车
    wx.removeStorageSync('cart');

    // 通知所有页面刷新购物车数量
    getApp().emitCartUpdate();

    wx.showToast({ title: '已保存草稿', icon: 'success' });
    this.loadCart();
    this.loadDrafts();

    // 切换到草稿Tab（drafts 与 wxml 中的 data-tab 值一致）
    this.setData({ currentTab: 'drafts' });
  },

  /**
   * 编辑草稿
   */
  onEditDraft(e) {
    const draftId = e.currentTarget.dataset.id;
    const drafts = wx.getStorageSync('draftOrders') || [];
    const draft = drafts.find(d => d.draftId === draftId);

    if (draft) {
      // 将草稿中的商品加载到购物车
      wx.setStorageSync('cart', draft.items);
      // 删除该草稿
      const newDrafts = drafts.filter(d => d.draftId !== draftId);
      wx.setStorageSync('draftOrders', newDrafts);

      // 通知所有页面刷新购物车数量
      getApp().emitCartUpdate();

      wx.showToast({ title: '已加载到采购清单', icon: 'success' });
      this.loadCart();
      this.loadDrafts();

      // 切换到购物车Tab
      this.setData({ currentTab: 'cart' });

      // 跳转到商品列表继续选购
      wx.switchTab({ url: '/pages/shop-manager/product-list/index' });
    }
  },

  /**
   * 提交草稿
   */
  async onSubmitDraft(e) {
    const draftId = e.currentTarget.dataset.id;
    const drafts = wx.getStorageSync('draftOrders') || [];
    const draft = drafts.find(d => d.draftId === draftId);

    if (!draft) return;

    wx.showModal({
      title: '确认提交',
      content: `提交后将创建采购单，共${draft.items.length}种商品，合计¥${draft.totalAmount}`,
      success: async (res) => {
        if (res.confirm) {
          try {
            // 准备提交数据
            const items = draft.items.map(item => ({
              product_id: item._id,
              quantity: item.quantity
            }));

            const result = await cloud.callFunction({
              name: 'purchase/createPurchaseOrder',
              data: { items }
            });

            if (result.code === 0) {
              // 删除草稿
              const newDrafts = drafts.filter(d => d.draftId !== draftId);
              wx.setStorageSync('draftOrders', newDrafts);

              wx.showToast({ title: '提交成功', icon: 'success' });
              this.loadDrafts();

              // 跳转到我的提报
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
  async onSubmitOrder() {
    if (this.data.cartItems.length === 0) {
      wx.showToast({ title: '清单为空', icon: 'none' });
      return;
    }

    wx.showModal({
      title: '确认提交',
      content: `共 ${this.data.cartItems.length} 种商品，合计 ¥${this.data.totalAmount}`,
      success: async (res) => {
        if (res.confirm) {
          try {
            const items = this.data.cartItems.map(item => ({
              product_id: item._id,
              quantity: item.quantity
            }));

            const result = await cloud.callFunction({
              name: 'purchase/createPurchaseOrder',
              data: { items }
            });

            if (result.code === 0) {
              // 清空购物车
              wx.removeStorageSync('cart');

              // 通知所有页面刷新购物车数量
              getApp().emitCartUpdate();

              wx.showToast({ title: '提交成功', icon: 'success' });
              this.loadCart();

              // 跳转到我的提报并默认选中待审核
              setTimeout(() => {
                wx.switchTab({
                  url: '/pages/shop-manager/my-orders/index?status=PENDING_AUDIT'
                });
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
