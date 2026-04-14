/**
 * @fileOverview 采购岗 - 商品审核详情页
 * @description 查看待审核商品信息，审核通过需定价，拒绝则禁用
 */

const cloud = require('../../../libs/cloudcall');
const imageCache = require('../../../utils/imageCache');

Page({
  data: {
    productId: '',
    product: {},
    loading: true,
    saving: false,
    // 可修改字段
    editName: '',
    editBrand: '',
    editSpec: '',
    editCategoryId: '',
    editCategoryName: '',
    categoryIndex: -1,
    // 价格
    retailPrice: '',
    // 分类
    categories: [],
    // 图片
    imageUrl: '',
    _tempImagePath: '',
    uploadingImage: false
  },

  onLoad(options) {
    if (options.id) {
      this.setData({ productId: options.id });
      this.loadProduct(options.id);
    }
    this.loadCategories();
  },

  async loadCategories() {
    try {
      const localCategories = wx.getStorageSync('categories') || [];
      if (localCategories.length > 0) {
        this.setData({ categories: localCategories });
      }

      const res = await cloud.callFunctionQuiet({
        name: 'category/getCategoryList',
        data: {}
      });

      if (res.code === 0 && res.data) {
        const categories = res.data.list || res.data || [];
        this.setData({ categories });
        wx.setStorageSync('categories', categories);

        // 设置分类索引
        if (this.data.editCategoryId) {
          const idx = categories.findIndex(c => String(c._id) === String(this.data.editCategoryId));
          if (idx >= 0) this.setData({ categoryIndex: idx });
        }
      }
    } catch (e) {
      console.error('加载分类失败:', e);
    }
  },

  async loadProduct(id) {
    this.setData({ loading: true });
    try {
      const res = await cloud.callFunction({
        name: 'product/getProductDetail',
        data: { id: id }
      });

      if (res.code === 0 && res.data) {
        const product = res.data;
        // 格式化时间
        if (product.submitted_at) {
          const d = new Date(product.submitted_at);
          product.submitted_at_str = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
        }
        // 图片缓存
        product.imageUrl = imageCache.getImageSync(product._id, product.image_url);

        this.setData({
          product,
          editCategoryId: product.category_id || '',
          editCategoryName: product.category_name || '',
          ImageUrl: product.image_url || '',
          loading: false
        });

        // 设置分类索引
        if (product.category_id) {
          const idx = this.data.categories.findIndex(c => String(c._id) === String(product.category_id));
          if (idx >= 0) this.setData({ categoryIndex: idx });
        }
      } else {
        wx.showToast({ title: res.message || '商品不存在', icon: 'none' });
        this.setData({ loading: false });
        setTimeout(() => wx.navigateBack(), 1500);
      }
    } catch (e) {
      console.error('加载商品失败:', e);
      wx.showToast({ title: '加载失败，请重试', icon: 'none' });
      this.setData({ loading: false });
    }
  },

  // 输入处理
  onNameInput(e) { this.setData({ editName: e.detail.value }); },
  onBrandInput(e) { this.setData({ editBrand: e.detail.value }); },
  onSpecInput(e) { this.setData({ editSpec: e.detail.value }); },
  onRetailPriceInput(e) { this.setData({ retailPrice: e.detail.value }); },

  onCategoryChange(e) {
    const index = e.detail.value;
    const category = this.data.categories[index];
    if (category) {
      this.setData({
        categoryIndex: index,
        editCategoryId: category._id,
        editCategoryName: category.name
      });
    }
  },

  /**
   * 选择图片
   */
  chooseImage() {
    wx.chooseMedia({
      count: 1,
      mediaType: ['image'],
      sourceType: ['album', 'camera'],
      sizeType: ['compressed'],
      success: async (res) => {
        const tempFile = res.tempFiles[0];
        let tempFilePath = tempFile.tempFilePath;

        if (tempFile.size > 200 * 1024) {
          wx.showLoading({ title: '压缩图片...', mask: true });
          try {
            const compressRes = await this.compressImage(tempFilePath);
            tempFilePath = compressRes.tempFilePath;
          } catch (e) {
            console.error('图片压缩失败:', e);
          } finally {
            wx.hideLoading();
          }
        }

        this.setData({
          ImageUrl: tempFilePath,
          _tempImagePath: tempFilePath
        });
      },
      fail: () => {}
    });
  },

  /**
   * 压缩图片
   */
  compressImage(tempFilePath) {
    return new Promise((resolve, reject) => {
      wx.compressImage({
        src: tempFilePath,
        quality: 80,
        success: resolve,
        fail: reject
      });
    });
  },

  /**
   * 上传图片到云存储
   */
  async uploadImage(tempFilePath) {
    const ext = tempFilePath.split('.').pop() || 'jpg';
    const cloudPath = `products/${Date.now()}_${Math.random().toString(36).substr(2, 6)}.${ext}`;
    try {
      const uploadRes = await cloud.uploadFile(cloudPath, tempFilePath);
      if (uploadRes.fileID) return uploadRes.fileID;
      return null;
    } catch (e) {
      console.error('上传图片失败:', e);
      return null;
    }
  },

  /**
   * 删除图片
   */
  removeImage() {
    this.setData({
      ImageUrl: '',
      _tempImagePath: ''
    });
  },

  /**
   * 审核通过
   */
  onApprove() {
    if (!this.data.retailPrice || isNaN(parseFloat(this.data.retailPrice)) || parseFloat(this.data.retailPrice) <= 0) {
      wx.showToast({ title: '请输入有效的销售价', icon: 'none' });
      return;
    }

    wx.showModal({
      title: '审核确认',
      content: '确定通过审核？商品将以上架状态生效',
      confirmText: '确认通过',
      confirmColor: '#10B981',
      success: async (res) => {
        if (res.confirm) {
          await this.doReview('approve');
        }
      }
    });
  },

  /**
   * 审核拒绝
   */
  onReject() {
    wx.showModal({
      title: '拒绝确认',
      content: '确定拒绝该商品？拒绝后商品将不可用',
      confirmText: '确认拒绝',
      confirmColor: '#EF4444',
      success: async (res) => {
        if (res.confirm) {
          await this.doReview('reject');
        }
      }
    });
  },

  /**
   * 执行审核
   */
  async doReview(action) {
    if (this.data.saving) return;
    this.setData({ saving: true });

    try {
      const app = getApp();
      const userInfo = app.globalData.userInfo || {};
      wx.showLoading({ title: '处理中...', mask: true });

      // 如果有本地图片需要先上传
      let imageUrl = '';
      if (this.data._tempImagePath) {
        wx.showLoading({ title: '上传图片...', mask: true });
        imageUrl = await this.uploadImage(this.data._tempImagePath);
        if (!imageUrl) {
          wx.hideLoading();
          wx.showToast({ title: '图片上传失败', icon: 'none' });
          this.setData({ saving: false });
          return;
        }
      }

      const params = {
        productId: this.data.productId,
        action: action,
        reviewedByName: userInfo.name || ''
      };

      if (action === 'approve') {
        params.retailPrice = parseFloat(this.data.retailPrice);
        // 可选修改字段
        if (this.data.editName) params.name = this.data.editName;
        if (this.data.editBrand !== undefined && this.data.editBrand !== '') params.brand = this.data.editBrand;
        if (this.data.editSpec) params.spec = this.data.editSpec;
        if (this.data.editCategoryId) params.categoryId = this.data.editCategoryId;
        // 图片修改
        if (imageUrl) params.imageUrl = imageUrl;
      }

      const res = await cloud.callFunction({
        name: 'product/reviewProduct',
        data: params
      });

      wx.hideLoading();

      if (res.code === 0) {
        wx.removeStorageSync('products');
        // 更新图片缓存
        if (imageUrl) {
          imageCache.saveImageToLocal(this.data.productId, imageUrl);
        }
        wx.showToast({
          title: action === 'approve' ? '审核通过' : '已拒绝',
          icon: 'success',
          duration: 1500
        });
        setTimeout(() => wx.navigateBack(), 1500);
      } else {
        wx.showToast({ title: res.message || '操作失败', icon: 'none' });
      }
    } catch (e) {
      wx.hideLoading();
      console.error('审核失败:', e);
      wx.showToast({ title: '操作失败，请重试', icon: 'none' });
    } finally {
      this.setData({ saving: false });
    }
  }
});
