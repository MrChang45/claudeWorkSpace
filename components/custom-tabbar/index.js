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
    cartCount: 0,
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
        { pagePath: '/pages/shop-manager/product-list/index', text: '采购', icon: '🛒' },
        { pagePath: '/pages/shop-manager/my-orders/index', text: '门店提报', icon: '📝' },
        { pagePath: '/pages/shop-manager/profile/index', text: '我的', icon: '👤' }
      ],
      'AUDITOR': [
        { pagePath: '/pages/auditor/home/index', text: '首页', icon: '🏠' },
        { pagePath: '/pages/auditor/audit-list/index', text: '审核', icon: '📋' },
        { pagePath: '/pages/auditor/profile/index', text: '我的', icon: '👤' }
      ],
      'PURCHASER': [
        { pagePath: '/pages/purchaser/home/index', text: '首页', icon: '🏠' },
        { pagePath: '/pages/purchaser/cart/index', text: '采购清单', icon: '🛒', showBadge: true },
        { pagePath: '/pages/purchaser/orders/index', text: '全部订单', icon: '📋' },
        { pagePath: '/pages/purchaser/product-list/index', text: '商品管理', icon: '📦' },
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
        '/pages/shop-manager/home/index',
        '/pages/shop-manager/my-orders/index',
        '/pages/auditor/home/index',
        '/pages/auditor/audit-list/index',
        '/pages/purchaser/home/index',
        '/pages/boss/home/index'
      ];

      if (tabBarPages.includes(pagePath)) {
        // tabBar页面：直接switchTab
        wx.switchTab({ url: pagePath });
      } else {
        // 非tabBar页面：智能导航避免导航栏出现首页按钮
        const pages = getCurrentPages();
        const currentPage = pages[pages.length - 1];
        const currentRoute = currentPage ? '/' + currentPage.route : '';

        if (tabBarPages.includes(currentRoute)) {
          // 当前在tabBar页面上，用navigateTo（不会出现首页按钮）
          wx.navigateTo({ url: pagePath });
        } else {
          // 当前已在非tabBar子页面上，用redirectTo替换当前页面（保持栈深度2，避免首页按钮）
          wx.redirectTo({ url: pagePath });
        }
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
        // 如果当前页面在列表中则更新，否则保持当前值避免状态不一致
        if (index !== -1) {
          this.setData({ selected: index });
        }
      }
      // 确保 currentTabs 不为空，否则 tabbar 会消失
      const tabs = this.getList();
      if (tabs && tabs.length > 0 && this.data.currentTabs.length === 0) {
        this.initTabs();
      }
    },

    /**
     * 初始化角色Tab
     */
    initTabs() {
      const tabs = this.getList();
      const themeColor = this.data.roleThemeMap[this.data.role] || '#0D9488';
      this.setData({ currentTabs: tabs, themeColor });
    },

    /**
     * 计算购物车商品数量
     */
    updateCartCount() {
      try {
        const cart = wx.getStorageSync('cart') || [];
        let count = 0;
        cart.forEach(item => {
          count += (item.quantity || 0);
        });
        this.setData({ cartCount: count });
      } catch (e) {
        console.error('计算购物车数量失败:', e);
      }
    }
  },

  lifetimes: {
    attached() {
      const app = getApp();
      const userInfo = app.globalData.userInfo || {};
      this.setData({ role: userInfo.role || '' });
      this.initTabs();
      this.updateSelected();
      this.updateCartCount();

      // 注册购物车更新监听
      if (app.onCartUpdate) {
        app.onCartUpdate(() => {
          this.updateCartCount();
        });
      }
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
      } else if (this.data.currentTabs.length === 0) {
        // currentTabs 为空时强制重新初始化，避免 tabbar 消失
        this.initTabs();
      }
      this.updateSelected();
      this.updateCartCount();
    }
  }
});
