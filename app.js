/**
 * @fileOverview 小程序应用入口
 * @description 负责全局状态管理、登录状态检查、数据版本检测
 */

const cloud = require('./libs/cloudcall'); // 云函数调用封装

App({
  globalData: {
    userInfo: null,
    token: null,
    permissions: null,
    dataVersion: {},
    systemConfig: {},
    myOrdersFilterStatus: null  // 用于从首页跳转到我的提报时传递筛选状态
  },

  // 购物车更新事件处理
  _cartUpdateHandlers: [],

  /**
   * 注册购物车更新监听
   */
  onCartUpdate(callback) {
    if (typeof callback === 'function') {
      this._cartUpdateHandlers.push(callback);
    }
  },

  /**
   * 取消购物车更新监听
   */
  offCartUpdate(callback) {
    if (callback) {
      const index = this._cartUpdateHandlers.indexOf(callback);
      if (index > -1) {
        this._cartUpdateHandlers.splice(index, 1);
      }
    }
  },

  /**
   * 触发购物车更新
   */
  emitCartUpdate() {
    this._cartUpdateHandlers.forEach(handler => {
      try {
        handler();
      } catch (e) {
        console.error('[CartUpdate] Handler error:', e);
      }
    });
  },

  /**
   * 小程序初始化
   */
  onLaunch() {
    // 初始化云开发
    wx.cloud.init({
      env: 'chj-2026-5gutcp1q678e8fe5',
      traceUser: true
    });

    // 检查登录状态
    const isLoggedIn = this.checkLoginStatus();

    // 屏蔽数据版本检测（每30秒轮询，改为仅登录时同步）
    // this.startDataVersionCheck();

    // 如果已登录且未过期，跳转到角色首页
    if (isLoggedIn) {
      this.goToRoleHome();
    }
  },

  /**
   * 检查登录状态
   * @returns {boolean} 是否已登录且未过期
   */
  checkLoginStatus() {
    const token = wx.getStorageSync('token');
    const userInfo = wx.getStorageSync('userInfo');
    const loginTime = wx.getStorageSync('loginTime');
    const savedPhone = wx.getStorageSync('savedPhone');

    // 检查登录是否过期（30天）
    const EXPIRY_DAYS = 30;
    const EXPIRY_MS = EXPIRY_DAYS * 24 * 60 * 60 * 1000;

    if (token && userInfo && loginTime) {
      const now = Date.now();
      if (now - loginTime > EXPIRY_MS) {
        // 登录已过期，清除登录信息
        this.clearLoginData();
        return false;
      }

      this.globalData.token = token;
      this.globalData.userInfo = userInfo;
      this.globalData.permissions = wx.getStorageSync('permissions');
      this.globalData.dataVersion = wx.getStorageSync('dataVersion') || {};
      return true;
    }

    return false;
  },

  /**
   * 清除登录相关数据
   */
  clearLoginData() {
    wx.removeStorageSync('token');
    wx.removeStorageSync('userInfo');
    wx.removeStorageSync('permissions');
    wx.removeStorageSync('loginTime');
    wx.removeStorageSync('savedPhone');
    // 清除商品缓存，确保下次登录重新同步
    wx.removeStorageSync('products');
    wx.removeStorageSync('productVersion');
    wx.removeStorageSync('productImageMap');
    wx.removeStorageSync('lastProductCheckTime');
    wx.removeStorageSync('categories');
    // 保留 dataVersion

    this.globalData.token = null;
    this.globalData.userInfo = null;
    this.globalData.permissions = null;
  },

  /**
   * 启动数据版本检测（每30秒轮询）
   */
  startDataVersionCheck() {
    setInterval(async () => {
      if (!this.globalData.token) return;

      try {
        const res = await cloud.callFunction({
          name: 'sync/checkDataVersion',
          data: {
            currentVersions: this.globalData.dataVersion
          }
        });

        if (res.code === 0 && res.data) {
          // 检查是否有更新
          if (res.data.has_update) {
            console.log('[Version] Data update detected');

            // 同步最新数据
            await this.syncBaseData();

            // 通知用户
            wx.showModal({
              title: '数据已更新',
              content: '系统数据已更新，请重新登录以获取最新内容',
              showCancel: false,
              success: () => {
                this.logout();
              }
            });
          }

          // 检查是否被强制退出
          if (res.data.force_logout) {
            wx.showModal({
              title: '登录已失效',
              content: '您的账号已在其他设备登录，请重新登录',
              showCancel: false,
              success: () => {
                this.logout();
              }
            });
          }
        }
      } catch (err) {
        console.error('[VersionCheck] Error:', err);
      }
    }, 30000); // 30秒
  },

  /**
   * 同步基础数据
   */
  async syncBaseData() {
    try {
      // 显示同步提示
      wx.showLoading({ title: '同步商品数据...', mask: true });

      const res = await cloud.callFunction({
        name: 'sync/syncBaseData'
      });

      if (res.code === 0 && res.data) {
        // 缓存商品数据
        if (res.data.products) {
          wx.setStorageSync('products', res.data.products);
        }

        // 缓存类别数据
        if (res.data.categories) {
          wx.setStorageSync('categories', res.data.categories);
        }

        // 缓存门店数据
        if (res.data.stores) {
          wx.setStorageSync('stores', res.data.stores);
        }

        // 缓存系统配置
        if (res.data.config) {
          wx.setStorageSync('systemConfig', res.data.config);
          this.globalData.systemConfig = res.data.config;
        }

        // 缓存数据版本
        if (res.data.versions) {
          wx.setStorageSync('dataVersion', res.data.versions);
          this.globalData.dataVersion = res.data.versions;
        }

        // 下载商品图片到本地
        if (res.data.products && res.data.products.length > 0) {
          wx.hideLoading();
          wx.showLoading({ title: '下载商品图片...', mask: true });
          await this.downloadProductImages(res.data.products);
        }
      }

      wx.hideLoading();
    } catch (err) {
      wx.hideLoading();
      console.error('[SyncBaseData] Error:', err);
    }
  },

  /**
   * 下载商品图片到本地
   * @param {Array} products - 商品列表
   */
  async downloadProductImages(products) {
    const imageMap = {};
    const fs = wx.getFileSystemManager();

    // 确保图片目录存在
    const saveDir = `${wx.env.USER_DATA_PATH}/product_images`;

    try {
      // 确保目录存在
      await new Promise((resolve, reject) => {
        fs.mkdir({
          dirPath: saveDir,
          recursive: true,
          success: resolve,
          fail: (err) => {
            // 目录已存在也会失败，但不影响继续
            resolve();
          }
        });
      });

      // 遍历下载每张图片
      for (const product of products) {
        if (product.image_url) {
          const imageUrl = product.image_url;
          const fileName = `${product._id}.jpg`;
          const savePath = `${saveDir}/${fileName}`;

          try {
            // 检查文件是否已存在
            const exist = await new Promise((resolve) => {
              fs.access({
                path: savePath,
                success: () => resolve(true),
                fail: () => resolve(false)
              });
            });

            if (!exist) {
              // 下载图片
              if (imageUrl.startsWith('cloud://')) {
                // 云存储图片
                const cloudRes = await wx.cloud.downloadFile({
                  fileID: imageUrl
                });
                const tempFilePath = cloudRes.tempFilePath;

                // 保存到本地
                await new Promise((resolve, reject) => {
                  fs.saveFile({
                    tempFilePath: tempFilePath,
                    filePath: savePath,
                    success: resolve,
                    fail: reject
                  });
                });
              } else {
                // 普通 URL 图片
                await new Promise((resolve, reject) => {
                  wx.downloadFile({
                    url: imageUrl,
                    success: (res) => {
                      if (res.statusCode === 200) {
                        fs.saveFile({
                          tempFilePath: res.tempFilePath,
                          filePath: savePath,
                          success: resolve,
                          fail: reject
                        });
                      } else {
                        resolve(); // 下载失败跳过
                      }
                    },
                    fail: () => resolve() // 下载失败跳过
                  });
                });
              }
            }

            // 保存图片路径到映射
            imageMap[product._id] = savePath;
          } catch (err) {
            console.error(`[DownloadImage] Failed for ${product._id}:`, err);
            // 下载失败，使用默认图
            imageMap[product._id] = '';
          }
        } else {
          imageMap[product._id] = '';
        }
      }

      // 保存图片映射到本地
      wx.setStorageSync('productImageMap', imageMap);

    } catch (err) {
      console.error('[DownloadProductImages] Error:', err);
    }
  },

  /**
   * 登录成功处理
   * @param {Object} res - 登录返回数据
   * @param {string} phone - 手机号（用于自动填充）
   */
  onLoginSuccess(res, phone) {
    const { token, userInfo, permission, dataVersion } = res;

    // 保存全局数据
    this.globalData.token = token;
    this.globalData.userInfo = userInfo;
    this.globalData.permissions = permission;
    this.globalData.dataVersion = dataVersion;

    const loginTime = Date.now();

    // 写入本地存储
    wx.setStorageSync('token', token);
    wx.setStorageSync('userInfo', userInfo);
    wx.setStorageSync('permissions', permission);
    wx.setStorageSync('dataVersion', dataVersion);
    wx.setStorageSync('loginTime', loginTime);
    wx.setStorageSync('savedPhone', phone); // 保存手机号用于自动填充

    // AUDITOR角色跳过商品同步，直接跳转审核员首页
    if (userInfo.role === 'AUDITOR') {
      wx.setStorageSync('lastProductCheckTime', Date.now());
      wx.reLaunch({ url: '/pages/auditor/home/index' });
      return;
    }

    // SUPER_ADMIN角色跳转到管理后台首页
    if (userInfo.role === 'SUPER_ADMIN') {
      wx.setStorageSync('lastProductCheckTime', Date.now());
      wx.reLaunch({ url: '/pages/super-admin/home/index' });
      return;
    }

    // PURCHASER角色跳转到采购岗首页
    if (userInfo.role === 'PURCHASER') {
      wx.setStorageSync('lastProductCheckTime', Date.now());
      wx.reLaunch({ url: '/pages/purchaser/home/index' });
      return;
    }

    // 重置商品检查时间
    wx.setStorageSync('lastProductCheckTime', Date.now());

    // 直接跳转到角色首页
    this.goToRoleHome();
  },

  /**
   * 检查并同步商品数据
   */
  async checkAndSyncProducts() {
    try {
      const localProducts = wx.getStorageSync('products') || [];

      // 如果本地没有商品，直接提示同步
      if (localProducts.length === 0) {
        wx.showModal({
          title: '商品数据同步',
          content: '点击确定同步商品数据',
          confirmText: '立即同步',
          cancelText: '稍后',
          showCancel: true,
          success: (modalRes) => {
            // 无论用户选择什么，都更新检查时间（算作已检测）
            wx.setStorageSync('lastProductCheckTime', Date.now());

            if (modalRes.confirm) {
              // 直接调用 app 的同步方法
              this.syncBaseData().then(() => {
                wx.showToast({ title: '同步成功', icon: 'success' });
                // 通知商品列表页面刷新
                this.emitCartUpdate();
              }).catch(() => {
                wx.showToast({ title: '同步失败', icon: 'none' });
              });
            } else {
              // 用户选择稍后，跳转到角色首页
              this.goToRoleHome();
            }
          }
        });
      } else {
        // 本地有商品，也更新检查时间（避免首页重复检测）
        wx.setStorageSync('lastProductCheckTime', Date.now());
        this.goToRoleHome();
      }
    } catch (err) {
      console.error('[App] checkAndSyncProducts error:', err);
      this.goToRoleHome();
    }
  },

  /**
   * 根据角色跳转到对应首页
   */
  goToRoleHome() {
    const userInfo = this.globalData.userInfo;
    if (!userInfo) {
      wx.reLaunch({ url: '/pages/login/login/login' });
      return;
    }

    const roleRoutes = {
      'SUPER_ADMIN': '/pages/super-admin/home/index',
      'SHOP_ASSISTANT': '/pages/shop-assistant/home/index',
      'SHOP_MANAGER': '/pages/shop-manager/home/index',
      'AUDITOR': '/pages/auditor/home/index',
      'PURCHASER': '/pages/purchaser/home/index',
      'BOSS': '/pages/boss/home/index'
    };

    const targetUrl = roleRoutes[userInfo.role];
    if (targetUrl) {
      wx.reLaunch({ url: targetUrl });
    } else {
      wx.reLaunch({ url: '/pages/login/login/login' });
    }
  },

  /**
   * 触发商品数据同步（供页面调用）
   */
  triggerProductSync() {
    wx.showLoading({ title: '同步中...' });
    this.syncBaseData().then(() => {
      wx.hideLoading();
      wx.showToast({ title: '同步成功', icon: 'success' });
      // 通知刷新
      this.emitCartUpdate();
    }).catch(() => {
      wx.hideLoading();
      wx.showToast({ title: '同步失败', icon: 'none' });
    });
  },

  /**
   * 退出登录
   * @param {boolean} showLoginPage - 是否跳转到登录页，默认true
   */
  logout(showLoginPage = true) {
    // 清除所有登录相关数据
    this.clearLoginData();

    // 跳转登录页（使用reLaunch清空页面栈）
    if (showLoginPage) {
      wx.reLaunch({
        url: '/pages/login/login/login'
      });
    }
  },

  /**
   * 检查是否有指定权限
   * @param {string} permission - 权限标识
   */
  hasPermission(permission) {
    const permissions = this.globalData.permissions;
    if (!permissions) return false;

    // 超管拥有所有权限
    if (this.globalData.userInfo?.role === 'SUPER_ADMIN') return true;

    // 检查权限列表
    const list = permissions.permissions || [];
    return list.includes(permission) || list.includes('*');
  },

  /**
   * 检查是否有指定菜单
   * @param {string} menuCode - 菜单编码
   */
  hasMenu(menuCode) {
    const permissions = this.globalData.permissions;
    if (!permissions) return false;

    if (this.globalData.userInfo?.role === 'SUPER_ADMIN') return true;

    const menus = permissions.menuCodes || [];
    return menus.includes(menuCode) || menus.includes('*');
  }
});
