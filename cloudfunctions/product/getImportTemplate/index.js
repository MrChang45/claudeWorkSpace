/**
 * @fileOverview 获取商品导入Excel模板
 * @module product/getImportTemplate
 *
 * 功能说明:
 * - 生成商品导入的Excel模板文件
 * - 上传到云存储并返回fileID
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

    // 权限检查：仅超管可下载模板
    if (user.role !== 'SUPER_ADMIN') {
      return { code: 403, message: '仅超级管理员可下载模板' };
    }

    // 生成Excel模板
    const templateData = [
      ['product_name', 'brand', 'category', 'spec', 'purchase_price', 'retail_price', 'image'],
      ['示例商品', '示例品牌', '化妆品类', '100g', '10000', '15000', '示例图片.jpg'],
      ['', '', '', '', '', '', ''],
      ['填写说明：', '', '', '', '', '', ''],
      ['1. product_name', '商品名称（必填）', '', '', '', '', ''],
      ['2. brand', '品牌（必填）', '', '', '', '', ''],
      ['3. category', '类别名称（必填）', '', '', '', '', ''],
      ['4. spec', '规格单位（选填）', '', '', '', '', ''],
      ['5. purchase_price', '采购价，单位为分（必填）', '', '', '', '', ''],
      ['6. retail_price', '零售价，单位为分（选填）', '', '', '', '', ''],
      ['7. image', '图片文件名（选填），需与上传的图片名称一致', '', '', '', '', ''],
      ['', '', '', '', '', '', ''],
      ['图片匹配说明：', '', '', '', '', '', ''],
      ['- 图片按行匹配：Excel第2行对应第1张图片，第3行对应第2张图片，以此类推', '', '', '', '', '', ''],
      ['- 请确保先选择图片，再导入Excel，顺序一一对应', '', '', '', '', '', '']
    ];

    // 创建工作簿
    const buffer = xlsx.build([{
      name: '商品导入模板',
      data: templateData
    }]);

    // 上传到云存储
    const fileName = `templates/product_import_template_${Date.now()}.xlsx`;
    const uploadRes = await cloud.uploadFile({
      cloudPath: fileName,
      fileContent: buffer
    });

    if (uploadRes.fileID) {
      return {
        code: 0,
        message: '模板生成成功',
        data: {
          fileID: uploadRes.fileID,
          fileName: '商品导入模板.xlsx'
        }
      };
    } else {
      return { code: 500, message: '模板上传失败' };
    }

  } catch (err) {
    console.error('GetImportTemplate error:', err);
    return { code: 500, message: '服务器错误，请稍后重试' };
  }
};
