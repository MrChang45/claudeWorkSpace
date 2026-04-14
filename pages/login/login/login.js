/**
 * @fileOverview 登录页面
 * @description 手机号+密码登录，支持记住手机号
 */

const cloud = require('../../../libs/cloudcall');

Page({
  data: {
    phone: '',
    password: '',
    loading: false
  },

  onLoad(options) {
    // 检查是否是从 logout 跳转来的
    if (options.from === 'logout') {
      return;
    }

    // 检查登录状态是否有效
    const app = getApp();
    const isLoggedIn = app.checkLoginStatus();

    if (isLoggedIn) {
      wx.reLaunch({ url: '/pages/super-admin/home/index' });
      return;
    }

    // 加载保存的手机号
    const savedPhone = wx.getStorageSync('savedPhone') || '';
    this.setData({ phone: savedPhone });
  },

  /**
   * 手机号输入
   */
  onPhoneInput(e) {
    this.setData({ phone: e.detail.value });
  },

  /**
   * 密码输入
   */
  onPasswordInput(e) {
    this.setData({ password: e.detail.value });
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
        const app = getApp();
        app.onLoginSuccess(res.data, phone);
      } else {
        // 账号密码错误等，只给提示不刷新页面
        wx.showToast({ title: res.message || '账号或密码错误', icon: 'none', duration: 2000 });
      }
    } catch (err) {
      console.error('Login error:', err);
      wx.showToast({ title: '网络异常，请重试', icon: 'none', duration: 2000 });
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
