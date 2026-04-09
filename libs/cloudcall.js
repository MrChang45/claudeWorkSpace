/**
 * @fileOverview 云函数调用封装
 * @description 统一处理云函数调用，包含错误处理和登录态检查
 */

/**
 * 调用云函数
 * @param {Object} options - 调用参数
 * @param {string} options.name - 云函数名称
 * @param {Object} options.data - 请求参数
 * @param {boolean} options.showLoading - 是否显示加载提示
 */
function callFunction(options) {
  const { name, data = {}, showLoading = true } = options;
  // 将 auth/login 格式转换为 auth-login 格式
  const cloudFunctionName = name.replace(/\//g, '-');

  // 自动注入userId（超管场景需要）
  const app = getApp();
  const userId = app.globalData.userInfo?.id;
  const requestData = userId ? { ...data, userId } : data;

  return new Promise((resolve, reject) => {
    // 显示加载提示
    if (showLoading) {
      wx.showLoading({ title: '加载中...', mask: true });
    }

    wx.cloud.callFunction({
      name: cloudFunctionName,
      data: requestData,
      config: {
        env: 'chj-2026-5gutcp1q678e8fe5'
      },
      success: (res) => {
        if (showLoading) {
          wx.hideLoading();
        }

        // 处理业务错误
        if (res.result && res.result.code !== 0) {
          // Token失效
          if (res.result.code === 401) {
            wx.showModal({
              title: '提示',
              content: res.result.message || '登录已过期，请重新登录',
              showCancel: false,
              success: () => {
                // 触发全局登出
                const app = getApp();
                app.logout();
              }
            });
            reject(res.result);
            return;
          }

          // 其他业务错误
          wx.showToast({
            title: res.result.message || '请求失败',
            icon: 'none',
            duration: 2000
          });
          reject(res.result);
          return;
        }

        resolve(res.result);
      },
      fail: (err) => {
        if (showLoading) {
          wx.hideLoading();
        }

        wx.showToast({
          title: '网络请求失败',
          icon: 'none',
          duration: 2000
        });
        reject(err);
      }
    });
  });
}

/**
 * 云函数调用 - 不显示加载提示
 */
function callFunctionQuiet(options) {
  return callFunction({ ...options, showLoading: false });
}

/**
 * 云函数调用 - 上传文件
 * @param {string} cloudPath - 云存储路径
 * @param {string} filePath - 本地文件路径
 */
function uploadFile(cloudPath, filePath) {
  return new Promise((resolve, reject) => {
    wx.cloud.uploadFile({
      cloudPath,
      filePath,
      config: {
        env: 'chj-2026-5gutcp1q678e8fe5'
      },
      success: (res) => {
        resolve(res);
      },
      fail: (err) => {
        wx.showToast({
          title: '上传失败',
          icon: 'none'
        });
        reject(err);
      }
    });
  });
}

/**
 * 云函数调用 - 下载文件
 * @param {string} fileID - 云文件ID
 */
function downloadFile(fileID) {
  return new Promise((resolve, reject) => {
    wx.cloud.downloadFile({
      fileID,
      config: {
        env: 'chj-2026-5gutcp1q678e8fe5'
      },
      success: (res) => {
        resolve(res);
      },
      fail: (err) => {
        reject(err);
      }
    });
  });
}

module.exports = {
  callFunction,
  callFunctionQuiet,
  uploadFile,
  downloadFile
};
