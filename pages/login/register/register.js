const cloud = require('../../../libs/cloudcall');
Page({
  data: { name: '', phone: '', password: '', confirmPassword: '', storeId: '', stores: [], selectedStoreName: '', loading: false },
  onLoad() { this.loadStores(); },
  async loadStores() {
    try {
      const res = await cloud.callFunctionQuiet({ name: 'store/getStoreList', data: { pageSize: 100 } });
      if (res.code === 0) { this.setData({ stores: res.data.list }); }
    } catch (err) { console.error(err); }
  },
  onNameInput(e) { this.setData({ name: e.detail.value }); },
  onPhoneInput(e) { this.setData({ phone: e.detail.value }); },
  onPasswordInput(e) { this.setData({ password: e.detail.value }); },
  onConfirmPasswordInput(e) { this.setData({ confirmPassword: e.detail.value }); },
  onStoreChange(e) {
    const index = e.detail.value;
    const store = this.data.stores[index];
    this.setData({ storeId: store._id, selectedStoreName: store.name });
  },
  async onSubmit() {
    const { name, phone, password, confirmPassword, storeId } = this.data;
    if (!name || name.length < 2) { wx.showToast({ title: '姓名至少2个字符', icon: 'none' }); return; }
    if (!/^1[3-9]\d{9}$/.test(phone)) { wx.showToast({ title: '手机号格式不正确', icon: 'none' }); return; }
    if (!storeId) { wx.showToast({ title: '请选择门店', icon: 'none' }); return; }
    if (!/^[a-zA-Z0-9]{6,20}$/.test(password)) { wx.showToast({ title: '密码6-20位字母数字', icon: 'none' }); return; }
    if (password !== confirmPassword) { wx.showToast({ title: '两次密码不一致', icon: 'none' }); return; }
    this.setData({ loading: true });
    try {
      const res = await cloud.callFunction({ name: 'auth/register', data: { name, phone, password, confirmPassword, store_id: storeId } });
      if (res.code === 0) { wx.showToast({ title: '注册成功，请等待审核', icon: 'success' }); setTimeout(() => { wx.navigateBack(); }, 2000); }
    } catch (err) { console.error(err); }
    this.setData({ loading: false });
  },
  onBackLogin() { wx.navigateBack(); }
});
