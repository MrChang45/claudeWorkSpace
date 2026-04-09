/**
 * @fileOverview 用户注册云函数
 * @module auth/register
 *
 * 功能说明:
 * - 验证手机号唯一性
 * - 验证门店是否存在且启用
 * - 密码bcrypt加密
 * - 创建用户记录（状态=PENDING_AUDIT）
 *
 * 请求参数:
 * - name: string - 姓名
 * - phone: string - 手机号
 * - password: string - 密码
 * - confirmPassword: string - 确认密码
 * - store_id: string - 所属门店ID
 *
 * 返回数据:
 * - code: number - 0=成功
 * - message: string - 结果描述
 */

const cloud = require('wx-server-sdk');
const bcrypt = require('bcryptjs');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
  traceUser: true
});

const db = cloud.database();

/**
 * 验证手机号格式
 */
function isValidPhone(phone) {
  return /^1[3-9]\d{9}$/.test(phone);
}

/**
 * 验证密码复杂度（6-20位字母数字组合）
 */
function isValidPassword(password) {
  return /^[a-zA-Z0-9]{6,20}$/.test(password);
}

/**
 * 校验请求参数
 */
function validateParams(params) {
  const { name, phone, password, confirmPassword, store_id } = params;

  if (!name || name.length < 2 || name.length > 20) {
    return '姓名长度为2-20个字符';
  }

  if (!isValidPhone(phone)) {
    return '手机号格式不正确';
  }

  if (!isValidPassword(password)) {
    return '密码为6-20位字母数字组合';
  }

  if (password !== confirmPassword) {
    return '两次密码输入不一致';
  }

  if (!store_id) {
    return '请选择所属门店';
  }

  return null;
}

/**
 * 云函数入口
 */
exports.main = async (event, context) => {
  const { name, phone, password, confirmPassword, store_id } = event;

  try {
    // 1. 参数校验
    const validateError = validateParams({ name, phone, password, confirmPassword, store_id });
    if (validateError) {
      return { code: 400, message: validateError };
    }

    // 2. 验证手机号唯一性
    const existRes = await db.collection('user')
      .where({ phone })
      .count();

    if (existRes.total > 0) {
      return { code: 400, message: '该手机号已注册' };
    }

    // 3. 验证门店是否存在且启用
    const storeRes = await db.collection('store')
      .doc(store_id)
      .get();

    if (!storeRes.data) {
      return { code: 400, message: '门店不存在' };
    }

    if (storeRes.data.status !== 'ENABLED') {
      return { code: 400, message: '该门店已停用，无法注册' };
    }

    // 4. 密码加密
    const hashedPassword = await bcrypt.hash(password, 10);

    // 5. 创建用户记录
    const result = await db.collection('user').add({
      data: {
        phone,
        password: hashedPassword,
        name,
        role: 'SHOP_ASSISTANT', // 默认角色为门店店员
        roleName: '门店店员',
        store_id,
        store_name: storeRes.data.name,
        status: 'PENDING_AUDIT',
        created_at: new Date(),
        updated_at: new Date()
      }
    });

    return {
      code: 0,
      message: '注册申请已提交，请等待超管审核',
      data: {
        userId: result._id
      }
    };

  } catch (err) {
    console.error('Register error:', err);
    return { code: 500, message: '服务器错误，请稍后重试' };
  }
};
