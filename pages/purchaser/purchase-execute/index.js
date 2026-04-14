/**
 * @fileOverview 采购执行详情页
 * @description 采购岗执行采购操作：开始采购、输入实际金额和数量、标记到货
 *
 * 状态流转:
 * - APPROVED: 显示"开始采购"按钮 → 调startPurchase扭转为PURCHASING
 * - PURCHASING: 显示商品列表+实际数量+整体金额输入 → "完成采购"变为PENDING_DELIVERY
 * - PURCHASING: 采购角色可添加/删除商品（无需审核）
 * - PENDING_DELIVERY: 显示"标记已到货"按钮 → 变为DELIVERED
 * - DELIVERED: 只读展示
 */

const cloud = require('../../../libs/cloudcall');

Page({
  data: {
    orderId: '',
    orderStatus: '',
    storeName: '',
    order: {},
    items: [],
    // 金额统计
    reportAmount: '0.00',
    actualAmountInput: '',  // 用户输入的整体实际金额
    purchaseCostInput: '',   // 用户输入的实际采购总价
    // 利润预览计算值
    profitValue: '0.00',
    profitPercent: '0.00',
    profitClass: 'success',
    // 状态文本
    statusText: {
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
      PURCHASING: '🔄',
      PENDING_DELIVERY: '🚚',
      DELIVERED: '📦'
    },
    // 采购状态选项
    purchaseStatusOptions: [
      { value: 'NOT_PURCHASED', label: '未采购' },
      { value: 'PURCHASED', label: '已采购' },
      { value: 'PARTIAL', label: '部分采购' }
    ],
    purchaseStatusMap: {
      'NOT_PURCHASED': '未采购',
      'PURCHASED': '已采购',
      'PARTIAL': '部分采购'
    },
    loading: true,
    submitting: false,
    // 商品选择器
    showProductPicker: false,
    productList: [],
    productLoading: false,
    selectedProducts: [],  // 已选择的商品（待添加）
    productKeyword: ''
  },

  onLoad(options) {
    if (options.id) {
      this.setData({
        orderId: options.id,
        orderStatus: options.status || '',
        storeName: options.storeName ? decodeURIComponent(options.storeName) : ''
      });
      this.loadOrderDetail();
    }
  },

  /**
   * 加载订单详情
   */
  async loadOrderDetail() {
    this.setData({ loading: true });

    try {
      const res = await cloud.callFunction({
        name: 'purchase/getPurchaseOrderDetail',
        data: { id: this.data.orderId }
      });

      if (res.code === 0) {
        const order = res.data.order;
        // 云函数已将价格转为元
        const items = (res.data.items || []).map(item => ({
          ...item,
          retail_price_display: (item.retail_price || 0).toFixed(2),
          // 初始化实际采购数量（默认等于提报数量，允许为0）
          actual_quantity: item.actual_quantity !== undefined ? item.actual_quantity : item.quantity,
          // 初始化实际单价显示（默认等于零售价）
          actual_price_display: item.actual_price ? item.actual_price.toFixed(2) : (item.retail_price || 0).toFixed(2),
          // 采购状态默认为未采购
          purchase_status: item.purchase_status || 'NOT_PURCHASED'
        }));

        // 格式化时间
        if (order.created_at) {
          const d = new Date(order.created_at);
          order.created_at = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
        }

        // 计算提报金额（已是元）
        const reportAmount = items.reduce((sum, item) => {
          return sum + (item.retail_price || 0) * item.quantity;
        }, 0);

        // 如果已有实际金额，回填输入框
        const actualAmountInput = order.actual_amount ? order.actual_amount.toFixed(2) : '';
        const purchaseCostInput = order.purchase_cost ? order.purchase_cost.toFixed(2) : '';

        this.setData({
          order,
          items,
          orderStatus: order.status,
          storeName: order.store_name || this.data.storeName,
          reportAmount: reportAmount.toFixed(2),
          actualAmountInput,
          purchaseCostInput,
          loading: false
        });

        // 初始化后自动计算实际执行金额
        this.calculateActualAmount();
      } else {
        wx.showToast({ title: res.message || '加载失败', icon: 'none' });
        this.setData({ loading: false });
      }
    } catch (err) {
      console.error('Load order detail error:', err);
      wx.showToast({ title: '加载失败', icon: 'none' });
      this.setData({ loading: false });
    }
  },

  /**
   * 开始采购：APPROVED → PURCHASING
   */
  async onStartPurchase() {
    if (this.data.submitting) return;

    wx.showModal({
      title: '确认开始采购',
      content: '确认开始采购此订单？',
      success: async (res) => {
        if (res.confirm) {
          this.setData({ submitting: true });
          try {
            const result = await cloud.callFunctionQuiet({
              name: 'purchasing/executePurchase',
              data: { orderId: this.data.orderId, action: 'start' }
            });
            if (result.code === 0) {
              wx.showToast({ title: '已开始采购', icon: 'success' });
              this.loadOrderDetail();
            } else {
              wx.showToast({ title: result.message || '操作失败', icon: 'none' });
            }
          } catch (err) {
            wx.showToast({ title: '操作失败', icon: 'none' });
          } finally {
            this.setData({ submitting: false });
          }
        }
      }
    });
  },

  /**
   * 修改实际采购数量
   */
  onActualQuantityInput(e) {
    const index = e.currentTarget.dataset.index;
    const value = e.detail.value;
    const items = [...this.data.items];
    items[index].actual_quantity = parseInt(value) || 0;
    this.setData({ items });
    // 自动计算实际执行金额
    this.calculateActualAmount();
  },

  /**
   * 修改实际采购单价
   */
  onActualPriceInput(e) {
    const index = e.currentTarget.dataset.index;
    const value = e.detail.value;
    const items = [...this.data.items];
    items[index].actual_price_display = value;
    this.setData({ items });
    // 自动计算实际执行金额
    this.calculateActualAmount();
  },

  /**
   * 自动计算实际执行金额（基于各商品实际数量×实际单价）
   */
  calculateActualAmount() {
    const items = this.data.items;
    let total = 0;
    items.forEach(item => {
      const qty = parseInt(item.actual_quantity) || 0;
      const price = parseFloat(item.actual_price_display) || 0;
      total += qty * price;
    });
    this.setData({ actualAmountInput: total > 0 ? total.toFixed(2) : '' });
  },

  /**
   * 修改采购状态（点击直接切换）
   */
  onStatusChange(e) {
    const index = e.currentTarget.dataset.index;
    const status = e.currentTarget.dataset.status;
    const items = [...this.data.items];
    items[index].purchase_status = status;
    this.setData({ items });
    // 自动计算并更新实际执行金额
    this.calculateActualAmount();
  },

  /**
   * 修改整体实际执行金额
   */
  onActualAmountInput(e) {
    this.setData({ actualAmountInput: e.detail.value });
    this.updateProfitPreview();
  },

  /**
   * 修改实际采购总价
   */
  onPurchaseCostInput(e) {
    this.setData({ purchaseCostInput: e.detail.value });
    this.updateProfitPreview();
  },

  /**
   * 更新利润预览计算
   */
  updateProfitPreview() {
    const actualAmount = parseFloat(this.data.actualAmountInput) || 0;
    const purchaseCost = parseFloat(this.data.purchaseCostInput) || 0;
    const profit = actualAmount - purchaseCost;
    const profitClass = profit >= 0 ? 'success' : 'danger';
    let profitPercent = '0.00';
    if (actualAmount > 0) {
      profitPercent = ((profit / actualAmount) * 100).toFixed(2);
    }
    this.setData({
      profitValue: profit.toFixed(2),
      profitPercent: profitPercent,
      profitClass: profitClass
    });
  },

  /**
   * 保存采购状态：仅保存数据，不改变订单状态
   */
  async onSavePurchase() {
    if (this.data.submitting) return;

    const items = this.data.items.map((item, index) => ({
      itemId: item._id,
      actualQuantity: item.actual_quantity !== undefined ? item.actual_quantity : item.quantity,
      actualPrice: item.actual_price_display ? parseFloat(item.actual_price_display) : parseFloat(item.retail_price_display),
      purchaseStatus: item.purchase_status || 'NOT_PURCHASED'
    }));

    const actualAmount = parseFloat(this.data.actualAmountInput) || 0;
    const purchaseCost = parseFloat(this.data.purchaseCostInput) || 0;

    wx.showModal({
      title: '确认保存',
      content: `确定保存当前的采购状态？${actualAmount > 0 ? `\n实际执行金额：¥${actualAmount.toFixed(2)}` : ''}${purchaseCost > 0 ? `\n采购成本：¥${purchaseCost.toFixed(2)}` : ''}`,
      success: async (res) => {
        if (res.confirm) {
          await this.doSave(items, actualAmount, purchaseCost);
        }
      }
    });
  },

  /**
   * 执行保存
   */
  async doSave(items, actualAmount, purchaseCost) {
    this.setData({ submitting: true });

    try {
      const res = await cloud.callFunction({
        name: 'purchasing/executePurchase',
        data: {
          orderId: this.data.orderId,
          action: 'save',
          items: items,
          actualAmount: actualAmount,
          purchaseCost: purchaseCost
        }
      });

      if (res.code === 0) {
        wx.showToast({ title: '保存成功', icon: 'success' });
        setTimeout(() => {
          wx.reLaunch({ url: '/pages/purchaser/home/index' });
        }, 1500);
      } else {
        wx.showToast({ title: res.message || '保存失败', icon: 'none' });
      }
    } catch (err) {
      console.error('Save purchase error:', err);
      wx.showToast({ title: '保存失败', icon: 'none' });
    } finally {
      this.setData({ submitting: false });
    }
  },

  /**
   * 完成采购：PURCHASING → PENDING_DELIVERY
   */
  async onCompletePurchase() {
    if (this.data.submitting) return;

    const actualAmount = parseFloat(this.data.actualAmountInput);
    if (isNaN(actualAmount) || actualAmount < 0) {
      wx.showToast({ title: '请输入有效的实际执行金额', icon: 'none' });
      return;
    }

    const purchaseCost = parseFloat(this.data.purchaseCostInput) || 0;
    if (purchaseCost < 0) {
      wx.showToast({ title: '实际采购总价不能为负数', icon: 'none' });
      return;
    }

    const profit = actualAmount - purchaseCost;

    // 检查至少有一个商品数量>0
    const hasAny = this.data.items.some(item => (item.actual_quantity || 0) > 0);
    if (!hasAny) {
      wx.showToast({ title: '至少填写一项采购数量', icon: 'none' });
      return;
    }

    wx.showModal({
      title: '确认完成采购',
      content: `实际执行金额：¥${actualAmount.toFixed(2)}\n实际采购总价：¥${purchaseCost.toFixed(2)}\n采购利润：¥${profit.toFixed(2)}\n确定提交？`,
      success: async (res) => {
        if (res.confirm) {
          await this.doComplete(actualAmount, purchaseCost);
        }
      }
    });
  },

  /**
   * 完成采购提交
   */
  async doComplete(actualAmount, purchaseCost) {
    this.setData({ submitting: true });

    try {
      // 构建商品数量、实际单价、采购状态数据
      const items = this.data.items.map(item => ({
        itemId: item._id,
        actualQuantity: parseInt(item.actual_quantity) || 0,
        actualPrice: item.actual_price_display ? parseFloat(item.actual_price_display) : parseFloat(item.retail_price_display),
        purchaseStatus: item.purchase_status || 'NOT_PURCHASED'
      }));

      const res = await cloud.callFunction({
        name: 'purchasing/executePurchase',
        data: {
          orderId: this.data.orderId,
          action: 'complete',
          actualAmount: actualAmount,
          purchaseCost: purchaseCost,
          items: items
        }
      });

      if (res.code === 0) {
        wx.showToast({ title: '采购完成', icon: 'success' });
        setTimeout(() => {
          wx.navigateBack();
        }, 1500);
      } else {
        wx.showToast({ title: res.message || '操作失败', icon: 'none' });
      }
    } catch (err) {
      console.error('Complete purchase error:', err);
      wx.showToast({ title: '操作失败', icon: 'none' });
    } finally {
      this.setData({ submitting: false });
    }
  },

  /**
   * 标记待到货 → 已到货
   */
  async onMarkReceived() {
    if (this.data.submitting) return;

    wx.showModal({
      title: '确认签收',
      content: '确认货物已送达门店？',
      success: async (res) => {
        if (res.confirm) {
          this.setData({ submitting: true });
          try {
            const result = await cloud.callFunction({
              name: 'purchasing/markDelivered',
              data: { orderId: this.data.orderId, markReceived: true }
            });
            if (result.code === 0) {
              wx.showToast({ title: '已确认签收', icon: 'success' });
              setTimeout(() => { wx.navigateBack(); }, 1500);
            } else {
              wx.showToast({ title: result.message || '操作失败', icon: 'none' });
            }
          } catch (err) {
            wx.showToast({ title: '操作失败', icon: 'none' });
          } finally {
            this.setData({ submitting: false });
          }
        }
      }
    });
  },

  // ==================== 商品添加/删除功能（采购角色专属） ====================

  /**
   * 打开商品选择器
   */
  onAddProduct() {
    this.setData({
      showProductPicker: true,
      productList: [],
      selectedProducts: [],
      productKeyword: ''
    });
    this.loadProductsForPicker();
  },

  /**
   * 关闭商品选择器
   */
  onCloseProductPicker() {
    this.setData({
      showProductPicker: false,
      productList: [],
      selectedProducts: [],
      productKeyword: ''
    });
  },

  /**
   * 加载商品列表（用于选择器）
   */
  async loadProductsForPicker() {
    if (this.data.productLoading) return;

    this.setData({ productLoading: true });

    try {
      const res = await cloud.callFunctionQuiet({
        name: 'product/getProductList',
        data: {
          page: 1,
          pageSize: 100,
          keyword: this.data.productKeyword || undefined,
          status: 'ENABLED',
          showDisabled: false
        }
      });

      if (res.code === 0 && res.data) {
        const selectedIds = this.data.selectedProducts.map(p => p.productId);
        const list = (res.data.list || []).map(p => ({
          ...p,
          retail_price_display: ((p.retail_price || 0) / 100).toFixed(2),
          // 是否已在订单中
          disabled: this.data.items.some(item => item.product_id === p._id),
          // 是否已选中
          isSelected: selectedIds.includes(p._id)
        }));

        this.setData({ productList: list });
      }
    } catch (err) {
      console.error('加载商品失败:', err);
    } finally {
      this.setData({ productLoading: false });
    }
  },

  /**
   * 商品搜索
   */
  onProductSearch(e) {
    this.setData({ productKeyword: e.detail.value });
    this.loadProductsForPicker();
  },

  /**
   * 切换商品选中状态
   */
  onProductSelect(e) {
    const index = e.currentTarget.dataset.index;
    const product = this.data.productList[index];

    if (product.disabled) {
      wx.showToast({ title: '该商品已在订单中', icon: 'none' });
      return;
    }

    const selected = [...this.data.selectedProducts];
    const existIndex = selected.findIndex(p => p.productId === product._id);

    if (existIndex >= 0) {
      selected.splice(existIndex, 1);
    } else {
      selected.push({
        productId: product._id,
        name: product.name,
        retailPrice: product.retail_price,
        quantity: 1
      });
    }

    // 更新商品列表的选中状态
    const productList = [...this.data.productList];
    productList[index].isSelected = !productList[index].isSelected;

    this.setData({
      selectedProducts: selected,
      productList
    });
  },

  /**
   * 修改选中商品的数量
   */
  onSelectedProductQuantityChange(e) {
    const index = e.currentTarget.dataset.index;
    const value = parseInt(e.detail.value) || 1;
    const selected = [...this.data.selectedProducts];
    selected[index].quantity = Math.max(1, value);
    this.setData({ selectedProducts: selected });
  },

  /**
   * 确认添加商品到订单
   */
  async onConfirmAddProducts() {
    if (this.data.selectedProducts.length === 0) {
      wx.showToast({ title: '请选择商品', icon: 'none' });
      return;
    }

    if (this.data.submitting) return;
    this.setData({ submitting: true });

    try {
      const res = await cloud.callFunctionQuiet({
        name: 'purchasing/executePurchase',
        data: {
          orderId: this.data.orderId,
          action: 'addItems',
          addProducts: this.data.selectedProducts.map(p => ({
            productId: p.productId,
            quantity: p.quantity
          }))
        }
      });

      if (res && res.code === 0) {
        wx.showToast({ title: res.message || '添加成功', icon: 'success' });
        this.onCloseProductPicker();  // 重置选择器状态
        this.loadOrderDetail();  // 刷新订单
      } else {
        wx.showToast({ title: (res && res.message) || '添加失败', icon: 'none' });
      }
    } catch (err) {
      console.error('添加商品失败:', err);
      wx.showToast({ title: '添加失败', icon: 'none' });
    } finally {
      this.setData({ submitting: false });
    }
  },

  /**
   * 删除订单中的商品
   */
  async onRemoveItem(e) {
    const itemId = e.currentTarget.dataset.itemid;
    const itemName = e.currentTarget.dataset.name;

    wx.showModal({
      title: '确认删除',
      content: `确定要从订单中删除「${itemName}」吗？`,
      success: async (res) => {
        if (res.confirm) {
          await this.doRemoveItem(itemId);
        }
      }
    });
  },

  /**
   * 执行删除商品
   */
  async doRemoveItem(itemId) {
    if (this.data.submitting) return;
    this.setData({ submitting: true });

    try {
      const res = await cloud.callFunction({
        name: 'purchasing/executePurchase',
        data: {
          orderId: this.data.orderId,
          action: 'removeItem',
          removeItemId: itemId
        }
      });

      if (res.code === 0) {
        wx.showToast({ title: '已删除', icon: 'success' });
        this.loadOrderDetail();  // 刷新订单
      } else {
        wx.showToast({ title: res.message || '删除失败', icon: 'none' });
      }
    } catch (err) {
      console.error('删除商品失败:', err);
      wx.showToast({ title: '删除失败', icon: 'none' });
    } finally {
      this.setData({ submitting: false });
    }
  }
});
