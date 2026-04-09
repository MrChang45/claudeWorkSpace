/**
 * @fileOverview 门店管理页面
 * @description 超管管理门店信息：新增、编辑、启禁用
 */

const cloud = require('../../../libs/cloudcall');

Page({
  data: {
    stores: [],
    loading: false
  },

  onLoad() {
    this.loadStores();
  },

  onShow() {
    this.loadStores();
  },

  /**
   * 加载门店列表
   */
  async loadStores() {
    this.setData({ loading: true });
    try {
      const res = await cloud.callFunctionQuiet({
        name: 'store/getStoreList',
        data: { pageSize: 100 }
      });

      if (res.code === 0 && res.data) {
        this.setData({
          stores: res.data.list || [],
          loading: false
        });
      } else {
        this.setData({ loading: false });
      }
    } catch (err) {
      console.error('Load stores error:', err);
      this.setData({ loading: false });
    }
  },

  /**
   * 新增门店
   */
  onCreateStore() {
    wx.showModal({
      title: '新增门店',
      editable: true,
      placeholderText: '请输入门店名称',
      success: async (res) => {
        if (res.confirm && res.content) {
          try {
            const result = await cloud.callFunction({
              name: 'store/createStore',
              data: {
                name: res.content,
                address: '',
                status: 'ENABLED'
              }
            });

            if (result.code === 0) {
              wx.showToast({ title: '创建成功', icon: 'success' });
              this.loadStores();
            } else {
              wx.showToast({ title: result.message || '创建失败', icon: 'none' });
            }
          } catch (err) {
            console.error('Create store error:', err);
            wx.showToast({ title: '创建失败', icon: 'none' });
          }
        }
      }
    });
  },

  /**
   * 编辑门店
   */
  onEditStore(e) {
    const id = e.currentTarget.dataset.id;
    wx.navigateTo({
      url: `/pages/super-admin/store-management/index?editId=${id}`
    });
  },

  /**
   * 切换门店状态
   */
  async onToggleStatus(e) {
    const id = e.currentTarget.dataset.id;
    const currentStatus = e.currentTarget.dataset.status;
    const newStatus = currentStatus === 'ENABLED' ? 'DISABLED' : 'ENABLED';
    const actionText = newStatus === 'ENABLED' ? '启用' : '禁用';

    wx.showModal({
      title: `确认${actionText}`,
      content: `确定要${actionText}该门店吗？`,
      success: async (res) => {
        if (res.confirm) {
          try {
            const result = await cloud.callFunction({
              name: 'store/updateStore',
              data: {
                storeId: id,
                status: newStatus
              }
            });

            if (result.code === 0) {
              wx.showToast({ title: `${actionText}成功`, icon: 'success' });
              this.loadStores();
            } else {
              wx.showToast({ title: result.message || '操作失败', icon: 'none' });
            }
          } catch (err) {
            console.error('Toggle store status error:', err);
            wx.showToast({ title: '操作失败', icon: 'none' });
          }
        }
      }
    });
  }
});
