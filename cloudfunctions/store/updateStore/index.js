/**
 * @fileOverview 更新门店云函数
 * @module store/updateStore
 *
 * 功能说明:
 * - 编辑门店信息
 * - 门店变更触发强制退出（影响该门店用户）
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
  const { id, name, address, managerName, phone, status } = event;

  try {
    // 1. 参数校验
    if (!id) {
      return { code: 400, message: '门店ID不能为空' };
    }

    // 2. 查询门店
    const storeRes = await db.collection('store')
      .doc(id)
      .get();

    if (!storeRes.data) {
      return { code: 404, message: '门店不存在' };
    }

    // 3. 构建更新数据
    const updateData = {
      updated_at: new Date()
    };

    if (name) {
      if (name.length < 2 || name.length > 100) {
        return { code: 400, message: '门店名称长度为2-100个字符' };
      }
      updateData.name = name;
    }

    if (address) {
      if (address.length < 2 || address.length > 255) {
        return { code: 400, message: '门店地址长度为2-255个字符' };
      }
      updateData.address = address;
    }

    if (managerName !== undefined) {
      updateData.manager_name = managerName;
    }

    if (phone !== undefined) {
      updateData.phone = phone;
    }

    if (status && ['ENABLED', 'DISABLED'].includes(status)) {
      updateData.status = status;
    }

    // 4. 更新门店
    await db.collection('store')
      .doc(id)
      .update({
        data: updateData
      });

    // 5. 更新数据版本
    await db.collection('data_version')
      .where({ version_type: 'stores' })
      .update({
        data: {
          version: db.command.inc(1),
          updated_at: new Date()
        }
      });

    // 6. 触发强制退出（影响该门店所有用户）
    await db.collection('user')
      .where({
        status: 'APPROVED',
        store_id: id
      })
      .update({
        data: {
          login_token: '',
          updated_at: new Date()
        }
      });

    // 7. 记录操作日志
    await db.collection('operation_log').add({
      data: {
        module: 'STORE',
        action: 'UPDATE',
        target_type: 'store',
        target_id: id,
        target_desc: storeRes.data.name,
        after_value: JSON.stringify(updateData),
        created_at: new Date()
      }
    });

    return {
      code: 0,
      message: '门店更新成功'
    };

  } catch (err) {
    console.error('UpdateStore error:', err);
    return { code: 500, message: '服务器错误，请稍后重试' };
  }
};
