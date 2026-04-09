/**
 * @fileOverview 类别管理页面
 * @description 超级管理员商品类别管理（新增/编辑/删除）
 */

const cloud = require('../../../libs/cloudcall');

Page({
  data: {
    // 类别列表
    categoryList: [],
    // 加载状态
    loading: false,
    // 搜索关键词
    searchKey: '',
    // 类别类型筛选
    categoryType: '',
    // 编辑弹窗
    showEditModal: false,
    editingCategory: null,
    // 表单数据
    formData: {
      categoryNo: '',
      name: '',
      categoryType: 'COSMETIC',
      sortOrder: 0,
      status: 'ENABLED'
    },
    // 类别类型选项
    categoryTypes: [
      { value: 'COSMETIC', label: '化妆品类' },
      { value: 'OPERATION', label: '门店经营类' }
    ]
  },

  onLoad() {
    this.loadCategoryList();
  },

  onShow() {
    this.loadCategoryList();
  },

  /**
   * 加载类别列表
   */
  async loadCategoryList() {
    this.setData({ loading: true });

    try {
      const res = await cloud.callFunctionQuiet({
        name: 'category/getCategoryList',
        data: {
          includeDisabled: true
        }
      });

      if (res.code === 0) {
        this.setData({
          categoryList: res.data.list || []
        });
      } else {
        wx.showToast({
          title: res.message || '加载失败',
          icon: 'none'
        });
      }
    } catch (err) {
      console.error('Load category list error:', err);
      wx.showToast({
        title: '加载失败',
        icon: 'none'
      });
    } finally {
      this.setData({ loading: false });
    }
  },

  /**
   * 搜索输入
   */
  onSearchInput(e) {
    this.setData({
      searchKey: e.detail.value
    });
  },

  /**
   * 执行搜索
   */
  onSearch() {
    const { searchKey, categoryList } = this.data;
    if (!searchKey) {
      this.loadCategoryList();
      return;
    }

    const filtered = categoryList.filter(c =>
      c.name.includes(searchKey) || c.category_no.includes(searchKey)
    );
    this.setData({ categoryList: filtered });
  },

  /**
   * 切换类型筛选
   */
  onTypeChange(e) {
    const type = e.detail.value;
    this.setData({ categoryType: type });
    this.loadCategoryList();
  },

  /**
   * 打开新增弹窗
   */
  onAddCategory() {
    this.setData({
      showEditModal: true,
      editingCategory: null,
      formData: {
        categoryNo: '',
        name: '',
        categoryType: 'COSMETIC',
        sortOrder: 0,
        status: 'ENABLED'
      }
    });
  },

  /**
   * 打开编辑弹窗
   */
  onEditCategory(e) {
    const category = e.currentTarget.dataset.category;
    this.setData({
      showEditModal: true,
      editingCategory: category,
      formData: {
        categoryNo: category.category_no,
        name: category.name,
        categoryType: category.category_type,
        sortOrder: category.sort_order || 0,
        status: category.status
      }
    });
  },

  /**
   * 关闭弹窗
   */
  onCloseModal() {
    this.setData({
      showEditModal: false,
      editingCategory: null
    });
  },

  /**
   * 表单输入处理
   */
  onFormInput(e) {
    const field = e.currentTarget.dataset.field;
    let value = e.detail.value;

    // 处理 picker 选择 (categoryType 和 status)
    if (field === 'categoryType') {
      const types = ['COSMETIC', 'OPERATION'];
      value = types[value] || 'COSMETIC';
    } else if (field === 'status') {
      const statuses = ['ENABLED', 'DISABLED'];
      value = statuses[value] || 'ENABLED';
    } else if (field === 'sortOrder') {
      value = parseInt(value) || 0;
    }

    this.setData({
      [`formData.${field}`]: value
    });
  },

  /**
   * 提交表单
   */
  async onSubmit() {
    const { formData, editingCategory } = this.data;

    // 校验
    if (!formData.categoryNo) {
      wx.showToast({ title: '请输入类别编号', icon: 'none' });
      return;
    }
    if (!formData.name) {
      wx.showToast({ title: '请输入类别名称', icon: 'none' });
      return;
    }

    this.setData({ loading: true });

    try {
      if (editingCategory) {
        // 更新
        const res = await cloud.callFunctionQuiet({
          name: 'category/updateCategory',
          data: {
            id: editingCategory._id,
            name: formData.name,
            sortOrder: parseInt(formData.sortOrder) || 0,
            status: formData.status
          }
        });

        if (res.code === 0) {
          wx.showToast({ title: '更新成功', icon: 'success' });
          this.onCloseModal();
          this.loadCategoryList();
        } else {
          wx.showToast({ title: res.message || '更新失败', icon: 'none' });
        }
      } else {
        // 新增
        const res = await cloud.callFunctionQuiet({
          name: 'category/createCategory',
          data: {
            categoryNo: formData.categoryNo,
            name: formData.name,
            categoryType: formData.categoryType,
            sortOrder: parseInt(formData.sortOrder) || 0
          }
        });

        if (res.code === 0) {
          wx.showToast({ title: '创建成功', icon: 'success' });
          this.onCloseModal();
          this.loadCategoryList();
        } else {
          wx.showToast({ title: res.message || '创建失败', icon: 'none' });
        }
      }
    } catch (err) {
      console.error('Submit category error:', err);
      wx.showToast({ title: '操作失败', icon: 'none' });
    } finally {
      this.setData({ loading: false });
    }
  },

  /**
   * 删除类别
   */
  onDeleteCategory(e) {
    const category = e.currentTarget.dataset.category;

    wx.showModal({
      title: '确认删除',
      content: `确定要删除类别"${category.name}"吗？此操作将触发强制退出。`,
      confirmText: '删除',
      cancelText: '取消',
      success: async (res) => {
        if (res.confirm) {
          await this.doDeleteCategory(category._id);
        }
      }
    });
  },

  /**
   * 执行删除
   */
  async doDeleteCategory(id) {
    this.setData({ loading: true });

    try {
      const res = await cloud.callFunctionQuiet({
        name: 'category/updateCategory',
        data: {
          id,
          status: 'DISABLED'
        }
      });

      if (res.code === 0) {
        wx.showToast({ title: '删除成功', icon: 'success' });
        this.loadCategoryList();
      } else {
        wx.showToast({ title: res.message || '删除失败', icon: 'none' });
      }
    } catch (err) {
      console.error('Delete category error:', err);
      wx.showToast({ title: '删除失败', icon: 'none' });
    } finally {
      this.setData({ loading: false });
    }
  }
});
