/**
 * @fileOverview 店员岗首页 - 重构版
 * @description 重点突出统计功能，支持本月/上月切换
 */

const cloud = require('../../../libs/cloudcall');

Page({
  data: {
    userInfo: null,
    greeting: '',
    currentDate: '',
    currentMonthOffset: 0, // 0=本月, 1=上月
    displayMonth: '',
    todoCount: 0,
    todoDesc: '',
    stats: {
      monthAmount: '0.00',
      orderCount: 0,
      pendingCount: 0,
      approvedCount: 0,
      purchasingCount: 0,
      deliveredCount: 0,
      rejectedCount: 0
    },
    compareData: null,
    recentOrders: [],
    cartCount: 0,
    draftCount: 0,
    statusText: {
      'PENDING_AUDIT': '待审核',
      'APPROVED': '待采购',
      'REJECTED': '已驳回',
      'PURCHASING': '采购中',
      'PENDING_DELIVERY': '待到货',
      'DELIVERED': '已到货'
    }
  },

  onLoad() {
    this.initUserInfo();
    this.initDate();
  },

  onShow() {
    this.initUserInfo();
    this.initDate();
    this.loadTodoAndRecent(); // 待办+最近提报：始终显示实时数据
    this.loadStats(); // 统计数据：受月份筛选
    this.updateCartCount();
    this.updateDraftCount();
  },

  /**
   * 初始化用户信息
   */
  initUserInfo() {
    const app = getApp();
    let userInfo = app.globalData.userInfo;
    if (!userInfo) {
      userInfo = wx.getStorageSync('userInfo');
      if (userInfo) {
        app.globalData.userInfo = userInfo;
      }
    }
    this.setData({ userInfo: userInfo || {} });
  },

  /**
   * 初始化日期和问候语
   */
  initDate() {
    const now = new Date();
    const year = now.getFullYear();
    const month = now.getMonth() + 1;
    const date = now.getDate();
    const hour = now.getHours();

    let greeting = '您好';
    if (hour >= 6 && hour < 12) greeting = '早上好';
    else if (hour >= 12 && hour < 14) greeting = '中午好';
    else if (hour >= 14 && hour < 18) greeting = '下午好';
    else greeting = '晚上好';

    this.setData({
      greeting,
      currentDate: `${year}-${String(month).padStart(2, '0')}-${String(date).padStart(2, '0')}`
    });
  },

  /**
   * 切换月份（仅刷新统计，不影响待办和最近提报）
   */
  onSwitchMonth(e) {
    const offset = parseInt(e.currentTarget.dataset.offset);
    if (offset === this.data.currentMonthOffset) return;
    
    this.setData({ currentMonthOffset: offset });
    this.loadStats();
  },

  /**
   * 获取指定月份的日期范围
   */
  getMonthRange(monthOffset) {
    const now = new Date();
    let year = now.getFullYear();
    let month = now.getMonth() + 1 - monthOffset;

    if (month <= 0) {
      year -= 1;
      month += 12;
    }

    const startDate = `${year}-${String(month).padStart(2, '0')}-01`;
    const lastDay = new Date(year, month, 0).getDate();
    const endDate = `${year}-${String(month).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;
    const displayMonth = `${year}年${month}月`;

    return { startDate, endDate, displayMonth };
  },

  /**
   * 更新购物车数量
   */
  updateCartCount() {
    const cart = wx.getStorageSync('cart') || [];
    const cartCount = cart.reduce((sum, item) => sum + (item.quantity || 0), 0);
    this.setData({ cartCount });
  },

  /**
   * 加载待办提醒 + 最近提报（始终基于实时数据，不受月份筛选影响）
   */
  async loadTodoAndRecent() {
    try {
      const app = getApp();
      const userInfo = app.globalData.userInfo;
      if (!userInfo || !userInfo.id) return;

      // 1. 加载最近提报（最新3条，不限月份）
      const recentRes = await cloud.callFunctionQuiet({
        name: 'purchase/getMyPurchaseOrders',
        data: { pageSize: 3 }
      });

      if (recentRes.code === 0 && recentRes.data) {
        this.setData({ recentOrders: recentRes.data.list || [] });
      }

      // 2. 加载本月数据用于待办提醒
      const { startDate, endDate } = this.getMonthRange(0);
      const todoRes = await cloud.callFunctionQuiet({
        name: 'purchase/getMyPurchaseOrders',
        data: { pageSize: 500, startDate, endDate }
      });

      if (todoRes.code === 0 && todoRes.data) {
        const orders = todoRes.data.list || [];
        let pendingCount = 0;
        let rejectedCount = 0;
        orders.forEach(order => {
          if (order.status === 'PENDING_AUDIT') pendingCount++;
          else if (order.status === 'REJECTED') rejectedCount++;
        });

        let todoCount = pendingCount + rejectedCount;
        let todoDesc = '';
        if (pendingCount > 0 && rejectedCount > 0) {
          todoDesc = `${pendingCount}条待审核，${rejectedCount}条被驳回`;
        } else if (pendingCount > 0) {
          todoDesc = `${pendingCount}条订单待审核`;
        } else if (rejectedCount > 0) {
          todoDesc = `${rejectedCount}条订单被驳回`;
        }

        this.setData({ todoCount, todoDesc });
      }
    } catch (err) {
      console.error('Load todo and recent error:', err);
    }
  },

  /**
   * 加载统计数据（受月份筛选影响）
   */
  async loadStats() {
    try {
      const app = getApp();
      const userInfo = app.globalData.userInfo;
      if (!userInfo || !userInfo.id) return;

      const { startDate, endDate, displayMonth } = this.getMonthRange(this.data.currentMonthOffset);

      const res = await cloud.callFunctionQuiet({
        name: 'purchase/getMyPurchaseOrders',
        data: {
          pageSize: 500,
          startDate: startDate,
          endDate: endDate
        }
      });

      if (res.code === 0 && res.data) {
        const orders = res.data.list || [];

        let monthAmount = 0;
        let orderCount = orders.length;
        let pendingCount = 0;
        let approvedCount = 0;
        let purchasingCount = 0;
        let deliveredCount = 0;
        let rejectedCount = 0;

        orders.forEach(order => {
          const status = order.status;
          
          // 提报金额：除驳回外
          if (status !== 'REJECTED') {
            monthAmount += parseFloat(order.report_amount || 0);
          }

          switch (status) {
            case 'PENDING_AUDIT': pendingCount++; break;
            case 'APPROVED': approvedCount++; break;
            case 'PURCHASING': purchasingCount++; break;
            case 'PENDING_DELIVERY': deliveredCount++; break;
            case 'DELIVERED': deliveredCount++; break;
            case 'REJECTED': rejectedCount++; break;
          }
        });

        this.setData({
          displayMonth,
          stats: {
            monthAmount: monthAmount.toFixed(2),
            orderCount,
            pendingCount,
            approvedCount,
            purchasingCount,
            deliveredCount,
            rejectedCount
          }
        });

        // 加载对比数据（仅本月时）
        if (this.data.currentMonthOffset === 0) {
          this.loadCompareData(monthAmount, orderCount);
        } else {
          this.setData({ compareData: null });
        }
      }
    } catch (err) {
      console.error('Load stats error:', err);
    }
  },

  /**
   * 加载环比对比数据
   */
  async loadCompareData(currentAmount, currentCount) {
    try {
      const { startDate, endDate } = this.getMonthRange(1); // 上月

      const res = await cloud.callFunctionQuiet({
        name: 'purchase/getMyPurchaseOrders',
        data: {
          pageSize: 500,
          startDate: startDate,
          endDate: endDate
        }
      });

      if (res.code === 0 && res.data) {
        const orders = res.data.list || [];
        let lastAmount = 0;
        orders.forEach(order => {
          if (order.status !== 'REJECTED') {
            lastAmount += parseFloat(order.report_amount || 0);
          }
        });
        const lastCount = orders.length;

        // 计算变化百分比
        const amountChange = lastAmount > 0 
          ? (((currentAmount - lastAmount) / lastAmount) * 100).toFixed(1)
          : (currentAmount > 0 ? 100 : 0);
        
        const countChange = lastCount > 0
          ? (((currentCount - lastCount) / lastCount) * 100).toFixed(1)
          : (currentCount > 0 ? 100 : 0);

        this.setData({
          compareData: {
            amountChange: parseFloat(amountChange),
            countChange: parseFloat(countChange)
          }
        });
      }
    } catch (err) {
      console.error('Load compare data error:', err);
    }
  },



  /**
   * 跳转商品列表
   */
  goToProductList() {
    wx.switchTab({
      url: '/pages/shop-assistant/product-list/index'
    });
  },

  /**
   * 更新草稿数
   */
  updateDraftCount() {
    const drafts = wx.getStorageSync('draftOrders') || [];
    this.setData({ draftCount: drafts.length });
  },

  /**
   * 跳转采购清单
   */
  goToCart() {
    wx.navigateTo({ url: '/pages/shop-assistant/cart/index' });
  },

  /**
   * 跳转我的提报
   */
  goToMyOrders() {
    wx.switchTab({
      url: '/pages/shop-assistant/my-orders/index'
    });
  },

  /**
   * 跳转我的提报（带状态筛选）
   */
  goToMyOrdersWithStatus(e) {
    const status = e.currentTarget.dataset.status;
    // 由于是Tab页，不能带参数，先跳转再设置筛选
    wx.switchTab({
      url: '/pages/shop-assistant/my-orders/index',
      success: () => {
        // 通过事件或全局变量传递状态
        const app = getApp();
        app.globalData.myOrdersFilterStatus = status;
      }
    });
  },


  /**
   * 跳转订单详情
   */
  goToOrderDetail(e) {
    const id = e.currentTarget.dataset.id;
    wx.navigateTo({
      url: `/pages/shop-assistant/order-detail/index?id=${id}`
    });
  },

});
