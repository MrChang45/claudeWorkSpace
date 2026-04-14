/**
 * @fileOverview 录入商品页面 - 从Excel批量导入商品
 * @description 支持Excel文件上传、数据预览、批量导入、图片关联
 */

const cloud = require('../../../libs/cloudcall');

Page({
  data: {
    step: 1,
    loading: false,
    loadingText: '处理中...',
    // 模板下载状态
    templateDownloaded: false,
    // 文件相关
    fileSelected: false,
    selectedFilePath: '',
    selectedFileName: '',
    selectedFileSize: '',
    previewData: [],
    // 图片相关
    imagesSelected: false,
    selectedImages: [],
    imageCount: 0,
    uploadingImages: false,
    // 导入结果
    importSuccess: false,
    importResult: null,
    importErrors: []
  },

  onLoad() {
    // 检查权限（超管和采购岗可用）
    const app = getApp();
    const userInfo = app.globalData.userInfo;
    const allowedRoles = ['SUPER_ADMIN', 'PURCHASER'];
    if (!allowedRoles.includes(userInfo.role)) {
      wx.showToast({
        title: '无权限访问',
        icon: 'none'
      });
      setTimeout(() => {
        wx.navigateBack();
      }, 1500);
    }
  },

  /**
   * 下载Excel模板
   */
  async downloadTemplate() {
    this.setData({ loading: true, loadingText: '正在生成模板...' });

    try {
      // 调用云函数获取模板文件ID
      const res = await cloud.callFunction({
        name: 'product/getImportTemplate'
      });

      if (res.code === 0 && res.data && res.data.fileID) {
        // 下载模板文件
        const templateRes = await cloud.downloadFile({
          fileID: res.data.fileID
        });

        if (templateRes.tempFilePath) {
          // 保存到本地
          const savedPath = await new Promise((resolve, reject) => {
            wx.saveFile({
              tempFilePath: templateRes.tempFilePath,
              success: (res) => resolve(res.savedFilePath),
              fail: (err) => reject(err)
            });
          });

          // 打开文件
          wx.openDocument({
            filePath: savedPath,
            fileType: 'xlsx',
            success: () => {
              wx.showToast({
                title: '模板已打开',
                icon: 'success'
              });
              this.setData({ templateDownloaded: true });
            },
            fail: (err) => {
              console.error('打开文件失败:', err);
              wx.showToast({
                title: '模板已保存到: ' + savedPath,
                icon: 'none',
                duration: 3000
              });
              this.setData({ templateDownloaded: true });
            }
          });

          return;
        }
      }

      // 云函数不存在或失败，提示用户手动操作
      wx.showModal({
        title: '模板下载失败',
        content: '云函数暂不可用，请联系管理员或手动创建Excel文件，表头为：\n\nproduct_name, brand, category, spec, retail_price',
        confirmText: '知道了',
        showCancel: false
      });

    } catch (err) {
      console.error('下载模板失败:', err);
      wx.showModal({
        title: '下载失败',
        content: '请稍后重试，或手动创建Excel模板',
        confirmText: '知道了',
        showCancel: false
      });
    } finally {
      this.setData({ loading: false });
    }
  },

  /**
   * 跳转到步骤2
   */
  goToStep2() {
    this.setData({ step: 2 });
  },

  /**
   * 返回步骤1
   */
  backToStep1() {
    this.setData({ step: 1 });
  },

  /**
   * 选择Excel文件
   */
  selectFile() {
    wx.chooseMessageFile({
      count: 1,
      type: 'file',
      extension: ['xlsx', 'xls'],
      success: (res) => {
        const file = res.tempFiles[0];
        this.setData({
          fileSelected: true,
          selectedFilePath: file.path,
          selectedFileName: file.name,
          selectedFileSize: this.formatFileSize(file.size)
        });

        // 解析Excel文件
        this.parseExcelFile(file.path);
      },
      fail: (err) => {
        console.error('选择文件失败:', err);
        wx.showToast({
          title: '请选择 Excel 文件',
          icon: 'none'
        });
      }
    });
  },

  /**
   * 选择图片文件（支持批量）
   */
  selectImages() {
    wx.chooseMessageFile({
      count: 100,
      type: 'file',
      extension: ['jpg', 'jpeg', 'png', 'webp', 'gif'],
      success: (res) => {
        const files = res.tempFiles;
        if (files.length === 0) {
          return;
        }

        // 检查文件大小（限制2MB）
        const validFiles = files.filter(f => f.size <= 2 * 1024 * 1024);
        if (validFiles.length === 0) {
          wx.showToast({
            title: '图片大小不能超过2MB',
            icon: 'none'
          });
          return;
        }

        if (validFiles.length < files.length) {
          wx.showToast({
            title: `已过滤${files.length - validFiles.length}张过大图片`,
            icon: 'none'
          });
        }

        this.setData({
          imagesSelected: true,
          selectedImages: validFiles,
          imageCount: validFiles.length
        });

        wx.showToast({
          title: `已选择 ${validFiles.length} 张图片`,
          icon: 'none'
        });
      },
      fail: (err) => {
        console.error('选择图片失败:', err);
        wx.showToast({
          title: '请选择图片文件',
          icon: 'none'
        });
      }
    });
  },

  /**
   * 清除已选图片
   */
  clearImages() {
    this.setData({
      imagesSelected: false,
      selectedImages: [],
      imageCount: 0
    });
  },

  /**
   * 移除已选文件
   */
  removeFile() {
    this.setData({
      fileSelected: false,
      selectedFilePath: '',
      selectedFileName: '',
      selectedFileSize: '',
      previewData: []
    });
  },

  /**
   * 重置上传
   */
  resetUpload() {
    this.setData({
      step: 1,
      templateDownloaded: false,
      fileSelected: false,
      selectedFilePath: '',
      selectedFileName: '',
      selectedFileSize: '',
      previewData: [],
      imagesSelected: false,
      selectedImages: [],
      imageCount: 0
    });
  },

  /**
   * 解析Excel文件
   */
  async parseExcelFile(filePath) {
    this.setData({ loading: true, loadingText: '解析文件...' });

    try {
      const res = await cloud.callFunction({
        name: 'product/importProducts',
        data: {
          action: 'preview',
          filePath: filePath
        }
      });

      if (res.code === 0) {
        this.setData({
          previewData: res.data || []
        });
      } else {
        wx.showToast({
          title: res.message || '解析失败',
          icon: 'none'
        });
      }
    } catch (err) {
      console.error('解析Excel失败:', err);
      wx.showToast({
        title: '文件解析失败',
        icon: 'none'
      });
    } finally {
      this.setData({ loading: false });
    }
  },

  /**
   * 开始导入
   */
  async startImport() {
    if (!this.data.selectedFilePath) {
      wx.showToast({
        title: '请先选择文件',
        icon: 'none'
      });
      return;
    }

    this.setData({ loading: true, loadingText: '上传图片...' });

    try {
      // 1. 先上传图片（如果选择了图片）
      let imageUrls = [];
      if (this.data.imagesSelected && this.data.selectedImages.length > 0) {
        imageUrls = await this.uploadImages();
        if (imageUrls === null) {
          this.setData({ loading: false });
          return;
        }
      }

      // 2. 调用云函数导入商品
      this.setData({ loadingText: '导入商品...' });

      const res = await cloud.callFunction({
        name: 'product/importProducts',
        data: {
          action: 'import',
          filePath: this.data.selectedFilePath,
          images: imageUrls
        }
      });

      if (res.code === 0) {
        this.setData({
          importSuccess: true,
          importResult: res.data,
          importErrors: res.errors || [],
          step: 3
        });
      } else {
        this.setData({
          importSuccess: false,
          importErrors: [{ row: '-', message: res.message || '导入失败' }],
          step: 3
        });
      }
    } catch (err) {
      console.error('导入失败:', err);
      this.setData({
        importSuccess: false,
        importErrors: [{ row: '-', message: '网络请求失败' }],
        step: 3
      });
    } finally {
      this.setData({ loading: false });
    }
  },

  /**
   * 上传图片到云存储
   */
  async uploadImages() {
    const images = this.data.selectedImages;
    const imageUrls = [];
    const total = images.length;

    this.setData({ uploadingImages: true, loadingText: `上传图片 0/${total}...` });

    try {
      for (let i = 0; i < images.length; i++) {
        const file = images[i];
        const fileName = file.name || `image_${i}`;
        const ext = fileName.split('.').pop() || 'jpg';
        const cloudPath = `products/${Date.now()}_${i}.${ext}`;

        this.setData({ loadingText: `上传图片 ${i + 1}/${total}...` });

        const uploadRes = await cloud.uploadFile({
          cloudPath: cloudPath,
          filePath: file.path
        });

        if (uploadRes.fileID) {
          imageUrls.push({
            fileId: uploadRes.fileID,
            fileName: fileName,
            originalName: file.name
          });
        }
      }

      return imageUrls;

    } catch (err) {
      console.error('上传图片失败:', err);
      wx.showToast({
        title: '图片上传失败，请重试',
        icon: 'none'
      });
      return null;
    } finally {
      this.setData({ uploadingImages: false });
    }
  },

  /**
   * 继续导入
   */
  importMore() {
    this.resetUpload();
  },

  /**
   * 跳转到商品列表
   */
  goToProductList() {
    wx.reLaunch({
      url: '/pages/purchaser/product-list/index'
    });
  },

  /**
   * 格式化文件大小
   */
  formatFileSize(size) {
    if (size < 1024) {
      return size + ' B';
    } else if (size < 1024 * 1024) {
      return (size / 1024).toFixed(1) + ' KB';
    } else {
      return (size / (1024 * 1024)).toFixed(1) + ' MB';
    }
  }
});
