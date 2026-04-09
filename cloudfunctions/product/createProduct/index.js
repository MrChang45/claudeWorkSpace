/**
 * @fileOverview 创建商品云函数
 * @module product/createProduct
 *
 * 功能说明:
 * - 采购岗/超管创建商品
 * - 自动生成商品编号（PROD_YYYYMMDD_XXX）
 * - 化妆品类别必填品牌
 * - 商品变更触发强制退出
 */

const cloud = require('wx-server-sdk');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
  traceUser: true
});

const db = cloud.database();

/**
 * 生成商品编号
 */
function generateProductNo() {
  const now = new Date();
  const dateStr = now.toISOString().slice(0, 10).replace(/-/g, '');
  const random = Math.floor(Math.random() * 1000).toString().padStart(3, '0');
  return `PROD_${dateStr}_${random}`;
}

/**
 * 云函数入口
 */
exports.main = async (event, context) => {
  const {
    name,
    categoryId,
    brand,
    spec,
    imageUrl,
    retailPrice,
    purchasePrice
  } = event;

  try {
    // 1. 参数校验
    if (!name || name.length > 100) {
      return { code: 400, message: '商品名称不能为空，最多100字符' };
    }

    if (!categoryId) {
      return { code: 400, message: '请选择商品类别' };
    }

    if (!spec || spec.length > 50) {
      return { code: 400, message: '规格不能为空，最多50字符' };
    }

    if (retailPrice === undefined || retailPrice < 0) {
      return { code: 400, message: '零售价不能为空且不能为负数' };
    }

    if (purchasePrice === undefined || purchasePrice < 0) {
      return { code: 400, message: '采购价不能为空且不能为负数' };
    }

    // 2. 验证类别
    const catRes = await db.collection('product_category')
      .doc(categoryId)
      .get();

    if (!catRes.data) {
      return { code: 400, message: '商品类别不存在' };
    }

    if (catRes.data.status !== 'ENABLED') {
      return { code: 400, message: '该商品类别已停用' };
    }

    // 3. 化妆品类别必填品牌
    if (catRes.data.category_type === 'COSMETIC' && !brand) {
      return { code: 400, message: '化妆品类别必须填写品牌' };
    }

    // 4. 生成商品编号
    let productNo = generateProductNo();
    let exist = await db.collection('product')
      .where({ product_no: productNo })
      .count();

    while (exist.total > 0) {
      productNo = generateProductNo();
      exist = await db.collection('product')
        .where({ product_no: productNo })
        .count();
    }

    // 5. 创建商品
    const result = await db.collection('product').add({
      data: {
        product_no: productNo,
        name,
        category_id: categoryId,
        category_name: catRes.data.name,
        category_no: catRes.data.category_no,
        brand: brand || '',
        spec,
        image_url: imageUrl || '',
        retail_price: Math.round(retailPrice * 100), // 转为分
        purchase_price: Math.round(purchasePrice * 100), // 转为分
        version: 1,
        status: 'ENABLED',
        created_at: new Date(),
        updated_at: new Date()
      }
    });

    // 6. 更新数据版本
    await db.collection('data_version')
      .where({ version_type: 'products' })
      .update({
        data: {
          version: db.command.inc(1),
          updated_at: new Date()
        }
      });

    // 7. 触发强制退出
    await db.collection('user')
      .where({ status: 'APPROVED' })
      .update({
        data: {
          login_token: '',
          updated_at: new Date()
        }
      });

    return {
      code: 0,
      message: '商品创建成功',
      data: {
        productId: result._id,
        productNo
      }
    };

  } catch (err) {
    console.error('CreateProduct error:', err);
    return { code: 500, message: '服务器错误，请稍后重试' };
  }
};
