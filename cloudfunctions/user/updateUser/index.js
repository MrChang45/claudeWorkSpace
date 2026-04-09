/**
 * @fileOverview 更新用户云函数
 * @module user/updateUser
 *
 * 功能说明:
 * - 编辑用户姓名、角色、所属门店、状态、零售价可见性
 * - 不支持修改手机号
 * - 基础数据变更触发强制退出
 */

const cloud = require('wx-server-sdk');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
  traceUser: true
});

const db = cloud.database();

// 角色名称映射
const ROLE_NAME_MAP = {
  SUPER_ADMIN: '超级管理员',
  SHOP_ASSISTANT: '门店店员',
  SHOP_MANAGER: '门店店长',
  AUDITOR: '审核岗',
  PURCHASER: '采购岗',
  BOSS: '老板'
};

const STORE_REQUIRED_ROLES = ['SHOP_ASSISTANT', 'SHOP_MANAGER'];

/**
 * 云函数入口
 */
exports.main = async (event, context) => {
  const { id, name, role, store_id, status, can_see_retail_price } = event;

  try {
    // 1. 参数校验
    if (!id) {
      return { code: 400, message: '用户ID不能为空' };
    }

    if (name && (name.length < 2 || name.length > 20)) {
      return { code: 400, message: '姓名长度为2-20个字符' };
    }

    if (role && !ROLE_NAME_MAP[role]) {
      return { code: 400, message: '角色不合法' };
    }

    // 2. 查询用户
    const userRes = await db.collection('user')
      .doc(id)
      .get();

    if (!userRes.data) {
      return { code: 404, message: '用户不存在' };
    }

    const user = userRes.data;

    // 不能修改超管角色
    if (user.role === 'SUPER_ADMIN' && role && role !== 'SUPER_ADMIN') {
      return { code: 400, message: '不能修改超管角色' };
    }

    // 构建更新数据
    const updateData = {
      updated_at: new Date()
    };

    if (name) {
      updateData.name = name;
    }

    if (role) {
      // 店员/店长必须关联门店
      if (STORE_REQUIRED_ROLES.includes(role) && !store_id && !user.store_id) {
        return { code: 400, message: '店员/店长必须选择所属门店' };
      }

      updateData.role = role;
      updateData.roleName = ROLE_NAME_MAP[role];
    }

    // 处理门店变更
    if (store_id !== undefined) {
      if (store_id) {
        // 验证门店存在
        const storeRes = await db.collection('store')
          .doc(store_id)
          .get();

        if (!storeRes.data) {
          return { code: 400, message: '门店不存在' };
        }

        updateData.store_id = store_id;
        updateData.store_name = storeRes.data.name;
      } else {
        // 清除门店关联
        updateData.store_id = null;
        updateData.store_name = null;
      }
    }

    // 处理状态变更
    if (status !== undefined) {
      if (!['APPROVED', 'DISABLED', 'DELETED'].includes(status)) {
        return { code: 400, message: '状态值不合法' };
      }
      updateData.status = status;
    }

    // 处理零售价可见性
    if (can_see_retail_price !== undefined) {
      updateData.can_see_retail_price = Boolean(can_see_retail_price);
    }

    // 3. 更新用户
    await db.collection('user')
      .doc(id)
      .update({
        data: updateData
      });

    // 4. 如果变更了角色或门店，触发强制退出
    const isBasicDataChanged = (role && role !== user.role) ||
      (store_id !== undefined && store_id !== user.store_id);

    if (isBasicDataChanged) {
      // 触发强制退出
      const forceLogoutTrigger = require('../triggers/force_logout_trigger');

      await forceLogoutTrigger.triggerForceLogout({
        scope: 'ALL_USERS',
        reason: '用户角色或门店配置已更新'
      });
    }

    return {
      code: 0,
      message: '用户更新成功'
    };

  } catch (err) {
    console.error('UpdateUser error:', err);
    return { code: 500, message: '服务器错误，请稍后重试' };
  }
};
