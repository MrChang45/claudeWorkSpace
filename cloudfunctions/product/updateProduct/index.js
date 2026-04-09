/**
 * @fileOverview 更新商品云函数
 * @module product/updateProduct
 *
 * 功能说明:
 * - 编辑商品信息
 * - version字段+1
 * - 商品变更触发强制退出
 */

const cloud = require('wx-server-sdk');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
  traceUser: true
});

const db = cloud.database();

/**
 * 云函数入口
 */
exports.main = async (event, context) => {
  const {
    id,
    name,
    categoryId,
    brand,
    spec,
    imageUrl,
    retailPrice,
    purchasePrice,
    status
  } = event;

  try {
    // 1. 参数校验
    if (!id) {
      return { code: 400, message: '商品ID不能为空' };
    }

    // 2. 查询商品
    const productRes = await db.collection('product')
      .doc(id)
      .get();

    if (!productRes.data) {
      return { code: 404, message: '商品不存在' };
    }

    const product = productRes.data;

    // 3. 构建更新数据
    const updateData = {
      updated_at: new Date()
    };

    if (name) {
      updateData.name = name;
    }

    if (categoryId) {
      // 验证类别
      const catRes = await db.collection('product_category')
        .doc(categoryId)
        .get();

      if (!catRes.data) {
        return { code: 400, message: '商品类别不存在' };
      }

      updateData.category_id = categoryId;
      updateData.category_name = catRes.data.name;
      updateData.category_no = catRes.data.category_no;

      // 化妆品类别必填品牌
      if (catRes.data.category_type === 'COSMETIC' && !brand && !product.brand) {
        return { code: 400, message: '化妆品类别必须填写品牌' };
      }
    }

    if (brand !== undefined) {
      updateData.brand = brand;
    }

    if (spec) {
      updateData.spec = spec;
    }

    if (imageUrl !== undefined) {
      updateData.image_url = imageUrl;
    }

    if (retailPrice !== undefined) {
      if (retailPrice < 0) {
        return { code: 400, message: '零售价不能为负数' };
      }
      updateData.retail_price = Math.round(retailPrice * 100);
    }

    if (purchasePrice !== undefined) {
      if (purchasePrice < 0) {
        return { code: 400, message: '采购价不能为负数' };
      }
      updateData.purchase_price = Math.round(purchasePrice * 100);
    }

    if (status && ['ENABLED', 'DISABLED'].includes(status)) {
      updateData.status = status;
    }

    // version +1
    updateData.version = (product.version || 1) + 1;

    // 4. 更新商品
    await db.collection('product')
      .doc(id)
      .update({
        data: updateData
      });

    // 5. 更新数据版本
    await db.collection('data_version')
      .where({ version_type: 'products' })
      .update({
        data: {
          version: db.command.inc(1),
          updated_at: new Date()
        }
      });

    // 6. 触发强制退出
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
      message: '商品更新成功'
    };

  } catch (err) {
    console.error('UpdateProduct error:', err);
    return { code: 500, message: '服务器错误，请稍后重试' };
  }
};
