/**
 * @fileOverview 创建用户云函数（超管手动创建）
 * @module user/createUser
 *
 * 功能说明:
 * - 超管手动创建员工账户
 * - 自动生成6位随机密码
 * - 店员/店长必须关联门店（除总部外的门店）
 * - 审核岗/采购岗必须关联总部
 * - 老板/超管不关联门店
 */

const cloud = require('wx-server-sdk');
const bcrypt = require('bcryptjs');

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

// 需要关联门店的角色
const STORE_REQUIRED_ROLES = ['SHOP_ASSISTANT', 'SHOP_MANAGER'];

// 需要关联总部的角色
const HQ_REQUIRED_ROLES = ['AUDITOR', 'PURCHASER'];

/**
 * 生成6位随机密码
 */
function generatePassword() {
  const chars = '0123456789abcdefghijklmnopqrstuvwxyz';
  let password = '';
  for (let i = 0; i < 6; i++) {
    password += chars[Math.floor(Math.random() * chars.length)];
  }
  return password;
}

/**
 * 生成门店编号
 */
function generateStoreNo() {
  const now = new Date();
  const dateStr = now.toISOString().slice(0, 10).replace(/-/g, '');
  const random = Math.floor(Math.random() * 1000).toString().padStart(3, '0');
  return `STORE_${dateStr}_${random}`;
}

/**
 * 云函数入口
 */
exports.main = async (event, context) => {
  const { name, phone, role, store_id, password } = event;

  try {
    // 1. 验证超管权限（通过header传递token验证）
    const wxContext = cloud.getWXContext();
    const token = wxContext.MYTENCENT_CLOUD_SESSION_FROM_TOKEN;

    // TODO: 验证token是否为超管角色
    // 这里简化处理，实际应该验证token

    // 2. 参数校验
    if (!name || name.length < 2 || name.length > 20) {
      return { code: 400, message: '姓名长度为2-20个字符' };
    }

    if (!/^1[3-9]\d{9}$/.test(phone)) {
      return { code: 400, message: '手机号格式不正确' };
    }

    if (!role || !ROLE_NAME_MAP[role]) {
      return { code: 400, message: '角色不合法' };
    }

    // 店员/店长必须关联门店
    if (STORE_REQUIRED_ROLES.includes(role) && !store_id) {
      return { code: 400, message: '店员/店长必须选择所属门店' };
    }

    // 审核岗/采购岗必须关联总部
    if (HQ_REQUIRED_ROLES.includes(role) && !store_id) {
      return { code: 400, message: `${ROLE_NAME_MAP[role]}必须选择总部` };
    }

    // 验证门店关联合法性
    if (store_id) {
      // 审核岗/采购岗只能关联总部
      if (HQ_REQUIRED_ROLES.includes(role)) {
        // 下面会验证是否是总部
      } else if (!STORE_REQUIRED_ROLES.includes(role)) {
        // 老板/超管不能关联门店
        return { code: 400, message: '该角色不能关联门店' };
      }
    }

    // 3. 验证手机号唯一性
    const existRes = await db.collection('user')
      .where({ phone })
      .count();

    if (existRes.total > 0) {
      return { code: 400, message: '该手机号已注册' };
    }

    // 4. 验证门店（如果需要）
    let storeName = '';
    if (store_id) {
      const storeRes = await db.collection('store')
        .doc(store_id)
        .get();

      if (!storeRes.data) {
        return { code: 400, message: '门店不存在' };
      }

      if (storeRes.data.status !== 'ENABLED') {
        return { code: 400, message: '该门店已停用' };
      }

      // 审核岗/采购岗只能关联总部
      if (HQ_REQUIRED_ROLES.includes(role) && storeRes.data.name !== '总部') {
        return { code: 400, message: `${ROLE_NAME_MAP[role]}只能关联总部` };
      }

      storeName = storeRes.data.name;
    }

    // 5. 生成或使用密码
    const finalPassword = password || generatePassword();
    const hashedPassword = await bcrypt.hash(finalPassword, 10);

    // 6. 创建用户
    const result = await db.collection('user').add({
      data: {
        phone,
        password: hashedPassword,
        name,
        role,
        roleName: ROLE_NAME_MAP[role],
        store_id: store_id || null,
        store_name: storeName || null,
        status: 'APPROVED', // 手动创建直接审核通过
        created_at: new Date(),
        updated_at: new Date()
      }
    });

    return {
      code: 0,
      message: '用户创建成功',
      data: {
        userId: result._id,
        password: finalPassword // 仅首次返回明文密码
      }
    };

  } catch (err) {
    console.error('CreateUser error:', err);
    return { code: 500, message: '服务器错误，请稍后重试' };
  }
};
