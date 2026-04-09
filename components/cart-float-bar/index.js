/**
 * @fileOverview 购物车悬浮栏组件
 * @description 显示总数量/金额，点击展开详情面板
 */

Component({
  properties: {
    // 可选：外部传入购物车数据，不传则自动读取本地存储
    cartData: {
      type: Array,
      value: null
    },
    // 是否有底部TabBar（Tab页传true，子页面传false）
    hasTabBar: {
      type: Boolean,
      value: true
    }
  },

  data: {
    showPanel: false,
    cartItems: [],
    totalQuantity: 0,
    totalAmount: 0,
    userRole: ''
  },

  lifetimes: {
    attached() {
      // 获取用户角色
      const app = getApp();
      const userInfo = app.globalData.userInfo || {};
      this.setData({ userRole: userInfo.role || '' });

      this.loadCartData();
      // 保存绑定后的函数引用，以便后续取消
      this._boundOnCartUpdate = this.onCartUpdate.bind(this);
      app.onCartUpdate(this._boundOnCartUpdate);
    },
    detached() {
      const app = getApp();
      if (this._boundOnCartUpdate) {
        app.offCartUpdate(this._boundOnCartUpdate);
      }
    }
  },

  pageLifetimes: {
    show() {
      this.loadCartData();
    }
  },

  methods: {
    /**
     * 购物车更新回调
     */
    onCartUpdate() {
      const cart = wx.getStorageSync('cart') || [];
      this.calculateTotals(cart);
    },

    /**
     * 从本地存储加载购物车数据
     */
    loadCartData() {
      const cart = wx.getStorageSync('cart') || [];
      this.calculateTotals(cart);
    },

    /**
     * 计算总计
     */
    calculateTotals(cart) {
      const app = getApp();
      const userRole = app.globalData.userInfo?.role || '';

      const totalQuantity = cart.reduce((sum, item) => sum + (item.quantity || 0), 0);
      // 店员角色使用零售价(price字段=retailPrice)，其他角色使用采购价(purchasePrice字段)，数据库价格单位是分
      let totalAmount;
      if (userRole === 'SHOP_ASSISTANT') {
        totalAmount = cart.reduce((sum, item) =>
          sum + ((item.retailPrice || item.price || 0) * (item.quantity || 0)), 0);
      } else {
        totalAmount = cart.reduce((sum, item) =>
          sum + ((item.purchasePrice || 0) * (item.quantity || 0)), 0);
      }

      this.setData({
        cartItems: cart,
        totalQuantity,
        totalAmount: this.formatAmount(totalAmount)
      });
    },

    /**
     * 格式化金额（分转元）
     */
    formatAmount(amount) {
      // 分转元，除以100
      return Number(amount / 100).toFixed(2);
    },

    /**
     * 点击悬浮栏
     */
    onBarTap() {
      this.setData({ showPanel: true });
    },

    /**
     * 点击面板（阻止冒泡）
     * 注意：catchtap 已经阻止冒泡，此处仅作防御性处理
     */
    onPanelTap(e) {
      if (e.stopPropagation) {
        e.stopPropagation();
      }
    },

    /**
     * 关闭面板
     */
    onClosePanel() {
      this.setData({ showPanel: false });
    },

    /**
     * 点击提交申请 - 根据角色跳转不同页面
     */
    onSubmitTap(e) {
      if (e.stopPropagation) {
        e.stopPropagation();
      }
      if (this.data.totalQuantity === 0) {
        wx.showToast({ title: '请先添加商品', icon: 'none' });
        return;
      }

      const app = getApp();
      const userRole = app.globalData.userInfo?.role || '';

      if (userRole === 'SHOP_ASSISTANT') {
        wx.navigateTo({ url: '/pages/shop-assistant/cart/index' });
      } else if (userRole === 'SHOP_MANAGER') {
        wx.navigateTo({ url: '/pages/shop-manager/cart/index' });
      } else {
        wx.navigateTo({ url: '/pages/shop-assistant/cart/index' });
      }
    },

    /**
     * 数量减少
     */
    onDecrease(e) {
      if (e.stopPropagation) {
        e.stopPropagation();
      }
      const id = e.currentTarget.dataset.id;
      this.updateQuantity(id, -1);
    },

    /**
     * 数量增加
     */
    onIncrease(e) {
      if (e.stopPropagation) {
        e.stopPropagation();
      }
      const id = e.currentTarget.dataset.id;
      this.updateQuantity(id, 1);
    },

    /**
     * 更新商品数量
     */
    updateQuantity(productId, delta) {
      let cart = wx.getStorageSync('cart') || [];
      const index = cart.findIndex(item => item._id === productId);

      if (index >= 0) {
        cart[index].quantity += delta;
        if (cart[index].quantity <= 0) {
          cart.splice(index, 1);
        }
        wx.setStorageSync('cart', cart);
        this.calculateTotals(cart);

        // 通知所有页面刷新购物车数量
        getApp().emitCartUpdate();
      }
    },

    /**
     * 删除商品
     */
    onDeleteItem(e) {
      if (e.stopPropagation) {
        e.stopPropagation();
      }
      const id = e.currentTarget.dataset.id;
      let cart = wx.getStorageSync('cart') || [];
      cart = cart.filter(item => item._id !== id);
      wx.setStorageSync('cart', cart);
      this.calculateTotals(cart);

      if (cart.length === 0) {
        this.setData({ showPanel: false });
      }

      // 通知所有页面刷新购物车数量
      getApp().emitCartUpdate();
    },

    /**
     * 清空购物车
     */
    onClearAll() {
      wx.showModal({
        title: '确认清空',
        content: '确定要清空购物车吗？',
        success: (res) => {
          if (res.confirm) {
            wx.setStorageSync('cart', []);
            this.calculateTotals([]);
            this.setData({ showPanel: false });

            // 通知所有页面刷新购物车数量
            getApp().emitCartUpdate();
          }
        }
      });
    }
  }
});
