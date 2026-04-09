/**
 * @fileOverview 创建门店云函数
 * @module store/createStore
 *
 * 功能说明:
 * - 超管创建门店
 * - 自动生成门店编号（STORE_YYYYMMDD_XXX）
 * - 门店变更触发强制退出
 */

const cloud = require('wx-server-sdk');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
  traceUser: true
});

const db = cloud.database();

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
  const { name, address, managerName, phone } = event;

  try {
    // 1. 参数校验
    if (!name || name.length < 2 || name.length > 100) {
      return { code: 400, message: '门店名称长度为2-100个字符' };
    }

    if (!address || address.length < 2 || address.length > 255) {
      return { code: 400, message: '门店地址长度为2-255个字符' };
    }

    // 2. 生成门店编号
    let storeNo = generateStoreNo();

    // 确保编号唯一
    let exist = await db.collection('store')
      .where({ store_no: storeNo })
      .count();

    while (exist.total > 0) {
      storeNo = generateStoreNo();
      exist = await db.collection('store')
        .where({ store_no: storeNo })
        .count();
    }

    // 3. 创建门店
    const result = await db.collection('store').add({
      data: {
        store_no: storeNo,
        name,
        address,
        manager_name: managerName || '',
        phone: phone || '',
        status: 'ENABLED',
        created_at: new Date(),
        updated_at: new Date()
      }
    });

    // 4. 更新数据版本
    await db.collection('data_version')
      .where({ version_type: 'stores' })
      .update({
        data: {
          version: db.command.inc(1),
          updated_at: new Date()
        }
      });

    // 5. 触发强制退出（门店变更影响该门店所有用户）
    await db.collection('user')
      .where({
        status: 'APPROVED',
        store_id: result._id
      })
      .update({
        data: {
          login_token: '',
          updated_at: new Date()
        }
      });

    // 6. 记录操作日志
    await db.collection('operation_log').add({
      data: {
        module: 'STORE',
        action: 'CREATE',
        target_type: 'store',
        target_id: result._id,
        target_desc: `${name}(${storeNo})`,
        created_at: new Date()
      }
    });

    return {
      code: 0,
      message: '门店创建成功',
      data: {
        storeId: result._id,
        storeNo
      }
    };

  } catch (err) {
    console.error('CreateStore error:', err);
    return { code: 500, message: '服务器错误，请稍后重试' };
  }
};
