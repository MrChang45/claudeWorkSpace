/**
 * @fileOverview 审核账户页面
 * @description 超管审核新注册用户
 */

const cloud = require('../../../libs/cloudcall');

Page({
  data: {
    pendingList: [],
    loading: false
  },

  onLoad() {
    this.loadPendingUsers();
  },

  onShow() {
    // 每次显示时刷新
    this.loadPendingUsers();
  },

  /**
   * 加载待审核用户
   */
  async loadPendingUsers() {
    this.setData({ loading: true });

    try {
      const res = await cloud.callFunctionQuiet({
        name: 'user/getUserList',
        data: {
          page: 1,
          pageSize: 50,
          status: 'PENDING_AUDIT'
        }
      });

      if (res.code === 0 && res.data) {
        const list = (res.data.list || []).map(user => ({
          ...user,
          created_at: this.formatDate(user.created_at),
          showRejectReason: false,
          rejectReason: '',
          processing: false
        }));

        this.setData({ pendingList: list });
      }
    } catch (err) {
      console.error('Load pending users error:', err);
      wx.showToast({ title: '加载失败', icon: 'none' });
    } finally {
      this.setData({ loading: false });
    }
  },

  /**
   * 格式化日期
   */
  formatDate(date) {
    if (!date) return '';
    const d = new Date(date);
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    const hour = String(d.getHours()).padStart(2, '0');
    const minute = String(d.getMinutes()).padStart(2, '0');
    return `${year}-${month}-${day} ${hour}:${minute}`;
  },

  /**
   * 点击驳回按钮
   */
  onRejectTap(e) {
    const id = e.currentTarget.dataset.id;
    const list = this.data.pendingList.map(item => {
      if (item._id === id) {
        return { ...item, showRejectReason: !item.showRejectReason };
      }
      return item;
    });
    this.setData({ pendingList: list });
  },

  /**
   * 驳回原因输入
   */
  onRejectReasonInput(e) {
    const id = e.currentTarget.dataset.id;
    const reason = e.detail.value;
    const list = this.data.pendingList.map(item => {
      if (item._id === id) {
        return { ...item, rejectReason: reason };
      }
      return item;
    });
    this.setData({ pendingList: list });
  },

  /**
   * 通过审核
   */
  async onApproveTap(e) {
    const id = e.currentTarget.dataset.id;
    const list = this.data.pendingList.map(item => {
      if (item._id === id) {
        return { ...item, processing: true };
      }
      return item;
    });
    this.setData({ pendingList: list });

    try {
      const res = await cloud.callFunctionQuiet({
        name: 'user/auditRegisterUser',
        data: {
          id,
          action: 'APPROVE'
        }
      });

      if (res.code === 0) {
        wx.showToast({ title: '审核通过', icon: 'success' });
        // 从列表移除
        this.setData({
          pendingList: this.data.pendingList.filter(item => item._id !== id)
        });
      } else {
        wx.showToast({ title: res.message || '操作失败', icon: 'none' });
        // 恢复状态
        this.setData({
          pendingList: this.data.pendingList.map(item => {
            if (item._id === id) {
              return { ...item, processing: false };
            }
            return item;
          })
        });
      }
    } catch (err) {
      console.error('Approve error:', err);
      wx.showToast({ title: '操作失败', icon: 'none' });
      this.setData({
        pendingList: this.data.pendingList.map(item => {
          if (item._id === id) {
            return { ...item, processing: false };
          }
          return item;
        })
      });
    }
  },

  /**
   * 确认驳回
   */
  async onConfirmReject(e) {
    const id = e.currentTarget.dataset.id;
    const user = this.data.pendingList.find(item => item._id === id);

    if (!user || !user.rejectReason) {
      wx.showToast({ title: '请填写驳回原因', icon: 'none' });
      return;
    }

    const list = this.data.pendingList.map(item => {
      if (item._id === id) {
        return { ...item, processing: true };
      }
      return item;
    });
    this.setData({ pendingList: list });

    try {
      const res = await cloud.callFunctionQuiet({
        name: 'user/auditRegisterUser',
        data: {
          id,
          action: 'REJECT',
          rejectReason: user.rejectReason
        }
      });

      if (res.code === 0) {
        wx.showToast({ title: '已驳回', icon: 'success' });
        // 从列表移除
        this.setData({
          pendingList: this.data.pendingList.filter(item => item._id !== id)
        });
      } else {
        wx.showToast({ title: res.message || '操作失败', icon: 'none' });
        this.setData({
          pendingList: this.data.pendingList.map(item => {
            if (item._id === id) {
              return { ...item, processing: false };
            }
            return item;
          })
        });
      }
    } catch (err) {
      console.error('Reject error:', err);
      wx.showToast({ title: '操作失败', icon: 'none' });
      this.setData({
        pendingList: this.data.pendingList.map(item => {
          if (item._id === id) {
            return { ...item, processing: false };
          }
          return item;
        })
      });
    }
  }
});
