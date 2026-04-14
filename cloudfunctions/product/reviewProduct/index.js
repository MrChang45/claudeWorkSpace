/**
 * @fileOverview 商品审核云函数
 * @module product/reviewProduct
 *
 * 功能说明:
 * - 采购岗审核店员/店长提交的商品
 * - 审核通过时必须填写销售价
 * - 审核拒绝则商品状态改为禁用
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
  const wxContext = cloud.getWXContext();
  const {
    productId,
    action,
    retailPrice,
    purchasePrice,
    name,
    brand,
    spec,
    categoryId,
    imageUrl,
    reviewedByName
  } = event;

  try {
    // 1. 参数校验
    if (!productId) {
      return { code: 400, message: '商品ID不能为空' };
    }

    if (!action || !['approve', 'reject'].includes(action)) {
      return { code: 400, message: '审核操作无效' };
    }

    // 2. 查询商品
    const productRes = await db.collection('product').doc(productId).get();

    if (!productRes.data) {
      return { code: 404, message: '商品不存在' };
    }

    const product = productRes.data;

    if (product.status !== 'PENDING_REVIEW') {
      return { code: 400, message: '该商品不在待审核状态' };
    }

    // 3. 审核通过处理
    if (action === 'approve') {
      if (retailPrice === undefined || retailPrice <= 0) {
        return { code: 400, message: '审核通过必须填写销售价' };
      }

      const updateData = {
        status: 'ENABLED',
        retail_price: Math.round(retailPrice * 100),
        purchase_price: purchasePrice ? Math.round(purchasePrice * 100) : 0,
        reviewed_by: wxContext.OPENID,
        reviewed_by_name: reviewedByName || '',
        reviewed_at: new Date(),
        updated_at: new Date(),
        version: (product.version || 1) + 1
      };

      // 可选修改商品详情
      if (name) updateData.name = name;
      if (brand !== undefined) updateData.brand = brand;
      if (spec) updateData.spec = spec;
      if (imageUrl !== undefined) updateData.image_url = imageUrl;

      if (categoryId) {
        const catRes = await db.collection('product_category').doc(categoryId).get();
        if (catRes.data) {
          updateData.category_id = categoryId;
          updateData.category_name = catRes.data.name;
          updateData.category_no = catRes.data.category_no;
        }
      }

      await db.collection('product').doc(productId).update({
        data: updateData
      });
    }

    // 4. 审核拒绝处理
    if (action === 'reject') {
      await db.collection('product').doc(productId).update({
        data: {
          status: 'DISABLED',
          reviewed_by: wxContext.OPENID,
          reviewed_by_name: reviewedByName || '',
          reviewed_at: new Date(),
          updated_at: new Date(),
          version: (product.version || 1) + 1
        }
      });
    }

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
      message: action === 'approve' ? '审核通过，商品已上架' : '已拒绝该商品'
    };

  } catch (err) {
    console.error('ReviewProduct error:', err);
    return { code: 500, message: '服务器错误，请稍后重试' };
  }
};
