/**
 * @fileOverview 获取商品列表云函数
 * @module product/getProductList
 *
 * 功能说明:
 * - 支持按类别/品牌/名称/编号筛选
 * - 支持分页
 * - 默认仅返回启用状态的商品
 * - 数据权限控制：
 *   - 店员(SHOP_ASSISTANT)：只看自己提交的商品（submitted_by）
 *   - 店长(SHOP_MANAGER)：看本门店内所有商品（store_id）
 *   - 采购岗/超管：看全部商品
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
    page = 1,
    pageSize = 20,
    categoryId,
    brand,
    keyword,
    status,
    showDisabled = false,
    submittedBy,
    storeId,
    sourceRole,
    userRole
  } = event;

  try {
    const query = {};

    if (categoryId) {
      query.category_id = categoryId;
    }

    if (brand) {
      query.brand = db.RegExp({ regexp: brand, options: 'i' });
    }

    if (keyword) {
      query.$or = [
        { name: db.RegExp({ regexp: keyword, options: 'i' }) },
        { product_no: db.RegExp({ regexp: keyword, options: 'i' }) }
      ];
    }

    // ========================================
    // 数据权限控制
    // ========================================
    // 店员角色：只看自己提交的商品（submittedBy 必传）
    if (userRole === 'SHOP_ASSISTANT' && submittedBy && submittedBy !== '') {
      query.submitted_by = submittedBy;
    }
    // 店长角色：看本门店内所有商品
    else if (userRole === 'SHOP_MANAGER' && storeId !== undefined && storeId !== '') {
      query.store_id = storeId;
    }
    // 其他情况：使用显式传递的 submittedBy 过滤
    else if (submittedBy !== undefined && submittedBy !== '') {
      query.submitted_by = submittedBy;
    }

    // 默认不显示禁用的商品
    if (!showDisabled) {
      // "我的商品"页面：显示待审核和已通过的商品
      if (sourceRole === 'MY_PRODUCTS') {
        query.status = db.command.in(['ENABLED', 'PENDING_REVIEW']);
      }
      // 采购岗和店长：显示待审核和已通过的商品
      else if (sourceRole === 'PURCHASER' || userRole === 'SHOP_MANAGER') {
        if (status) {
          query.status = status;
        } else {
          query.status = db.command.in(['ENABLED', 'PENDING_REVIEW']);
        }
      }
      // 其他角色默认只显示已通过的商品
      else if (status) {
        query.status = status;
      } else {
        query.status = 'ENABLED';
      }
    } else if (status) {
      query.status = status;
    }

    // 查询总数
    const countResult = await db.collection('product')
      .where(query)
      .count();

    const total = countResult.total;

    // 分页查询
    const skip = (page - 1) * pageSize;
    const listResult = await db.collection('product')
      .where(query)
      .orderBy('created_at', 'desc')
      .skip(skip)
      .limit(pageSize)
      .get();

    // 返回原始数据，前端统一处理分转元
    const list = listResult.data || [];

    return {
      code: 0,
      data: {
        list,
        total,
        page,
        pageSize
      }
    };

  } catch (err) {
    console.error('GetProductList error:', err);
    return { code: 500, message: '服务器错误，请稍后重试' };
  }
};
