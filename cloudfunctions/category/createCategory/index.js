/**
 * @fileOverview 创建商品类别云函数
 * @module category/createCategory
 *
 * 功能说明:
 * - 超管创建商品类别
 * - 类别编号唯一性校验
 * - 类别变更触发强制退出
 */

const cloud = require('wx-server-sdk');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
  traceUser: true
});

const db = cloud.database();

// 类别类型
const CATEGORY_TYPE = {
  COSMETIC: 'COSMETIC',     // 化妆品类
  OPERATION: 'OPERATION'    // 门店经营类
};

/**
 * 云函数入口
 */
exports.main = async (event, context) => {
  const { categoryNo, name, categoryType, sortOrder, imageUrl } = event;

  try {
    // 1. 参数校验
    if (!categoryNo || categoryNo.length > 50) {
      return { code: 400, message: '类别编号不能为空，最多50字符' };
    }

    if (!name || name.length > 100) {
      return { code: 400, message: '类别名称不能为空，最多100字符' };
    }

    if (!categoryType || !Object.values(CATEGORY_TYPE).includes(categoryType)) {
      return { code: 400, message: '类别类型不合法' };
    }

    // 2. 验证类别编号唯一性
    const exist = await db.collection('product_category')
      .where({ category_no: categoryNo })
      .count();

    if (exist.total > 0) {
      return { code: 400, message: '该类别编号已存在' };
    }

    // 3. 创建类别
    const result = await db.collection('product_category').add({
      data: {
        category_no: categoryNo,
        name,
        category_type: categoryType,
        level: 1,
        sort_order: sortOrder || 0,
        image_url: imageUrl || '',
        status: 'ENABLED',
        created_at: new Date(),
        updated_at: new Date()
      }
    });

    // 4. 更新数据版本
    await db.collection('data_version')
      .where({ version_type: 'categories' })
      .update({
        data: {
          version: db.command.inc(1),
          updated_at: new Date()
        }
      });

    // 5. 触发强制退出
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
      message: '类别创建成功',
      data: {
        categoryId: result._id
      }
    };

  } catch (err) {
    console.error('CreateCategory error:', err);
    return { code: 500, message: '服务器错误，请稍后重试' };
  }
};
