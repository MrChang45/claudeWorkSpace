/**
 * @fileOverview 新增账户页面
 * @description 超管创建新账户
 */

const cloud = require('../../../libs/cloudcall');

Page({
  data: {
    formData: {
      name: '',
      phone: '',
      role: '',
      roleIndex: -1,
      store_id: '',
      storeIndex: -1
    },
    roleOptions: [
      { label: '门店店员', value: 'SHOP_ASSISTANT' },
      { label: '门店店长', value: 'SHOP_MANAGER' },
      { label: '审核岗', value: 'AUDITOR' },
      { label: '采购岗', value: 'PURCHASER' },
      { label: '老板', value: 'BOSS' }
    ],
    storeOptions: [],
    hqOptions: [],
    loading: false
  },

  onLoad() {
    this.loadStores();
  },

  /**
   * 加载门店列表
   */
  async loadStores() {
    try {
      const res = await cloud.callFunctionQuiet({
        name: 'store/getStoreList',
        data: { pageSize: 100, status: 'ENABLED' }
      });

      if (res.code === 0 && res.data && res.data.list) {
        const stores = res.data.list;
        this.setData({ storeOptions: stores });
        // 筛选出总部用于审核岗/采购岗
        const hq = stores.filter(s => s.name === '总部');
        this.setData({ hqOptions: hq });
      }
    } catch (err) {
      console.error('Load stores error:', err);
    }
  },

  /**
   * 姓名输入
   */
  onNameInput(e) {
    this.setData({
      'formData.name': e.detail.value
    });
  },

  /**
   * 手机号输入
   */
  onPhoneInput(e) {
    this.setData({
      'formData.phone': e.detail.value
    });
  },

  /**
   * 角色选择
   */
  onRoleChange(e) {
    const index = e.detail.value;
    const role = this.data.roleOptions[index].value;
    this.setData({
      'formData.role': role,
      'formData.roleIndex': index,
      'formData.store_id': '',
      'formData.storeIndex': -1
    });

    // 采购岗/审核岗只有一个总部选项，自动选中
    const hqRequiredRoles = ['AUDITOR', 'PURCHASER'];
    if (hqRequiredRoles.includes(role) && this.data.hqOptions.length > 0) {
      this.setData({
        'formData.store_id': this.data.hqOptions[0]._id,
        'formData.storeIndex': 0
      });
    }
  },

  /**
   * 门店选择
   */
  onStoreChange(e) {
    const index = e.detail.value;
    const store = this.data.storeOptions[index];
    this.setData({
      'formData.store_id': store._id,
      'formData.storeIndex': index
    });
  },

  /**
   * 表单提交
   */
  async onSubmit() {
    const { name, phone, role, store_id } = this.data.formData;

    // 验证姓名
    if (!name || name.length < 2) {
      wx.showToast({ title: '姓名长度为2-20个字符', icon: 'none' });
      return;
    }

    // 验证手机号
    if (!/^1[3-9]\d{9}$/.test(phone)) {
      wx.showToast({ title: '手机号格式不正确', icon: 'none' });
      return;
    }

    // 验证角色
    if (!role) {
      wx.showToast({ title: '请选择角色', icon: 'none' });
      return;
    }

    // 店员/店长必须选择门店
    const storeRequiredRoles = ['SHOP_ASSISTANT', 'SHOP_MANAGER'];
    if (storeRequiredRoles.includes(role) && !store_id) {
      wx.showToast({ title: '店员/店长必须选择门店', icon: 'none' });
      return;
    }

    // 审核岗/采购岗必须选择总部
    const hqRequiredRoles = ['AUDITOR', 'PURCHASER'];
    if (hqRequiredRoles.includes(role) && !store_id) {
      const roleName = role === 'AUDITOR' ? '审核岗' : '采购岗';
      wx.showToast({ title: `${roleName}必须选择总部`, icon: 'none' });
      return;
    }

    this.setData({ loading: true });

    try {
      const res = await cloud.callFunctionQuiet({
        name: 'user/createUser',
        data: {
          name,
          phone,
          role,
          store_id: store_id || null
        }
      });

      if (res.code === 0) {
        wx.showModal({
          title: '创建成功',
          content: `账户创建成功！\n初始密码：${res.data.password}\n\n请告知员工及时修改密码`,
          showCancel: false,
          confirmText: '知道了',
          success: () => {
            wx.navigateBack();
          }
        });
      } else {
        wx.showToast({ title: res.message || '创建失败', icon: 'none' });
      }
    } catch (err) {
      console.error('Create user error:', err);
      wx.showToast({ title: '创建失败', icon: 'none' });
    } finally {
      this.setData({ loading: false });
    }
  }
});
