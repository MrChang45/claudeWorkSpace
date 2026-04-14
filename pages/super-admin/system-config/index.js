/**
 * @fileOverview 系统配置页面
 * @description 超管管理系统全局参数配置
 */

const cloud = require('../../../libs/cloudcall');

Page({
  data: {
    configs: {
      show_retail_price: false,
      max_products_per_order: 50,
      auto_close_days: 30
    },
    configLabels: {
      show_retail_price: { label: '显示销售价', desc: '店员提报时是否展示销售价' },
      max_products_per_order: { label: '单次提报上限', desc: '单次提报商品种类最大数量' },
      auto_close_days: { label: '自动关闭天数', desc: '超期未处理订单自动关闭天数' }
    },
    saving: false,
    loaded: false
  },

  onLoad() {
    this.loadConfig();
  },

  /**
   * 加载系统配置
   */
  async loadConfig() {
    try {
      const res = await cloud.callFunctionQuiet({
        name: 'system/getSystemConfig'
      });

      if (res.code === 0 && res.data) {
        this.setData({
          configs: {
            show_retail_price: res.data.configs.show_retail_price || false,
            max_products_per_order: res.data.configs.max_products_per_order || 50,
            auto_close_days: res.data.configs.auto_close_days || 30
          },
          loaded: true
        });
      }
    } catch (err) {
      console.error('Load system config error:', err);
    }
  },

  /**
   * 切换开关
   */
  onSwitchToggle(e) {
    const key = e.currentTarget.dataset.key;
    this.setData({
      [`configs.${key}`]: !this.data.configs[key]
    });
  },

  /**
   * 数值输入
   */
  onNumberInput(e) {
    const key = e.currentTarget.dataset.key;
    const value = parseInt(e.detail.value) || 0;
    this.setData({ [`configs.${key}`]: value });
  },

  /**
   * 保存配置
   */
  async onSave() {
    wx.showModal({
      title: '确认保存',
      content: '保存系统配置？修改后所有用户将被强制重新登录',
      confirmColor: '#6366F1',
      success: async (res) => {
        if (res.confirm) {
          this.setData({ saving: true });
          try {
            const result = await cloud.callFunction({
              name: 'system/updateSystemConfig',
              data: {
                showRetailPrice: this.data.configs.show_retail_price,
                maxProductsPerOrder: this.data.configs.max_products_per_order,
                autoCloseDays: this.data.configs.auto_close_days
              }
            });

            if (result.code === 0) {
              wx.showToast({ title: '保存成功', icon: 'success' });
            } else {
              wx.showToast({ title: result.message || '保存失败', icon: 'none' });
            }
          } catch (err) {
            console.error('Save system config error:', err);
            wx.showToast({ title: '保存失败', icon: 'none' });
          } finally {
            this.setData({ saving: false });
          }
        }
      }
    });
  }
});
