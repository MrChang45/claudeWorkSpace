/**
 * @fileOverview 权限配置页面
 * @description 超管管理各角色的菜单和权限配置
 */

const cloud = require('../../../libs/cloudcall');

Page({
  data: {
    roles: [
      { key: 'SHOP_ASSISTANT', label: '店员' },
      { key: 'SHOP_MANAGER', label: '店长' },
      { key: 'AUDITOR', label: '审核岗' },
      { key: 'PURCHASER', label: '采购岗' },
      { key: 'BOSS', label: '老板' }
    ],
    selectedRole: 'SHOP_ASSISTANT',
    selectedRoleIndex: 0,
    config: null,
    menuList: [],
    permList: [],
    allMenus: [
      { code: 'home', label: '首页' },
      { code: 'product', label: '商品/采购' },
      { code: 'order', label: '订单/提报' },
      { code: 'report', label: '报表' },
      { code: 'audit', label: '审核' },
      { code: 'purchasing', label: '采购执行' },
      { code: 'approval', label: '审批' },
      { code: 'profile', label: '我的' }
    ],
    allPermissions: [
      { code: 'order_create', label: '创建订单' },
      { code: 'order_view', label: '查看订单' },
      { code: 'order_audit', label: '审核订单' },
      { code: 'order_purchase', label: '采购执行' },
      { code: 'product_view', label: '查看商品' },
      { code: 'product_manage', label: '商品管理' },
      { code: 'report_view', label: '查看报表' },
      { code: 'user_manage', label: '用户管理' },
      { code: 'store_manage', label: '门店管理' },
      { code: 'system_config', label: '系统配置' }
    ],
    saving: false,
    loaded: false
  },

  onLoad() {
    this.loadConfig();
  },

  onShow() {
    if (this.data.loaded) {
      this.loadConfig();
    }
  },

  /**
   * 选择角色
   */
  onRoleChange(e) {
    const index = e.detail.value;
    const role = this.data.roles[index].key;
    this.setData({ selectedRole: role, selectedRoleIndex: index });
    this.loadConfig();
  },

  /**
   * 加载权限配置
   */
  async loadConfig() {
    try {
      const res = await cloud.callFunctionQuiet({
        name: 'system/getPermissionConfig',
        data: { role: this.data.selectedRole }
      });

      if (res.code === 0 && res.data && res.data.configs && res.data.configs.length > 0) {
        const config = res.data.configs[0];
        this.setData({
          config,
          loaded: true,
          menuList: this.buildMenuList(config.menu_codes || []),
          permList: this.buildPermList(config.permissions || [])
        });
      } else {
        this.setData({
          config: {
            role: this.data.selectedRole,
            menu_codes: [],
            permissions: [],
            data_scope: 'SELF'
          },
          loaded: true,
          menuList: this.buildMenuList([]),
          permList: this.buildPermList([])
        });
      }
    } catch (err) {
      console.error('Load permission config error:', err);
    }
  },

  /**
   * 构建菜单列表（带active状态）
   */
  buildMenuList(menuCodes) {
    return this.data.allMenus.map(item => ({
      ...item,
      active: menuCodes.includes(item.code)
    }));
  },

  /**
   * 构建权限列表（带active状态）
   */
  buildPermList(permissions) {
    return this.data.allPermissions.map(item => ({
      ...item,
      active: permissions.includes(item.code)
    }));
  },

  /**
   * 切换菜单权限
   */
  onMenuToggle(e) {
    const code = e.currentTarget.dataset.code;
    const config = this.data.config;
    let menuCodes = config.menu_codes || [];

    if (menuCodes.includes(code)) {
      menuCodes = menuCodes.filter(c => c !== code);
    } else {
      menuCodes.push(code);
    }

    this.setData({
      'config.menu_codes': menuCodes,
      menuList: this.buildMenuList(menuCodes)
    });
  },

  /**
   * 切换功能权限
   */
  onPermToggle(e) {
    const code = e.currentTarget.dataset.code;
    const config = this.data.config;
    let permissions = config.permissions || [];

    if (permissions.includes(code)) {
      permissions = permissions.filter(c => c !== code);
    } else {
      permissions.push(code);
    }

    this.setData({
      'config.permissions': permissions,
      permList: this.buildPermList(permissions)
    });
  },

  /**
   * 切换数据范围
   */
  onDataScopeChange(e) {
    const scope = e.currentTarget.dataset.scope;
    this.setData({ 'config.data_scope': scope });
  },

  /**
   * 保存配置
   */
  async onSave() {
    const config = this.data.config;
    if (!config) return;

    const roleName = this.data.roles.find(r => r.key === this.data.selectedRole)?.label;

    wx.showModal({
      title: '确认保存',
      content: `保存${roleName}权限配置？修改后所有用户将被强制重新登录`,
      confirmColor: '#6366F1',
      success: async (res) => {
        if (res.confirm) {
          this.setData({ saving: true });
          try {
            const result = await cloud.callFunction({
              name: 'system/updatePermissionConfig',
              data: {
                role: config.role,
                menuCodes: config.menu_codes || [],
                permissions: config.permissions || [],
                dataScope: config.data_scope
              }
            });

            if (result.code === 0) {
              wx.showToast({ title: '保存成功', icon: 'success' });
            } else {
              wx.showToast({ title: result.message || '保存失败', icon: 'none' });
            }
          } catch (err) {
            console.error('Save permission config error:', err);
            wx.showToast({ title: '保存失败', icon: 'none' });
          } finally {
            this.setData({ saving: false });
          }
        }
      }
    });
  }
});
