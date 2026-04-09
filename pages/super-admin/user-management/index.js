/**
 * @fileOverview 编辑账户页面
 * @description 超管编辑账户信息
 */

const cloud = require('../../../libs/cloudcall');

Page({
  data: {
    userList: [],
    page: 1,
    pageSize: 20,
    total: 0,
    hasMore: false,
    loading: false,

    // 筛选
    selectedRole: '',
    selectedRoleIndex: 0,
    selectedStatus: '',
    selectedStatusIndex: 0,

    roleOptions: [
      { label: '全部角色', value: '' },
      { label: '超级管理员', value: 'SUPER_ADMIN' },
      { label: '门店店员', value: 'SHOP_ASSISTANT' },
      { label: '门店店长', value: 'SHOP_MANAGER' },
      { label: '审核岗', value: 'AUDITOR' },
      { label: '采购岗', value: 'PURCHASER' },
      { label: '老板', value: 'BOSS' }
    ],
    statusOptions: [
      { label: '全部状态', value: '' },
      { label: '已审核', value: 'APPROVED' },
      { label: '待审核', value: 'PENDING_AUDIT' },
      { label: '已禁用', value: 'DISABLED' },
      { label: '已删除', value: 'DELETED' }
    ],

    // 门店列表
    storeOptions: [],

    // 编辑弹窗
    showEditModal: false,
    editingUser: null,
    editForm: {
      name: '',
      role: '',
      roleIndex: -1,
      store_id: '',
      storeName: '',
      storeIndex: -1,
      status: '',
      statusIndex: -1,
      can_see_retail_price: false
    },
    saving: false
  },

  onLoad() {
    this.loadUsers();
    this.loadStores();
  },

  onShow() {
    // 刷新列表
    this.setData({ page: 1, userList: [] });
    this.loadUsers();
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
        this.setData({ storeOptions: res.data.list });
      }
    } catch (err) {
      console.error('Load stores error:', err);
    }
  },

  /**
   * 加载用户列表
   */
  async loadUsers() {
    if (this.data.loading) return;

    this.setData({ loading: true });

    try {
      const res = await cloud.callFunctionQuiet({
        name: 'user/getUserList',
        data: {
          page: this.data.page,
          pageSize: this.data.pageSize,
          role: this.data.selectedRole || undefined,
          status: this.data.selectedStatus || undefined
        }
      });

      if (res.code === 0 && res.data) {
        const list = (res.data.list || []).map(user => ({
          ...user,
          statusText: this.getStatusText(user.status)
        }));

        this.setData({
          userList: this.data.page === 1 ? list : [...this.data.userList, ...list],
          total: res.data.total,
          hasMore: list.length >= this.data.pageSize
        });
      }
    } catch (err) {
      console.error('Load users error:', err);
      wx.showToast({ title: '加载失败', icon: 'none' });
    } finally {
      this.setData({ loading: false });
    }
  },

  /**
   * 获取状态文本
   */
  getStatusText(status) {
    const map = {
      'APPROVED': '已审核',
      'PENDING_AUDIT': '待审核',
      'DISABLED': '已禁用',
      'DELETED': '已删除'
    };
    return map[status] || status;
  },

  /**
   * 角色筛选变化
   */
  onRoleFilterChange(e) {
    const index = e.detail.value;
    this.setData({
      selectedRole: this.data.roleOptions[index].value,
      selectedRoleIndex: index,
      page: 1,
      userList: []
    });
    this.loadUsers();
  },

  /**
   * 状态筛选变化
   */
  onStatusFilterChange(e) {
    const index = e.detail.value;
    this.setData({
      selectedStatus: this.data.statusOptions[index].value,
      selectedStatusIndex: index,
      page: 1,
      userList: []
    });
    this.loadUsers();
  },

  /**
   * 加载更多
   */
  loadMore() {
    if (!this.data.hasMore) return;
    this.setData({ page: this.data.page + 1 });
    this.loadUsers();
  },

  /**
   * 点击用户卡片
   */
  onUserTap(e) {
    const user = e.currentTarget.dataset.user;
    this.openEditModal(user);
  },

  /**
   * 打开编辑弹窗
   */
  openEditModal(user) {
    const roleIndex = this.data.roleOptions.findIndex(r => r.value === user.role);
    const statusIndex = this.data.statusOptions.findIndex(s => s.value === user.status);
    const storeIndex = user.store_id ? this.data.storeOptions.findIndex(s => s._id === user.store_id) : -1;

    this.setData({
      showEditModal: true,
      editingUser: user,
      editForm: {
        name: user.name,
        role: user.role,
        roleIndex: roleIndex > 0 ? roleIndex - 1 : 0, // 减去"全部角色"
        store_id: user.store_id || '',
        storeName: user.storeName || '',
        storeIndex: storeIndex,
        status: user.status,
        statusIndex: statusIndex > 0 ? statusIndex - 1 : 0, // 减去"全部状态"
        can_see_retail_price: user.can_see_retail_price || false
      }
    });
  },

  /**
   * 关闭编辑弹窗
   */
  onCloseModal() {
    this.setData({ showEditModal: false });
  },

  /**
   * 阻止事件冒泡
   */
  stopPropagation() {},

  /**
   * 编辑表单输入
   */
  onEditNameInput(e) {
    this.setData({ 'editForm.name': e.detail.value });
  },

  /**
   * 编辑角色变化
   */
  onEditRoleChange(e) {
    const index = e.detail.value;
    const roleOptions = [
      { label: '门店店员', value: 'SHOP_ASSISTANT' },
      { label: '门店店长', value: 'SHOP_MANAGER' },
      { label: '审核岗', value: 'AUDITOR' },
      { label: '采购岗', value: 'PURCHASER' },
      { label: '老板', value: 'BOSS' }
    ];
    const role = roleOptions[index].value;
    this.setData({
      'editForm.role': role,
      'editForm.roleIndex': index,
      'editForm.store_id': '',
      'editForm.storeName': ''
    });
  },

  /**
   * 编辑门店变化
   */
  onEditStoreChange(e) {
    const index = e.detail.value;
    const store = this.data.storeOptions[index];
    this.setData({
      'editForm.store_id': store._id,
      'editForm.storeName': store.name,
      'editForm.storeIndex': index
    });
  },

  /**
   * 编辑状态变化
   */
  onEditStatusChange(e) {
    const index = e.detail.value;
    const statusOptions = [
      { label: '已审核', value: 'APPROVED' },
      { label: '已禁用', value: 'DISABLED' },
      { label: '已删除', value: 'DELETED' }
    ];
    this.setData({
      'editForm.status': statusOptions[index].value,
      'editForm.statusIndex': index
    });
  },

  /**
   * 零售价可见变化
   */
  onCanSeeRetailPriceChange(e) {
    this.setData({ 'editForm.can_see_retail_price': e.detail.value });
  },

  /**
   * 保存编辑
   */
  async onSaveEdit() {
    const { editingUser, editForm } = this.data;

    if (!editForm.name || editForm.name.length < 2) {
      wx.showToast({ title: '姓名长度为2-20个字符', icon: 'none' });
      return;
    }

    // 店员/店长必须选择门店
    const storeRequiredRoles = ['SHOP_ASSISTANT', 'SHOP_MANAGER'];
    if (storeRequiredRoles.includes(editForm.role) && !editForm.store_id) {
      wx.showToast({ title: '店员/店长必须选择门店', icon: 'none' });
      return;
    }

    this.setData({ saving: true });

    try {
      const res = await cloud.callFunctionQuiet({
        name: 'user/updateUser',
        data: {
          id: editingUser._id,
          name: editForm.name,
          role: editForm.role,
          store_id: editForm.store_id || null,
          status: editForm.status,
          can_see_retail_price: editForm.can_see_retail_price
        }
      });

      if (res.code === 0) {
        wx.showToast({ title: '保存成功', icon: 'success' });
        this.setData({ showEditModal: false });
        // 刷新列表
        this.setData({ page: 1, userList: [] });
        this.loadUsers();
      } else {
        wx.showToast({ title: res.message || '保存失败', icon: 'none' });
      }
    } catch (err) {
      console.error('Save edit error:', err);
      wx.showToast({ title: '保存失败', icon: 'none' });
    } finally {
      this.setData({ saving: false });
    }
  }
});
