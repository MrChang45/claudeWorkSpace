/**
 * @fileOverview 登录页面
 * @description 手机号+密码登录
 */

const cloud = require('../../../libs/cloudcall');

Page({
  data: {
    phone: '',
    password: '',
    loading: false,
    showPassword: false
  },

  /**
   * 手机号输入
   */
  onPhoneInput(e) {
    this.setData({
      phone: e.detail.value
    });
  },

  /**
   * 密码输入
   */
  onPasswordInput(e) {
    this.setData({
      password: e.detail.value
    });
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
   * 登录处理
   */
  async onLogin() {
    const { phone, password } = this.data;

    // 参数校验
    if (!phone || phone.length !== 11) {
      wx.showToast({ title: '请输入正确的手机号', icon: 'none' });
      return;
    }

    if (!password || password.length < 6) {
      wx.showToast({ title: '密码至少6位', icon: 'none' });
      return;
    }

    this.setData({ loading: true });

    try {
      const res = await cloud.callFunction({
        name: 'auth/login',
        data: { phone, password }
      });

      if (res.code === 0) {
        // 登录成功
        const app = getApp();
        app.onLoginSuccess(res.data);

        // 跳转首页
        wx.switchTab({ url: '/pages/index/index' });
      }
    } catch (err) {
      console.error('Login error:', err);
    } finally {
      this.setData({ loading: false });
    }
  },

  /**
   * 注册入口
   */
  onRegister() {
    wx.navigateTo({ url: '/pages/login/register/register' });
  }
});
