/**
 * @fileOverview 自定义TabBar组件
 * @description 根据用户角色动态渲染底部导航栏
 */
Component({
  properties: {
    current: {
      type: String,
      value: 'index'
    }
  },

  data: {
    selected: 0,
    role: '',
    currentTabs: [],
    // 角色主题色映射
    roleThemeMap: {
      'SUPER_ADMIN': '#6366F1',
      'SHOP_ASSISTANT': '#0D9488',
      'SHOP_MANAGER': '#0D9488',
      'AUDITOR': '#D97706',
      'PURCHASER': '#2563EB',
      'BOSS': '#7C3AED'
    },
    roleTabsMap: {
      'SUPER_ADMIN': [
        { pagePath: '/pages/super-admin/home/index', text: '首页', icon: '🏠' },
        { pagePath: '/pages/super-admin/user-management/index', text: '管理', icon: '⚙️' },
        { pagePath: '/pages/super-admin/store-management/index', text: '门店', icon: '🏪' },
        { pagePath: '/pages/super-admin/profile/index', text: '我的', icon: '👤' }
      ],
      'SHOP_ASSISTANT': [
        { pagePath: '/pages/shop-assistant/home/index', text: '首页', icon: '🏠' },
        { pagePath: '/pages/shop-assistant/product-list/index', text: '采购', icon: '🛒' },
        { pagePath: '/pages/shop-assistant/my-orders/index', text: '我的提报', icon: '📝' },
        { pagePath: '/pages/shop-assistant/profile/index', text: '我的', icon: '👤' }
      ],
      'SHOP_MANAGER': [
        { pagePath: '/pages/shop-manager/home/index', text: '首页', icon: '🏠' },
        { pagePath: '/pages/shop-manager/report/index', text: '报表', icon: '📊' },
        { pagePath: '/pages/shop-manager/profile/index', text: '我的', icon: '👤' }
      ],
      'AUDITOR': [
        { pagePath: '/pages/auditor/home/index', text: '首页', icon: '🏠' },
        { pagePath: '/pages/auditor/audit-list/index', text: '待审核', icon: '📋' },
        { pagePath: '/pages/auditor/history/index', text: '历史', icon: '📜' },
        { pagePath: '/pages/auditor/profile/index', text: '我的', icon: '👤' }
      ],
      'PURCHASER': [
        { pagePath: '/pages/purchaser/orders/index', text: '全部订单', icon: '📦' },
        { pagePath: '/pages/purchaser/product-list/index', text: '商品管理', icon: '🛒' },
        { pagePath: '/pages/purchaser/profile/index', text: '我的', icon: '👤' }
      ],
      'BOSS': [
        { pagePath: '/pages/boss/home/index', text: '首页', icon: '🏠' },
        { pagePath: '/pages/boss/report/index', text: '报表', icon: '📊' },
        { pagePath: '/pages/boss/approval/index', text: '审批', icon: '📋' },
        { pagePath: '/pages/boss/profile/index', text: '我的', icon: '👤' }
      ]
    },
    // 默认tabs（未登录或未知角色）
    defaultTabs: [
      { pagePath: '/pages/login/login/login', text: '登录', icon: '🔐' }
    ]
  },

  methods: {
    /**
     * 获取当前角色的Tab列表
     */
    getList() {
      return this.data.roleTabsMap[this.data.role] || this.data.defaultTabs;
    },

    /**
     * 切换Tab
     */
    switchTab(e) {
      const index = e.currentTarget.dataset.index;
      const list = this.getList();
      const tab = list[index];

      if (!tab) return;
      if (this.data.selected === index) return;

      const pagePath = tab.pagePath;

      // 判断目标页面是否是tabBar页面（与app.json的tabBar.list保持一致，最多10个）
      const tabBarPages = [
        '/pages/super-admin/home/index',
        '/pages/shop-assistant/home/index',
        '/pages/shop-assistant/product-list/index',
        '/pages/shop-assistant/my-orders/index',
        '/pages/shop-assistant/profile/index',
        '/pages/auditor/home/index',
        '/pages/auditor/audit-list/index',
        '/pages/auditor/history/index',
        '/pages/auditor/profile/index',
        '/pages/purchaser/orders/index'
      ];

      // 非tabBar页面需用reLaunch
      const reLaunchPages = [
        '/pages/super-admin/user-management/index',
        '/pages/super-admin/profile/index',
        '/pages/super-admin/store-management/index',
        '/pages/super-admin/category-management/index',
        '/pages/super-admin/permission-config/index',
        '/pages/super-admin/system-config/index',
        '/pages/super-admin/user-create/index',
        '/pages/super-admin/user-audit/index',
        '/pages/shop-assistant/cart/index',
        '/pages/shop-assistant/product-detail/index',
        '/pages/shop-assistant/order-detail/index',
        '/pages/shop-manager/home/index',
        '/pages/shop-manager/product-list/index',
        '/pages/shop-manager/product-detail/index',
        '/pages/shop-manager/cart/index',
        '/pages/shop-manager/my-orders/index',
        '/pages/shop-manager/order-detail/index',
        '/pages/shop-manager/report/index',
        '/pages/shop-manager/store-report/index',
        '/pages/shop-manager/profile/index',
        '/pages/auditor/audit-detail/index',
        '/pages/purchaser/product-list/index',
        '/pages/purchaser/product-detail/index',
        '/pages/purchaser/import-products/index',
        '/pages/purchaser/profile/index',
        '/pages/purchaser/purchase-execute/index',
        '/pages/boss/home/index',
        '/pages/boss/report/index',
        '/pages/boss/approval/index',
        '/pages/boss/store-detail/index',
        '/pages/boss/dashboard/index',
        '/pages/boss/profile/index',
        '/pages/login/login/login'
      ];

      if (tabBarPages.includes(pagePath)) {
        wx.switchTab({ url: pagePath });
      } else if (reLaunchPages.includes(pagePath)) {
        wx.reLaunch({ url: pagePath });
      } else {
        // 其他非tabBar页面也使用reLaunch
        wx.reLaunch({ url: pagePath });
      }
    },

    /**
     * 更新选中状态
     */
    updateSelected() {
      const pages = getCurrentPages();
      if (pages.length > 0) {
        const currentPage = pages[pages.length - 1];
        const path = '/' + currentPage.route;
        const list = this.getList();
        const index = list.findIndex(item => item.pagePath === path);
        if (index !== -1) {
          this.setData({ selected: index });
        }
      }
    },

    /**
     * 初始化角色Tab
     */
    initTabs() {
      const tabs = this.getList();
      const themeColor = this.data.roleThemeMap[this.data.role] || '#0D9488';
      this.setData({ currentTabs: tabs, themeColor });
    }
  },

  lifetimes: {
    attached() {
      const app = getApp();
      const userInfo = app.globalData.userInfo || {};
      this.setData({ role: userInfo.role || '' });
      this.initTabs();
      this.updateSelected();
    }
  },

  pageLifetimes: {
    show() {
      // 角色可能变化（登录后），重新初始化
      const app = getApp();
      const userInfo = app.globalData.userInfo || {};
      const newRole = userInfo.role || '';
      if (newRole !== this.data.role) {
        this.setData({ role: newRole });
        this.initTabs();
      }
      this.updateSelected();
    }
  }
});
