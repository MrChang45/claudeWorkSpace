/**
 * @fileOverview 强制退出触发器
 * @module database/triggers/force_logout
 *
 * 功能说明:
 * - 基础数据（商品/门店/类别/权限配置/系统配置）变更时触发
 * - 更新数据版本号
 * - 清空受影响用户的 login_token
 * - 记录强制退出日志
 *
 * 触发条件:
 * - 商品表变更
 * - 门店表变更
 * - 商品类别表变更
 * - 角色权限表变更
 * - 系统配置表变更
 */

const cloud = require('wx-server-sdk');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
  traceUser: true
});

const db = cloud.database();

/**
 * 更新数据版本号
 * @param {string} versionType - 版本类型
 */
async function updateDataVersion(versionType) {
  const dataVersion = db.collection('data_version');

  await dataVersion.where({ version_type: versionType })
    .update({
      data: {
        version: db.command.inc(1),
        updated_at: new Date()
      }
    });

  console.log(`[Trigger] Updated data version: ${versionType}`);
}

/**
 * 触发强制退出
 * @param {object} params - 参数
 * @param {string} params.scope - 影响范围：ALL_USERS | STORE_SPECIFIC
 * @param {string[]} params.storeIds - 当scope=STORE_SPECIFIC时的门店ID列表
 * @param {string} params.reason - 退出原因
 */
async function triggerForceLogout(params) {
  const { scope, storeIds = [], reason } = params;

  let query = {};

  if (scope === 'ALL_USERS') {
    // 全部用户
    query = { status: 'APPROVED' };
  } else if (scope === 'STORE_SPECIFIC' && storeIds.length > 0) {
    // 指定门店用户
    query = {
      status: 'APPROVED',
      store_id: db.command.in(storeIds)
    };
  } else {
    return { affected: 0 };
  }

  // 更新所有受影响用户的login_token，设为空字符串使其失效
  const result = await db.collection('user')
    .where(query)
    .update({
      data: {
        login_token: '',
        updated_at: new Date()
      }
    });

  // 记录强制退出日志
  await db.collection('force_logout_log').add({
    data: {
      scope,
      store_ids: storeIds || [],
      reason,
      affected_count: result.updated,
      created_at: new Date()
    }
  });

  console.log(`[Trigger] Force logout triggered: ${scope}, affected: ${result.updated}`);

  return { affected: result.updated };
}

/**
 * 创建操作日志
 */
async function createOperationLog(operatorId, module, action, targetType, targetId, beforeValue, afterValue) {
  await db.collection('operation_log').add({
    data: {
      operator_id: operatorId,
      operator_name: '',
      operator_role: '',
      module,
      action,
      target_type: targetType,
      target_id: targetId,
      before_value: beforeValue || '',
      after_value: afterValue || '',
      created_at: new Date()
    }
  });
}

/**
 * 云函数入口 - forceLogout
 * 用于手动触发强制退出
 */
exports.forceLogout = async (event, context) => {
  const { scope = 'ALL_USERS', storeIds = [], reason = '数据更新' } = event;

  try {
    await triggerForceLogout({ scope, storeIds, reason });
    return { code: 0, message: '强制退出已触发' };
  } catch (err) {
    console.error('[Trigger] Force logout error:', err);
    return { code: 500, message: err.message };
  }
};

/**
 * 云函数入口 - onProductUpdate
 * 商品表更新触发器
 */
exports.onProductUpdate = async (event, context) => {
  try {
    const { docId, updateData } = event;

    // 更新版本号
    await updateDataVersion('products');

    // 触发强制退出
    await triggerForceLogout({
      scope: 'ALL_USERS',
      reason: '商品数据已更新'
    });

    // 记录操作日志
    await createOperationLog(
      updateData.updated_by || '',
      'PRODUCT',
      'UPDATE',
      'product',
      docId
    );

    return { code: 0 };
  } catch (err) {
    console.error('[Trigger] onProductUpdate error:', err);
    return { code: 500, message: err.message };
  }
};

/**
 * 云函数入口 - onStoreUpdate
 * 门店表更新触发器
 */
exports.onStoreUpdate = async (event, context) => {
  try {
    const { docId, storeId, updateData } = event;

    // 更新版本号
    await updateDataVersion('stores');

    // 仅影响该门店用户
    await triggerForceLogout({
      scope: storeId ? 'STORE_SPECIFIC' : 'ALL_USERS',
      storeIds: storeId ? [storeId] : [],
      reason: '门店数据已更新'
    });

    await createOperationLog(
      updateData.updated_by || '',
      'STORE',
      'UPDATE',
      'store',
      docId
    );

    return { code: 0 };
  } catch (err) {
    console.error('[Trigger] onStoreUpdate error:', err);
    return { code: 500, message: err.message };
  }
};

/**
 * 云函数入口 - onCategoryUpdate
 * 商品类别表更新触发器
 */
exports.onCategoryUpdate = async (event, context) => {
  try {
    const { docId, updateData } = event;

    await updateDataVersion('categories');

    await triggerForceLogout({
      scope: 'ALL_USERS',
      reason: '商品类别已更新'
    });

    await createOperationLog(
      updateData.updated_by || '',
      'CATEGORY',
      'UPDATE',
      'product_category',
      docId
    );

    return { code: 0 };
  } catch (err) {
    console.error('[Trigger] onCategoryUpdate error:', err);
    return { code: 500, message: err.message };
  }
};

/**
 * 云函数入口 - onPermissionUpdate
 * 角色权限表更新触发器
 */
exports.onPermissionUpdate = async (event, context) => {
  try {
    const { docId, updateData } = event;

    await updateDataVersion('permission');

    await triggerForceLogout({
      scope: 'ALL_USERS',
      reason: '权限配置已更新'
    });

    await createOperationLog(
      updateData.updated_by || '',
      'PERMISSION',
      'UPDATE',
      'role_permission',
      docId
    );

    return { code: 0 };
  } catch (err) {
    console.error('[Trigger] onPermissionUpdate error:', err);
    return { code: 500, message: err.message };
  }
};

/**
 * 云函数入口 - onConfigUpdate
 * 系统配置表更新触发器
 */
exports.onConfigUpdate = async (event, context) => {
  try {
    const { docId, updateData } = event;

    await updateDataVersion('config');

    await triggerForceLogout({
      scope: 'ALL_USERS',
      reason: '系统配置已更新'
    });

    await createOperationLog(
      updateData.updated_by || '',
      'SYSTEM',
      'UPDATE',
      'system_config',
      docId
    );

    return { code: 0 };
  } catch (err) {
    console.error('[Trigger] onConfigUpdate error:', err);
    return { code: 500, message: err.message };
  }
};
