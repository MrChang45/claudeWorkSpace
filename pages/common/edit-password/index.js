/**
 * @fileOverview 修改密码页面
 * @description 用户修改登录密码，提交Loading，成功跳转首页
 */

const cloud = require('../../../libs/cloudcall');

Page({
  data: {
    oldPassword: '',
    newPassword: '',
    confirmPassword: '',
    loading: false,
    showPassword: false,
    canSubmit: false
  },

  /**
   * 检查是否可提交
   */
  checkCanSubmit() {
    const { oldPassword, newPassword, confirmPassword } = this.data;
    const canSubmit = oldPassword.length >= 6 &&
      newPassword.length >= 6 &&
      confirmPassword.length >= 6 &&
      !this.data.loading;
    this.setData({ canSubmit });
  },

  /**
   * 旧密码输入
   */
  onOldPasswordInput(e) {
    this.setData({ oldPassword: e.detail.value });
    this.checkCanSubmit();
  },

  /**
   * 新密码输入
   */
  onNewPasswordInput(e) {
    this.setData({ newPassword: e.detail.value });
    this.checkCanSubmit();
  },

  /**
   * 确认密码输入
   */
  onConfirmPasswordInput(e) {
    this.setData({ confirmPassword: e.detail.value });
    this.checkCanSubmit();
  },

  /**
   * 切换密码可见性
   */
  onTogglePassword() {
    this.setData({ showPassword: !this.data.showPassword });
  },

  /**
   * 表单提交
   */
  async onSubmit() {
    if (this.data.loading || !this.data.canSubmit) return;

    const { oldPassword, newPassword, confirmPassword } = this.data;

    // 验证旧密码
    if (!oldPassword) {
      wx.showToast({ title: '请输入旧密码', icon: 'none' });
      return;
    }

    // 验证新密码格式
    if (!/^[a-zA-Z0-9]{6,20}$/.test(newPassword)) {
      wx.showToast({ title: '新密码为6-20位字母数字组合', icon: 'none' });
      return;
    }

    // 验证确认密码
    if (newPassword !== confirmPassword) {
      wx.showToast({ title: '两次新密码输入不一致', icon: 'none' });
      return;
    }

    if (oldPassword === newPassword) {
      wx.showToast({ title: '新密码不能与旧密码相同', icon: 'none' });
      return;
    }

    this.setData({ loading: true, canSubmit: false });
    wx.showLoading({ title: '提交中...', mask: true });

    try {
      const res = await cloud.callFunctionQuiet({
        name: 'user/updatePassword',
        data: {
          oldPassword,
          newPassword,
          confirmPassword
        }
      });

      wx.hideLoading();

      if (res.code === 0) {
        wx.showToast({ title: '修改成功', icon: 'success', duration: 1500 });

        // 清除登录状态
        const app = getApp();
        app.logout();

        // 延迟跳转首页
        setTimeout(() => {
          wx.reLaunch({ url: '/pages/index/index' });
        }, 1500);
      } else {
        wx.showToast({ title: res.message || '修改失败', icon: 'none' });
        this.setData({ loading: false });
        this.checkCanSubmit();
      }
    } catch (err) {
      console.error('Update password error:', err);
      wx.hideLoading();
      wx.showToast({ title: '修改失败，请重试', icon: 'none' });
      this.setData({ loading: false });
      this.checkCanSubmit();
    }
  }
});
