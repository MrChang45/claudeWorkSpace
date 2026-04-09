/**
 * @fileOverview 批量导入商品云函数
 * @module product/importProducts
 *
 * 功能说明:
 * - 从Excel文件批量导入商品
 * - 支持预览和实际导入两种模式
 * - 自动处理商品编号生成
 * - 支持图片关联（通过文件名匹配）
 */

const cloud = require('wx-server-sdk');
const xlsx = require('node-xlsx');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
  traceUser: true
});

const db = cloud.database();

/**
 * 云函数入口
 */
exports.main = async (event, context) => {
  const { action, filePath, images } = event;

  try {
    // 获取当前用户
    const wxContext = cloud.getWXContext();
    const openid = wxContext.OPENID;
    const userId = event.userId || wxContext.USER_ID;

    let user;

    // 优先通过userId查找
    if (userId) {
      const userByIdRes = await db.collection('user').doc(userId).get();
      if (userByIdRes.data) {
        user = userByIdRes.data;
      }
    }

    // 如果没找到，尝试通过openid查找
    if (!user && openid) {
      const userRes = await db.collection('user')
        .where({ _openid: openid, status: 'APPROVED' })
        .limit(1)
        .get();
      if (userRes.data && userRes.data[0]) {
        user = userRes.data[0];
      }
    }

    if (!user) {
      return { code: 401, message: '用户不存在' };
    }

    // 权限检查：仅超管可导入
    if (user.role !== 'SUPER_ADMIN') {
      return { code: 403, message: '仅超级管理员可导入商品' };
    }

    if (action === 'preview') {
      return await previewExcel(filePath);
    } else if (action === 'import') {
      return await importProducts(filePath, images);
    } else {
      return { code: 400, message: '未知操作' };
    }

  } catch (err) {
    console.error('ImportProducts error:', err);
    return { code: 500, message: '服务器错误，请稍后重试' };
  }
};

/**
 * 预览Excel数据
 * @param {string} filePath - 云存储文件路径
 */
async function previewExcel(filePath) {
  try {
    // 下载Excel文件
    const fileRes = await cloud.downloadFile({
      fileID: filePath
    });

    const buffer = fileRes.buffer;

    // 解析Excel
    const workSheets = xlsx.parse(buffer);

    if (!workSheets || workSheets.length === 0) {
      return { code: 400, message: 'Excel文件为空' };
    }

    const sheet = workSheets[0];
    const data = sheet.data;

    if (!data || data.length < 2) {
      return { code: 400, message: 'Excel文件数据不足' };
    }

    // 获取表头（第一行）
    const headers = data[0].map(h => String(h).toLowerCase().trim());

    // 映射字段
    const fieldMap = {
      'product_name': 'product_name',
      'name': 'product_name',
      'productname': 'product_name',
      'brand': 'brand',
      'category': 'category',
      'category_name': 'category',
      'spec': 'spec',
      'specification': 'spec',
      'purchase_price': 'purchase_price',
      'price': 'purchase_price',
      'cost': 'purchase_price',
      'retail_price': 'retail_price',
      'sale_price': 'retail_price'
    };

    // 解析数据行
    const products = [];
    const errors = [];

    for (let i = 1; i < data.length; i++) {
      const row = data[i];
      if (!row || row.length === 0) continue;

      const rowData = {};
      let hasData = false;

      headers.forEach((header, index) => {
        const mappedField = fieldMap[header];
        if (mappedField && row[index] !== undefined && row[index] !== null) {
          rowData[mappedField] = String(row[index]).trim();
          if (mappedField === 'product_name' && rowData[mappedField]) {
            hasData = true;
          }
        }
      });

      if (hasData) {
        // 验证必填字段
        if (!rowData.product_name) {
          errors.push({ row: i + 1, message: '商品名称不能为空' });
          continue;
        }
        if (!rowData.brand) {
          errors.push({ row: i + 1, message: '品牌不能为空' });
          continue;
        }
        if (!rowData.category) {
          errors.push({ row: i + 1, message: '类别不能为空' });
          continue;
        }
        if (!rowData.purchase_price || isNaN(Number(rowData.purchase_price))) {
          errors.push({ row: i + 1, message: '采购价无效' });
          continue;
        }

        products.push({
          product_name: rowData.product_name,
          brand: rowData.brand,
          category: rowData.category,
          spec: rowData.spec || '',
          purchase_price: Math.round(Number(rowData.purchase_price)),
          retail_price: rowData.retail_price ? Math.round(Number(rowData.retail_price)) : 0
        });
      }
    }

    // 限制预览数量
    const previewData = products.slice(0, 20);

    return {
      code: 0,
      data: previewData,
      total: products.length,
      errors: errors.slice(0, 10)
    };

  } catch (err) {
    console.error('PreviewExcel error:', err);
    return { code: 500, message: '文件解析失败' };
  }
}

/**
 * 执行批量导入
 * @param {string} filePath - 云存储文件路径
 * @param {Array} images - 已上传的图片数组
 */
