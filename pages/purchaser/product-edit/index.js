/**
 * @fileOverview 采购岗 - 商品编辑/新增页面
 * @description 支持新增和编辑商品，包含图片上传、分类选择、价格输入
 */

const cloud = require('../../../libs/cloudcall');
const imageCache = require('../../../utils/imageCache');

Page({
  data: {
    isEdit: false,
    productId: '',
    loading: false,
    saving: false,

    // 表单数据
    name: '',
    brand: '',
    spec: '',
    categoryId: '',
    categoryName: '',
    retailPrice: '',
    imageUrl: '',
    imagePreviewUrl: '',
    status: 'ENABLED',

    // 分类列表
    categories: [],

    // 分类picker索引
    categoryIndex: -1,

    // 图片上传中
    uploadingImage: false
  },

  onLoad(options) {
    // 加载分类
    this.loadCategories();

    if (options.id) {
      // 编辑模式
      this.setData({ isEdit: true, productId: options.id });
      this.loadProduct(options.id);
      wx.setNavigationBarTitle({ title: '编辑商品' });
    } else {
      // 新增模式
      wx.setNavigationBarTitle({ title: '新增商品' });
    }
  },

  /**
   * 加载分类列表
   */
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

        // 编辑模式：设置分类索引
        if (this.data.isEdit && this.data.categoryId) {
          const idx = categories.findIndex(c => String(c._id) === String(this.data.categoryId));
          if (idx >= 0) {
            this.setData({ categoryIndex: idx });
          }
        }
      }
    } catch (e) {
      console.error('加载分类失败:', e);
    }
  },

  /**
   * 加载商品详情（编辑模式）
   */
  async loadProduct(id) {
    this.setData({ loading: true });

    try {
      // 先从本地缓存查找
      const localProducts = wx.getStorageSync('products') || [];
      let product = localProducts.find(p => p._id === id);

      if (!product) {
        // 从云端获取
        const res = await cloud.callFunction({
          name: 'product/getProductDetail',
          data: { productId: id }
        });

        if (res.code === 0 && res.data) {
          product = res.data;
        }
      }

      if (product) {
        const retailPrice = typeof product.retail_price === 'number'
          ? (product.retail_price / 100).toFixed(2)
          : product.retail_price || '';

        // 使用 imageCache 获取图片（本地优先，网络回退）
        const imageUrl = imageCache.getImageSync(product._id, product.image_url);

        this.setData({
          name: product.name || '',
          brand: product.brand || '',
          spec: product.spec || '',
          categoryId: product.category_id || '',
          categoryName: product.category_name || '',
          retailPrice: retailPrice,
          status: product.status || 'ENABLED',
          imageUrl: imageUrl,
          imagePreviewUrl: imageUrl,
          loading: false
        });

        // 异步缓存网络图片
        if (product.image_url && !imageCache.getLocalImage(product._id)) {
          imageCache.saveImageToLocal(product._id, product.image_url);
        }

        // 设置分类picker索引
        if (this.data.categoryId) {
          const categories = this.data.categories;
          const idx = categories.findIndex(c => String(c._id) === String(this.data.categoryId));
          if (idx >= 0) {
            this.setData({ categoryIndex: idx });
          }
        }
      } else {
        wx.showToast({ title: '商品不存在', icon: 'none' });
        this.setData({ loading: false });
        setTimeout(() => wx.navigateBack(), 1500);
      }
    } catch (e) {
      console.error('加载商品失败:', e);
      this.setData({ loading: false });
      wx.showToast({ title: '加载失败', icon: 'none' });
    }
  },

  /**
   * 输入处理
   */
  onNameInput(e) { this.setData({ name: e.detail.value }); },
  onBrandInput(e) { 
    this.setData({ brand: e.detail.value }); 
    // 自动生成名称（如果不是编辑模式）
    if (!this.data.isEdit) {
      this.autoGenerateName(e.detail.value, this.data.spec);
    }
  },
  onSpecInput(e) { 
    this.setData({ spec: e.detail.value }); 
    // 自动生成名称（如果不是编辑模式）
    if (!this.data.isEdit) {
      this.autoGenerateName(this.data.brand, e.detail.value);
    }
  },

  /**
   * 自动生成商品名称（品牌-规格）
   */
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

  onRetailPriceInput(e) { this.setData({ retailPrice: e.detail.value }); },

  /**
   * 分类选择
   */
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

  /**
   * 状态切换
   */
  onStatusChange(e) {
    this.setData({
      status: this.data.status === 'ENABLED' ? 'DISABLED' : 'ENABLED'
    });
  },

  /**
   * 选择图片 - 使用 wx.chooseMedia 支持拍照和相册，自动压缩到200KB以内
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
        let fileSize = tempFile.size;

        // 如果图片大于200KB，进行压缩
        if (fileSize > 200 * 1024) {
          wx.showLoading({ title: '压缩图片...', mask: true });
          try {
            const compressRes = await this.compressImage(tempFilePath);
            tempFilePath = compressRes.tempFilePath;
            // 重新获取压缩后文件大小
            const fs = wx.getFileSystemManager();
            const stats = fs.statSync(tempFilePath);
            fileSize = stats.size;
          } catch (e) {
            console.error('图片压缩失败:', e);
          } finally {
            wx.hideLoading();
          }
        }

        // 检查大小 5MB
        if (fileSize > 5 * 1024 * 1024) {
          wx.showToast({ title: '图片不能超过5MB', icon: 'none' });
          return;
        }

        this.setData({
          imagePreviewUrl: tempFilePath,
          _tempImagePath: tempFilePath
        });
      },
      fail: () => {
        // 用户取消选择
      }
    });
  },

  /**
   * 压缩图片到200KB以内
   */
  compressImage(tempFilePath) {
    return new Promise((resolve, reject) => {
      wx.compressImage({
        src: tempFilePath,
        quality: 80,
        success: (res) => {
          resolve(res);
        },
        fail: (err) => {
          reject(err);
        }
      });
    });
  },

  /**
   * 删除图片
   */
  removeImage() {
    this.setData({
      imagePreviewUrl: '',
      imageUrl: '',
      _tempImagePath: ''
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
      if (uploadRes.fileID) {
        return uploadRes.fileID;
      }
      return null;
    } catch (e) {
      console.error('上传图片失败:', e);
      return null;
    }
  },

  /**
   * 表单校验
   */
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
    if (!this.data.retailPrice || isNaN(parseFloat(this.data.retailPrice)) || parseFloat(this.data.retailPrice) < 0) {
      wx.showToast({ title: '请输入有效的销售价', icon: 'none' });
      return false;
    }

    // 化妆品类别必填品牌
    const category = this.data.categories.find(c => c._id === this.data.categoryId);
    if (category && category.category_type === 'COSMETIC' && !this.data.brand) {
      wx.showToast({ title: '化妆品类别必须填写品牌', icon: 'none' });
      return false;
    }

    return true;
  },

  /**
   * 保存商品
   */
  async onSave() {
    if (!this.validateForm()) return;
    if (this.data.saving) return;

    this.setData({ saving: true });

    try {
      // 1. 处理图片上传
      let imageUrl = this.data.imageUrl;
      if (this.data._tempImagePath) {
        wx.showLoading({ title: '上传图片...', mask: true });
        const uploadedUrl = await this.uploadImage(this.data._tempImagePath);
        if (uploadedUrl) {
          imageUrl = uploadedUrl;
          // 更新本地图片缓存
          const productId = this.data.productId || Date.now().toString();
          imageCache.saveImageToLocal(productId, imageUrl);
        } else {
          wx.hideLoading();
          wx.showToast({ title: '图片上传失败', icon: 'none' });
          this.setData({ saving: false });
          return;
        }
      }

      // 2. 调用云函数
      wx.showLoading({ title: this.data.isEdit ? '保存中...' : '创建中...', mask: true });

      const params = {
        name: this.data.name.trim(),
        categoryId: this.data.categoryId,
        brand: this.data.brand || '',
        spec: this.data.spec.trim(),
        imageUrl: imageUrl || '',
        retailPrice: parseFloat(this.data.retailPrice)
      };

      let res;
      if (this.data.isEdit) {
        // 编辑商品
        params.id = this.data.productId;
        if (this.data.status) {
          params.status = this.data.status;
        }
        res = await cloud.callFunction({
          name: 'product/updateProduct',
          data: params
        });
      } else {
        // 新增商品
        res = await cloud.callFunction({
          name: 'product/createProduct',
          data: params
        });
      }

      wx.hideLoading();

      if (res.code === 0) {
        // 清除本地商品缓存，下次加载时从云端获取最新
        wx.removeStorageSync('products');

        wx.showToast({
          title: this.data.isEdit ? '保存成功' : '创建成功',
          icon: 'success',
          duration: 1500
        });

        setTimeout(() => {
          wx.navigateBack();
        }, 1500);
      } else {
        wx.showToast({
          title: res.message || '操作失败',
          icon: 'none'
        });
      }
    } catch (e) {
      wx.hideLoading();
      console.error('保存商品失败:', e);
      wx.showToast({ title: '保存失败，请重试', icon: 'none' });
    } finally {
      this.setData({ saving: false });
    }
  }
});
