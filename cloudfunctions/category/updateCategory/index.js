/**
 * @fileOverview 更新商品类别云函数
 * @module category/updateCategory
 *
 * 功能说明:
 * - 编辑类别信息
 * - 类别变更触发强制退出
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
  const { id, name, sortOrder, status, imageUrl } = event;

  try {
    // 1. 参数校验
    if (!id) {
      return { code: 400, message: '类别ID不能为空' };
    }

    // 2. 查询类别
    const catRes = await db.collection('product_category')
      .doc(id)
      .get();

    if (!catRes.data) {
      return { code: 404, message: '类别不存在' };
    }

    // 3. 构建更新数据
    const updateData = {
      updated_at: new Date()
    };

    if (name) {
      updateData.name = name;
    }

    if (sortOrder !== undefined) {
      updateData.sort_order = sortOrder;
    }

    if (status && ['ENABLED', 'DISABLED'].includes(status)) {
      updateData.status = status;
    }

    if (imageUrl !== undefined) {
      updateData.image_url = imageUrl;
    }

    // 4. 更新类别
    await db.collection('product_category')
      .doc(id)
      .update({
        data: updateData
      });

    // 5. 更新数据版本
    await db.collection('data_version')
      .where({ version_type: 'categories' })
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
      message: '类别更新成功'
    };

  } catch (err) {
    console.error('UpdateCategory error:', err);
    return { code: 500, message: '服务器错误，请稍后重试' };
  }
};