async function importProducts(filePath, images) {
  try {
    // 下载并解析Excel
    const fileRes = await cloud.downloadFile({
      fileID: filePath
    });

    const buffer = fileRes.buffer;
    const workSheets = xlsx.parse(buffer);

    if (!workSheets || workSheets.length === 0) {
      return { code: 400, message: 'Excel文件为空' };
    }

    const sheet = workSheets[0];
    const data = sheet.data;

    if (!data || data.length < 2) {
      return { code: 400, message: 'Excel文件数据不足' };
    }

    // 解析数据
    const headers = data[0].map(h => String(h).toLowerCase().trim());
    const fieldMap = {
      'product_name': 'product_name',
      'name': 'product_name',
      'brand': 'brand',
      'category': 'category',
      'category_name': 'category',
      'spec': 'spec',
      'purchase_price': 'purchase_price',
      'retail_price': 'retail_price',
      'image': 'image',
      'image_name': 'image'
    };

    // 图片列表（按选择顺序排列，用于按行匹配）
    const imageList = images || [];

    const productsToImport = [];
    const errors = [];
    let skipped = 0;

    for (let i = 1; i < data.length; i++) {
      const row = data[i];
      if (!row || row.length === 0) continue;

      const rowData = {};
      let hasData = false;

      headers.forEach((header, index) => {
        const mappedField = fieldMap[header];
        if (mappedField && row[index] !== undefined && row[index] !== null) {
          rowData[mappedField] = String(row[index]).trim();
          if (mappedField === 'product_name' && rowData[mappedField]) {
            hasData = true;
          }
        }
      });

      if (hasData) {
        // 验证必填字段
        if (!rowData.product_name || !rowData.brand || !rowData.category) {
          errors.push({ row: i + 1, message: '缺少必填字段' });
          continue;
        }

        const purchasePrice = Math.round(Number(rowData.purchase_price)) || 0;
        if (purchasePrice <= 0) {
          errors.push({ row: i + 1, message: '采购价无效' });
          continue;
        }

        // 按行匹配图片：第 i-1 行（数据行从1开始）对应第 i-1 张图片
        const matchedImage = matchImageByRow(imageList, i - 1);

        productsToImport.push({
          product_no: await generateProductNo(),
          product_name: rowData.product_name,
          brand: rowData.brand,
          category: rowData.category,
          spec: rowData.spec || '',
          purchase_price: purchasePrice,
          retail_price: Math.round(Number(rowData.retail_price)) || 0,
          image_url: matchedImage || '',
          status: 'ENABLED',
          created_at: new Date(),
          updated_at: new Date()
        });
      }
    }

    // 统计匹配的图片数量
    const matchedImagesCount = productsToImport.filter(p => p.image_url).length;

    // 批量插入
    let success = 0;
    const batchSize = 50;

    for (let j = 0; j < productsToImport.length; j += batchSize) {
      const batch = productsToImport.slice(j, j + batchSize);
      try {
        await db.collection('product').add({
          data: batch
        });
        success += batch.length;
      } catch (err) {
        console.error('Batch insert error:', err);
        errors.push({ row: j + 1, message: '批量插入失败' });
      }
    }

    return {
      code: 0,
      message: '导入完成',
      data: {
        success,
        failed: errors.length,
        skipped,
        images: matchedImagesCount
      },
      errors: errors.slice(0, 20)
    };

  } catch (err) {
    console.error('ImportProducts error:', err);
    return { code: 500, message: '导入失败，请稍后重试' };
  }
}

/**
 * 按行匹配图片
 * @param {Array} images - 图片数组，按选择顺序排列
 * @param {number} rowIndex - 当前行索引（从0开始）
 * @returns {string} 匹配的云存储fileID
 */
function matchImageByRow(images, rowIndex) {
  if (!images || images.length === 0) {
    return '';
  }

  // 按行匹配：第 rowIndex 张图片对应第 rowIndex 行
  if (rowIndex < images.length) {
    const img = images[rowIndex];
    return img && img.fileId ? img.fileId : '';
  }

  return '';
}

/**
 * 生成商品编号
 */
async function generateProductNo() {
  const prefix = 'PRD';
  const date = new Date();
  const dateStr = `${date.getFullYear()}${String(date.getMonth() + 1).padStart(2, '0')}${String(date.getDate()).padStart(2, '0')}`;

  // 查询当天最后一个编号
  const res = await db.collection('product')
    .where({
      product_no: db.RegExp({
        regexp: `^${prefix}${dateStr}`,
        options: 'i'
      })
    })
    .orderBy('created_at', 'desc')
    .limit(1)
    .get();

  let seq = 1;
  if (res.data && res.data.length > 0) {
    const lastNo = res.data[0].product_no;
    const lastSeq = parseInt(lastNo.split('_').pop() || '0');
    seq = lastSeq + 1;
  }

  return `${prefix}${dateStr}_${String(seq).padStart(4, '0')}`;
}
