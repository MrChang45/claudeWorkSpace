/**
 * @fileOverview 店长订单详情页
 * @description 订单状态、明细、图片本地缓存、重新提报
 */

const cloud = require('../../../libs/cloudcall');
const imageCache = require('../../../utils/imageCache');

Page({
  data: {
    orderId: '',
    order: {},
    items: [],
    orderStatusText: {
      PENDING_AUDIT: '待审核',
      APPROVED: '待采购',
      REJECTED: '已驳回',
      PURCHASING: '采购中',
      PENDING_DELIVERY: '待到货',
      DELIVERED: '已到货'
    },
    statusIcon: {
      PENDING_AUDIT: '⏳',
      APPROVED: '✅',
      REJECTED: '❌',
      PURCHASING: '📦',
      PENDING_DELIVERY: '🚚',
      DELIVERED: '🎉'
    },
    statusDesc: ''
  },

  onLoad(options) {
    if (options.id) {
      this.setData({ orderId: options.id });
      this.loadOrderDetail();
    }
  },

  /**
   * 标记驳回订单为已查看
   */
  markRejectedAsViewed(orderId) {
    const viewedOrders = wx.getStorageSync('viewedRejectedOrders') || [];
    if (!viewedOrders.includes(orderId)) {
      viewedOrders.push(orderId);
      wx.setStorageSync('viewedRejectedOrders', viewedOrders);
    }
  },

  /**
   * 获取已查看的驳回订单ID列表
   */
  getViewedRejectedOrders() {
    return wx.getStorageSync('viewedRejectedOrders') || [];
  },

  async loadOrderDetail() {
    try {
      wx.showLoading({ title: '加载中...' });
      const res = await cloud.callFunction({
        name: 'purchase/getPurchaseOrderDetail',
        data: { id: this.data.orderId }
      });

      if (res.code === 0) {
        const order = res.data.order;

        // 如果是驳回订单，标记为已查看
        if (order.status === 'REJECTED') {
          this.markRejectedAsViewed(order._id);
        }

        // 格式化时间
        if (order.created_at) {
          const d = new Date(order.created_at);
          order.created_at = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
        }

        // 金额差异
        let amountDiff = 0;
        let diffType = '';
        if (order.actual_amount && order.report_amount) {
          amountDiff = order.actual_amount - order.report_amount;
          if (amountDiff > 0) {
            diffType = 'danger';
          } else if (amountDiff < 0) {
            diffType = 'success';
          }
          amountDiff = Math.abs(amountDiff).toFixed(2);
        }

        // 金额处理
        if (order.report_amount) {
          order.report_amount = order.report_amount.toFixed(2);
        }
        if (order.actual_amount) {
          order.actual_amount = order.actual_amount.toFixed(2);
        }

        // 商品明细 - 处理图片缓存、状态标识
        const items = (res.data.items || []).map(item => {
          // 图片本地优先，网络回退，异步缓存
          if (item.product_id && item.image_url) {
            item.imageMap = imageCache.getImageSync(item.product_id, item.image_url);
          } else if (item.image_url) {
            item.imageMap = item.image_url;
          }
          // 数量状态标识
          if (!item.actual_quantity || item.actual_quantity === 0) {
            item.qtyStatus = 'not-purchased';
          } else if (item.actual_quantity !== item.quantity) {
            item.qtyStatus = 'qty-mismatch';
          } else {
            item.qtyStatus = '';
          }
          return item;
        });

        this.setData({
          order,
          items,
          statusDesc: this.getStatusDesc(order.status),
          amountDiff: amountDiff || '',
          diffType: diffType || ''
        });
      } else {
        wx.showToast({ title: res.message || '加载失败', icon: 'none' });
      }
    } catch (err) {
      console.error('Load order detail error:', err);
      wx.showToast({ title: '加载失败', icon: 'none' });
    } finally {
      wx.hideLoading();
    }
  },

  getStatusDesc(status) {
    const descMap = {
      PENDING_AUDIT: '等待审核岗审核，请耐心等候',
      APPROVED: '已审核通过，等待采购执行',
      REJECTED: '审核未通过，请查看原因后重新提报',
      PURCHASING: '采购执行中，请等待到货',
      PENDING_DELIVERY: '商品采购完成，等待送达门店',
      DELIVERED: '货物已送达门店，签收完成'
    };
    return descMap[status] || '';
  },

  /**
   * 商品图片加载失败
   */
  onItemImageError(e) {
    const index = e.currentTarget.dataset.index;
    if (index !== undefined) {
      this.setData({ [`items[${index}].imageMap`]: '/images/default-product.png' });
    }
  },

  /**
   * 重新提报
   */
  onResubmit() {
    if (!this.data.items || this.data.items.length === 0) {
      wx.showToast({ title: '订单数据异常', icon: 'none' });
      return;
    }

    wx.showLoading({ title: '准备中...' });

    // 将原订单商品加入购物车
    const cart = wx.getStorageSync('cart') || [];
    const items = this.data.items;

    items.forEach(item => {
      const existing = cart.find(c => c._id === item.product_id);
      if (existing) {
        existing.quantity = item.quantity;
      } else {
        // 价格转为分存储
        const localProducts = wx.getStorageSync('products') || [];
        const localProduct = localProducts.find(p => p._id === item.product_id);

        // item.retail_price 来自云函数已转为元，localProduct.retail_price 是分
        let retailPrice;
        if (item.retail_price) {
          retailPrice = Math.round(item.retail_price * 100);
        } else if (localProduct && localProduct.retail_price) {
          retailPrice = Math.round(localProduct.retail_price);
        } else {
          retailPrice = 0;
        }

        const localImage = imageCache.getLocalImage(item.product_id);

        cart.push({
          _id: item.product_id,
          name: item.product_name,
          spec: item.spec || '',
          brand: item.brand || '',
          imageUrl: localImage || item.image_url || '',
          retailPrice: retailPrice,
          price: retailPrice,
          quantity: item.quantity
        });
      }
    });

    wx.setStorageSync('cart', cart);

    // 通知购物车更新
    const app = getApp();
    if (app.emitCartUpdate) {
      app.emitCartUpdate();
    }

    wx.hideLoading();

    wx.showToast({
      title: '已加入采购清单',
      icon: 'success',
      duration: 1500
    });

    // 延迟跳转到购物车
    setTimeout(() => {
      wx.navigateTo({
        url: '/pages/shop-manager/cart/index?resubmit=1&orderId=' + this.data.orderId,
        fail: (err) => {
          console.error('Navigate to cart failed:', err);
        }
      });
    }, 1500);
  }
});
