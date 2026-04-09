/**
 * @fileOverview 图片缓存管理器
 * @description 全局图片缓存，支持下载网络图片到本地，所有页面共享
 */

const CACHE_KEY = 'productImageMap';

/**
 * 获取缓存的图片路径
 */
function getLocalImage(productId) {
  try {
    var imageMap = wx.getStorageSync(CACHE_KEY) || {};
    return imageMap[productId] || null;
  } catch (e) {
    return null;
  }
}

/**
 * 保存图片到本地缓存
 */
function saveImageToLocal(productId, imageUrl) {
  if (!imageUrl) return Promise.resolve(null);
  if (imageUrl.indexOf('wxfile://') === 0) return Promise.resolve(null);
  if (imageUrl.indexOf('http://tmp') === 0) return Promise.resolve(null);

  return new Promise(function(resolve) {
    wx.downloadFile({
      url: imageUrl,
      success: function(downloadResult) {
        if (downloadResult.statusCode === 200) {
          wx.saveFile({
            tempFilePath: downloadResult.tempFilePath,
            success: function(savedPath) {
              try {
                var imageMap = wx.getStorageSync(CACHE_KEY) || {};
                imageMap[productId] = savedPath.savedFilePath;
                wx.setStorageSync(CACHE_KEY, imageMap);
              } catch (e) {
                // ignore
              }
              resolve(savedPath.savedFilePath);
            },
            fail: function() {
              resolve(null);
            }
          });
        } else {
          resolve(null);
        }
      },
      fail: function() {
        resolve(null);
      }
    });
  });
}

/**
 * 同步获取图片路径（优先本地，无则返回网络URL）
 */
function getImageSync(productId, imageUrl) {
  var localPath = getLocalImage(productId);
  if (localPath) {
    return localPath;
  }
  // 异步缓存
  if (imageUrl) {
    saveImageToLocal(productId, imageUrl);
    return imageUrl;
  }
  return '/images/default-product.png';
}

/**
 * 批量缓存图片
 */
function cacheImages(products) {
  if (!products || !products.length) return;
  var imageMap = wx.getStorageSync(CACHE_KEY) || {};
  var toCache = [];

  for (var i = 0; i < products.length; i++) {
    var p = products[i];
    if (!imageMap[p._id] && p.image_url) {
      toCache.push({ id: p._id, url: p.image_url });
    }
  }

  // 异步缓存，每次最多3张
  var batch = toCache.slice(0, 3);
  for (var j = 0; j < batch.length; j++) {
    saveImageToLocal(batch[j].id, batch[j].url);
  }
}

/**
 * 清理所有缓存
 */
function clearAllCache() {
  try {
    wx.removeStorageSync(CACHE_KEY);
  } catch (e) {
    // ignore
  }
}

module.exports = {
  getLocalImage: getLocalImage,
  saveImageToLocal: saveImageToLocal,
  getImageSync: getImageSync,
  cacheImages: cacheImages,
  clearAllCache: clearAllCache
};
