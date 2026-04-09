/**
 * @fileOverview 登录云函数 - 手机号+密码登录
 * @module auth/login
 *
 * 功能说明:
 * - 验证手机号格式和密码
 * - 使用 bcrypt 验证密码
 * - 生成 JWT Token
 * - 返回用户信息和权限配置
 * - 返回数据版本号用于缓存控制
 *
 * 请求参数:
 * - phone: string - 手机号
 * - password: string - 密码
 *
 * 返回数据:
 * - code: number - 0=成功，非0=失败
 * - message: string - 结果描述
 * - data: { token, userInfo, permission, dataVersion }
 */

const cloud = require('wx-server-sdk');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
  traceUser: true
});

const db = cloud.database();

// JWT Secret - 生产环境应使用环境变量
const JWT_SECRET = 'your-jwt-secret-key-change-in-production';
const TOKEN_EXPIRE = 7 * 24 * 60 * 60 * 1000; // 7天

// 角色名称映射
const ROLE_NAME_MAP = {
  SUPER_ADMIN: '超级管理员',
  SHOP_ASSISTANT: '门店店员',
  SHOP_MANAGER: '门店店长',
  AUDITOR: '审核岗',
  PURCHASER: '采购岗',
  BOSS: '老板'
};

/**
 * 生成订单编号
 * @param {string} prefix - 前缀
 * @returns {string} 编号
 */
function generateNo(prefix) {
  const now = new Date();
  const dateStr = now.toISOString().replace(/[-:T]/g, '').slice(0, 14);
  const random = Math.floor(Math.random() * 1000).toString().padStart(3, '0');
  return `${prefix}_${dateStr}_${random}`;
}

/**
 * 验证手机号格式
 * @param {string} phone - 手机号
 * @returns {boolean}
 */
function isValidPhone(phone) {
  return /^1[3-9]\d{9}$/.test(phone);
}

/**
 * 云函数入口
 */
exports.main = async (event, context) => {
  const { phone, password } = event;

  try {
    // 1. 参数校验
    if (!phone || !password) {
      return { code: 400, message: '手机号和密码不能为空' };
    }

    if (!isValidPhone(phone)) {
      return { code: 400, message: '手机号格式不正确' };
    }

    // 2. 查询用户
    const userRes = await db.collection('user')
      .where({
        phone: phone,
        status: 'APPROVED'
      })
      .limit(1)
      .get();

    if (!userRes.data || userRes.data.length === 0) {
      return { code: 401, message: '用户不存在或账号已停用' };
    }

    const user = userRes.data[0];

    // 3. 验证密码
    const isValid = await bcrypt.compare(password, user.password);
    if (!isValid) {
      return { code: 401, message: '密码错误' };
    }

    // 4. 检查关联门店状态（店员/店长）
    if (user.store_id && user.role !== 'SUPER_ADMIN') {
      const storeRes = await db.collection('store')
        .doc(user.store_id)
        .get();

      if (storeRes.data && storeRes.data.status !== 'ENABLED') {
        return { code: 401, message: '所属门店已停用，请联系管理员' };
      }
    }

    // 5. 生成 JWT Token
    const token = jwt.sign(
      {
        userId: user._id,
        role: user.role,
        store_id: user.store_id || null
      },
      JWT_SECRET,
      { expiresIn: '7d' }
    );

    // 6. 更新用户登录态
    await db.collection('user')
      .doc(user._id)
      .update({
        data: {
          login_token: token,
          updated_at: new Date()
        }
      });

    // 7. 获取权限配置
    const permRes = await db.collection('role_permission')
      .where({ role: user.role })
      .limit(1)
      .get();

    const permission = permRes.data && permRes.data[0] || {};

    // 8. 获取数据版本
    const versionRes = await db.collection('data_version').get();
    const versions = {};
    if (versionRes.data) {
      versionRes.data.forEach(v => {
        versions[v.version_type] = v.version;
      });
    }

    // 9. 返回结果
    return {
      code: 0,
      message: '登录成功',
      data: {
        token,
        userInfo: {
          id: user._id,
          phone: user.phone,
          name: user.name,
          role: user.role,
          roleName: ROLE_NAME_MAP[user.role] || user.role,
          storeId: user.store_id || null,
          storeName: user.store_name || null
        },
        permission: {
          menuCodes: permission.menu_codes || [],
          permissions: permission.permissions || [],
          dataScope: permission.data_scope || 'SELF'
        },
        dataVersion: {
          products: versions.products || 0,
          categories: versions.categories || 0,
          stores: versions.stores || 0,
          config: versions.config || 0,
          permission: versions.permission || 0
        }
      }
    };

  } catch (err) {
    console.error('Login error:', err);
    return { code: 500, message: '服务器错误，请稍后重试' };
  }
};
