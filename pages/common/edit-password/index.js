/**
 * @fileOverview 修改密码页面
 * @description 用户修改登录密码
 */

const cloud = require('../../../libs/cloudcall');

Page({
  data: {
    oldPassword: '',
    newPassword: '',
    confirmPassword: '',
    loading: false,
    showPassword: false
  },

  /**
   * 旧密码输入
   */
  onOldPasswordInput(e) {
    this.setData({ oldPassword: e.detail.value });
  },

  /**
   * 新密码输入
   */
  onNewPasswordInput(e) {
    this.setData({ newPassword: e.detail.value });
  },

  /**
   * 确认密码输入
   */
  onConfirmPasswordInput(e) {
    this.setData({ confirmPassword: e.detail.value });
  },

  /**
   * 切换密码可见性
   */
  onTogglePassword() {
    this.setData({
      showPassword: !this.data.showPassword
    });
  },

  /**
   * 表单提交
   */
  async onSubmit() {
    const { oldPassword, newPassword, confirmPassword } = this.data;

    // 验证旧密码
    if (!oldPassword) {
      wx.showToast({ title: '请输入旧密码', icon: 'none' });
      return;
    }

    // 验证新密码
    if (!newPassword) {
      wx.showToast({ title: '请输入新密码', icon: 'none' });
      return;
    }

    if (!/^[a-zA-Z0-9]{6,20}$/.test(newPassword)) {
      wx.showToast({ title: '新密码为6-20位字母数字组合', icon: 'none' });
      return;
    }

    // 验证确认密码
    if (!confirmPassword) {
      wx.showToast({ title: '请再次输入新密码', icon: 'none' });
      return;
    }

    if (newPassword !== confirmPassword) {
      wx.showToast({ title: '两次新密码输入不一致', icon: 'none' });
      return;
    }

    if (oldPassword === newPassword) {
      wx.showToast({ title: '新密码不能与旧密码相同', icon: 'none' });
      return;
    }

    this.setData({ loading: true });

    try {
      const res = await cloud.callFunctionQuiet({
        name: 'user/updatePassword',
        data: {
          oldPassword,
          newPassword,
          confirmPassword
        }
      });

      if (res.code === 0) {
        wx.showModal({
          title: '修改成功',
          content: '密码修改成功，请使用新密码重新登录',
          showCancel: false,
          confirmText: '重新登录',
          success: () => {
            const app = getApp();
            app.logout();
          }
        });
      } else {
        wx.showToast({ title: res.message || '修改失败', icon: 'none' });
      }
    } catch (err) {
      console.error('Update password error:', err);
      wx.showToast({ title: '修改失败', icon: 'none' });
    } finally {
      this.setData({ loading: false });
    }
  }
});
