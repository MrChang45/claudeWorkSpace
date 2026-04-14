/**
 * @fileOverview 店员/店长商品新增页面（无价格字段）
 * @description 提交后商品状态为待审核，需采购岗审核定价
 */

const cloud = require('../../../libs/cloudcall');

Page({
  data: {
    saving: false,
    loading: false,
    name: '',
    brand: '',
    spec: '',
    categoryId: '',
    categoryName: '',
    imageUrl: '',
    imagePreviewUrl: '',
    categories: [],
    categoryIndex: -1,
    uploadingImage: false,
    // 来源角色和用户信息
    sourceRole: '',
    submittedBy: '',
    submittedByName: '',
    storeId: ''
  },

  onLoad(options) {
    this.setData({
      sourceRole: options.role || 'SHOP_ASSISTANT',
      submittedBy: options.userId || '',
      submittedByName: decodeURIComponent(options.userName || ''),
      storeId: options.storeId || ''
    });
    wx.setNavigationBarTitle({ title: '新增商品' });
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
      }
    } catch (e) {
      console.error('加载分类失败:', e);
    }
  },

  onNameInput(e) { this.setData({ name: e.detail.value }); },
  onBrandInput(e) {
    this.setData({ brand: e.detail.value });
    this.autoGenerateName(e.detail.value, this.data.spec);
  },
  onSpecInput(e) {
    this.setData({ spec: e.detail.value });
    this.autoGenerateName(this.data.brand, e.detail.value);
  },

  autoGenerateName(brand, spec) {
    const b = brand ? brand.trim() : '';
    const s = spec ? spec.trim() : '';
    if (b && s) {
      this.setData({ name: `${b}-${s}` });
    } else if (b) {
      this.setData({ name: b });
    } else if (s) {
      this.setData({ name: s });
    }
  },

  onCategoryChange(e) {
    const index = e.detail.value;
    const category = this.data.categories[index];
    if (category) {
      this.setData({
        categoryIndex: index,
        categoryId: category._id,
        categoryName: category.name
      });
    }
  },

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
          imagePreviewUrl: tempFilePath,
          _tempImagePath: tempFilePath
        });
      },
      fail: () => {}
    });
  },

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

  removeImage() {
    this.setData({
      imagePreviewUrl: '',
      imageUrl: '',
      _tempImagePath: ''
    });
  },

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

  validateForm() {
    if (!this.data.name || !this.data.name.trim()) {
      wx.showToast({ title: '请输入商品名称', icon: 'none' });
      return false;
    }
    if (!this.data.categoryId) {
      wx.showToast({ title: '请选择商品类别', icon: 'none' });
      return false;
    }
    if (!this.data.spec || !this.data.spec.trim()) {
      wx.showToast({ title: '请输入规格', icon: 'none' });
      return false;
    }
    const category = this.data.categories.find(c => c._id === this.data.categoryId);
    if (category && category.category_type === 'COSMETIC' && !this.data.brand) {
      wx.showToast({ title: '化妆品类别必须填写品牌', icon: 'none' });
      return false;
    }
    return true;
  },

  async onSave() {
    if (!this.validateForm()) return;
    if (this.data.saving) return;
    this.setData({ saving: true });

    try {
      let imageUrl = this.data.imageUrl;
      if (this.data._tempImagePath) {
        wx.showLoading({ title: '上传图片...', mask: true });
        const uploadedUrl = await this.uploadImage(this.data._tempImagePath);
        if (uploadedUrl) {
          imageUrl = uploadedUrl;
        } else {
          wx.hideLoading();
          wx.showToast({ title: '图片上传失败', icon: 'none' });
          this.setData({ saving: false });
          return;
        }
      }

      wx.showLoading({ title: '提交中...', mask: true });

      const res = await cloud.callFunction({
        name: 'product/createProduct',
        data: {
          name: this.data.name.trim(),
          categoryId: this.data.categoryId,
          brand: this.data.brand || '',
          spec: this.data.spec.trim(),
          imageUrl: imageUrl || '',
          sourceRole: this.data.sourceRole,
          submittedBy: this.data.submittedBy,
          submittedByName: this.data.submittedByName,
          storeId: this.data.storeId
        }
      });

      wx.hideLoading();

      if (res.code === 0) {
        wx.removeStorageSync('products');
        wx.showToast({ title: '已提交审核', icon: 'success', duration: 1500 });
        setTimeout(() => wx.navigateBack(), 1500);
      } else {
        wx.showToast({ title: res.message || '提交失败', icon: 'none' });
      }
    } catch (e) {
      wx.hideLoading();
      console.error('提交商品失败:', e);
      wx.showToast({ title: '提交失败，请重试', icon: 'none' });
    } finally {
      this.setData({ saving: false });
    }
  }
});
